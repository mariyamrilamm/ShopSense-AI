"""
Chat Orders API
Handles the full ordering flow from the WhatsApp-style chat interface.
"""
import os
import uuid
import shutil
from datetime import datetime, timedelta
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from sqlalchemy import desc, or_
from pydantic import BaseModel
from app.database.connection import get_db
from app.models.models import (
    Product, ProductVariant, Inventory, Order, OrderItem,
    Conversation, ChatMessage, Return, ReturnRequestHistory, Customer, ProductReview
)
from app.config import settings
from app.services.auth_service import (
    get_current_admin_user,
    get_current_customer,
    get_optional_current_customer,
)
from app.services.settings_service import get_setting, get_delivery_settings, get_return_settings, get_shop_settings
from app.services.commerce_service import (
    atomic_reserve_stock,
    atomic_restore_stock,
    sanitize_refund_destination,
    validate_and_compute_coupon,
    atomic_increment_coupon_usage,
)
from app.models.models import User

router = APIRouter(prefix="/orders", tags=["Chat Orders"])


# ==================== SCHEMAS ====================

class StockCheckRequest(BaseModel):
    product_id: int


class PlaceChatOrderRequest(BaseModel):
    product_id: int
    variant_sku: str           # e.g. "DRS-DENIM-005-M"
    quantity: int
    customer_name: str
    customer_phone: str
    address: str
    pincode: str
    payment_method: str        # "cod" or "upi" (Online)
    coupon_code: Optional[str] = None
    session_id: Optional[str] = None


class AdminOrderStatusUpdate(BaseModel):
    status: str
    courier_name: Optional[str] = None
    tracking_id: Optional[str] = None
    cancel_reason: Optional[str] = None


class CustomerOrderActionRequest(BaseModel):
    phone: Optional[str] = None
    order_number: str
    reason: Optional[str] = "Ordered by mistake"


class CustomerReturnRequest(BaseModel):
    phone: Optional[str] = None
    order_number: str
    reason: str
    photo_url: Optional[str] = None
    refund_destination: Optional[str] = None  # UPI ID or masked bank account for COD refunds


class CustomerReplaceRequest(BaseModel):
    order_number: str
    reason: str
    replacement_product_id: int
    replacement_variant_sku: str
    photo_url: Optional[str] = None


class AdminReturnStatusUpdate(BaseModel):
    status: str
    delivery_person: Optional[str] = None
    rejection_reason: Optional[str] = None


ORDER_FINAL_STAGES = {"delivered", "cancelled", "returned"}


def _normalize_order_stage(status_str: Optional[str]) -> str:
    s = (status_str or "").strip().lower()
    if s in ("placed", "placed (cod)", "payment pending verification", "pending"):
        return "placed"
    if s in ("confirmed", "verified", "processing"):
        return "confirmed"
    if s == "packed":
        return "packed"
    if s in ("out for delivery", "shipped"):
        return "shipped"
    if s == "delivered":
        return "delivered"
    if s == "returned":
        return "returned"
    if s in ("cancelled", "payment rejected", "refunded"):
        return "cancelled"
    return s


def _push_customer_chat_update(
    db: Session,
    order: Order,
    msg_content: str,
    update_kind: str,
    extra_meta: Optional[dict] = None,
    dedupe_key: Optional[str] = None,
):
    """Push an automatic friendly update message into the customer's chat history."""
    conv = None
    if order.chat_session_id:
        conv = db.query(Conversation).filter(Conversation.session_id == order.chat_session_id).first()
    if not conv and order.customer_id:
        conv = (
            db.query(Conversation)
            .filter(Conversation.customer_id == order.customer_id)
            .order_by(desc(Conversation.updated_at))
            .first()
        )
    if not conv:
        fallback_sid = order.chat_session_id or (f"cust-{order.customer_id}-updates" if order.customer_id else f"order-{order.id}-updates")
        conv = Conversation(
            session_id=fallback_sid,
            user_id=order.user_id,
            customer_id=order.customer_id,
            context_data={
                "customer_name": order.customer_name,
                "customer_phone": order.customer_phone,
            },
        )
        db.add(conv)
        db.flush()
    elif order.customer_id and conv.customer_id is None:
        conv.customer_id = order.customer_id

    if dedupe_key:
        already_sent = any(
            isinstance(m.metadata_json, dict)
            and m.metadata_json.get("is_order_update") is True
            and m.metadata_json.get("dedupe_key") == dedupe_key
            for m in (conv.messages or [])
        )
        if already_sent:
            return

    now_utc = datetime.utcnow()
    meta = {
        "is_order_update": True,
        "order_update_type": update_kind,
        "order_id": order.id,
        "order_number": order.order_number,
        "path": "order_update",
    }
    if dedupe_key:
        meta["dedupe_key"] = dedupe_key
    if extra_meta:
        meta.update(extra_meta)

    db.add(ChatMessage(
        conversation_id=conv.id,
        role="assistant",
        content=msg_content,
        metadata_json=meta,
        created_at=now_utc,
    ))
    conv.updated_at = now_utc


# ==================== HELPERS ====================

def get_or_create_anonymous_user(db: Session) -> User:
    """Get or create a placeholder user for anonymous chat orders."""
    anon_user = db.query(User).filter(User.email == "chat-orders@shopsense.ai").first()
    if not anon_user:
        from app.services.auth_service import hash_password
        anon_user = User(
            email="chat-orders@shopsense.ai",
            hashed_password=hash_password("chatorders-internal"),
            full_name="Chat Customer",
            role="customer",
            is_active=True
        )
        db.add(anon_user)
        db.commit()
        db.refresh(anon_user)
    return anon_user


def format_order_out(order: Order, db: Session) -> dict:
    items_out = []
    for item in order.items:
        product = db.query(Product).filter(Product.id == item.product_id).first()
        variant = db.query(ProductVariant).filter(ProductVariant.id == item.variant_id).first()
        # Get primary image
        primary_img = None
        if product and product.images:
            for img in product.images:
                if img.is_primary:
                    primary_img = img.image_url
                    break
            if not primary_img and product.images:
                primary_img = product.images[0].image_url

        items_out.append({
            "id": item.id,
            "product_id": item.product_id,
            "product_name": product.name if product else "Unknown",
            "product_image": primary_img,
            "variant_id": item.variant_id,
            "size": variant.size if variant else None,
            "color": variant.color if variant else None,
            "quantity": item.quantity,
            "unit_price": item.unit_price,
            "total_price": item.total_price,
        })

    latest_return = (
        db.query(Return)
        .filter(Return.order_id == order.id)
        .order_by(desc(Return.created_at), desc(Return.id))
        .first()
    )

    return {
        "id": order.id,
        "order_number": order.order_number,
        "has_review": db.query(ProductReview).filter(ProductReview.order_id == order.id).first() is not None,
        "invoice_number": order.invoice_number or f"SSAI-INV-{order.id:06d}",
        "customer_name": order.customer_name,
        "customer_phone": order.customer_phone,
        "status": order.status,
        "payment_method": order.payment_method,
        "payment_channel": "Online" if (order.payment_method or "").lower() in ("upi", "online") else "COD",
        "payment_status": order.payment_status,
        "payment_screenshot": order.payment_screenshot,
        "subtotal_amount": float(getattr(order, "subtotal_amount", None) or order.total_amount),
        "discount_amount": float(getattr(order, "discount_amount", 0.0) or 0.0),
        "coupon_code": getattr(order, "coupon_code", None),
        "total_amount": order.total_amount,
        "delivery_charge": float(getattr(order, "delivery_charge", 0.0) or 0.0),
        "shipping_address": order.shipping_address,
        "cancel_reason": (order.shipping_address or {}).get("cancel_reason") if isinstance(order.shipping_address, dict) else None,
        "courier_name": order.courier_name,
        "tracking_id": order.tracking_id,
        "delivery_min_days": order.delivery_min_days,
        "delivery_max_days": order.delivery_max_days,
        "delivery_estimate": order.delivery_estimate or get_delivery_settings(db)["delivery_estimate"],
        "confirmed_at": order.confirmed_at.strftime("%Y-%m-%dT%H:%M:%SZ") if order.confirmed_at else None,
        "packed_at": order.packed_at.strftime("%Y-%m-%dT%H:%M:%SZ") if order.packed_at else None,
        "shipped_at": order.shipped_at.strftime("%Y-%m-%dT%H:%M:%SZ") if order.shipped_at else None,
        "delivered_at": order.delivered_at.strftime("%Y-%m-%dT%H:%M:%SZ") if order.delivered_at else None,
        "cancelled_at": order.cancelled_at.strftime("%Y-%m-%dT%H:%M:%SZ") if order.cancelled_at else None,
        "created_at": order.created_at.strftime("%Y-%m-%dT%H:%M:%SZ") if order.created_at else None,
        "latest_request": {
            "id": latest_return.id,
            "request_type": latest_return.request_type or "return",
            "status": latest_return.status,
            "reason": latest_return.reason,
        } if latest_return else None,
        "items": items_out,
    }


# ==================== CUSTOMER ENDPOINTS ====================

@router.get("/stock/{product_id}")
def get_product_stock(product_id: int, db: Session = Depends(get_db)):
    """
    Returns available sizes and their stock for a product.
    Only returns sizes with stock > 0.
    """
    product = db.query(Product).filter(
        Product.id == product_id,
        Product.is_active == True
    ).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    sizes_in_stock = []
    for variant in product.variants:
        inv = db.query(Inventory).filter(Inventory.variant_id == variant.id).first()
        if inv and inv.available_stock > 0:
            sizes_in_stock.append({
                "size": variant.size,
                "color": variant.color,
                "sku_variant": variant.sku_variant,
                "available_stock": inv.available_stock,
            })

    # Get primary image
    primary_img = None
    if product.images:
        for img in product.images:
            if img.is_primary:
                primary_img = img.image_url
                break
        if not primary_img and product.images:
            primary_img = product.images[0].image_url

    return {
        "product_id": product.id,
        "product_name": product.name,
        "price": product.price,
        "primary_image": primary_img,
        "sizes_in_stock": sizes_in_stock,
    }


@router.post("/place")
def place_chat_order(
    order_in: PlaceChatOrderRequest,
    current_customer: Optional[Customer] = Depends(get_optional_current_customer),
    db: Session = Depends(get_db)
):
    """
    Place a new order from the chat. Reduces inventory for the chosen size.
    """
    # 1. Find product
    product = db.query(Product).filter(
        Product.id == order_in.product_id,
        Product.is_active == True
    ).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found or unavailable")

    # 2. Find the variant by sku_variant
    variant = db.query(ProductVariant).filter(
        ProductVariant.sku_variant == order_in.variant_sku,
        ProductVariant.product_id == order_in.product_id
    ).first()
    if not variant:
        raise HTTPException(status_code=404, detail="Size not found for this product")

    # 3. Check inventory
    inv = db.query(Inventory).filter(Inventory.variant_id == variant.id).first()
    if not inv or inv.available_stock < order_in.quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Only {inv.available_stock if inv else 0} units available for size {variant.size}"
        )

    # 4. Atomic stock reservation (prevents negative stock)
    if not atomic_reserve_stock(db, variant.id, order_in.quantity):
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=f"Only {inv.available_stock if inv else 0} units available for size {variant.size}"
        )

    # 5. Build order & server-side coupon validation
    order_number = f"SS{datetime.utcnow().strftime('%Y%m%d')}{str(uuid.uuid4())[:6].upper()}"
    unit_price = product.price
    item_total = round(unit_price * order_in.quantity, 2)
    shop_settings = get_shop_settings(db)
    delivery_charge = float(shop_settings.get("delivery_charge", 0.0) or 0.0)

    discount_amount = 0.0
    applied_coupon_code = None
    if order_in.coupon_code and order_in.coupon_code.strip():
        offer, discount_amount = validate_and_compute_coupon(db, order_in.coupon_code, item_total)
        if not atomic_increment_coupon_usage(db, offer.id):
            db.rollback()
            raise HTTPException(status_code=400, detail=f"Coupon '{offer.code}' usage limit has been reached.")
        applied_coupon_code = offer.code

    total_amount = round(max(0.0, item_total - discount_amount) + delivery_charge, 2)

    anon_user = get_or_create_anonymous_user(db)

    pay_method = (order_in.payment_method or "cod").strip().lower()
    if pay_method == "online":
        pay_method = "upi"
    if pay_method == "cod":
        order_status = "Placed"
        payment_status = "pending"
    else:
        order_status = "Payment pending verification"
        payment_status = "pending"

    delivery = get_delivery_settings(db)
    delivery_estimate = delivery["delivery_estimate"]

    new_order = Order(
        order_number=order_number,
        user_id=current_customer.user_id if current_customer else anon_user.id,
        customer_id=current_customer.id if current_customer else None,
        total_amount=total_amount,
        subtotal_amount=item_total,
        delivery_charge=delivery_charge,
        discount_amount=discount_amount,
        coupon_code=applied_coupon_code,
        status=order_status,
        payment_status=payment_status,
        payment_method=pay_method,
        customer_name=order_in.customer_name,
        customer_phone=order_in.customer_phone,
        chat_session_id=order_in.session_id,
        delivery_min_days=delivery["delivery_min_days"],
        delivery_max_days=delivery["delivery_max_days"],
        delivery_estimate=delivery_estimate,
        shipping_address={
            "name": order_in.customer_name,
            "phone": order_in.customer_phone,
            "address": order_in.address,
            "pincode": order_in.pincode,
        }
    )
    db.add(new_order)
    db.flush()
    new_order.invoice_number = f"SSAI-INV-{new_order.id:06d}"

    order_item = OrderItem(
        order_id=new_order.id,
        product_id=product.id,
        variant_id=variant.id,
        quantity=order_in.quantity,
        unit_price=unit_price,
        total_price=item_total
    )
    db.add(order_item)
    db.commit()
    db.refresh(new_order)

    return {
        "success": True,
        "order_number": order_number,
        "invoice_number": new_order.invoice_number,
        "order_id": new_order.id,
        "status": order_status,
        "subtotal_amount": item_total,
        "discount_amount": discount_amount,
        "coupon_code": applied_coupon_code,
        "total_amount": total_amount,
        "delivery_charge": delivery_charge,
        "payment_method": pay_method,
        "delivery_min_days": delivery["delivery_min_days"],
        "delivery_max_days": delivery["delivery_max_days"],
        "delivery_estimate": delivery_estimate,
        "message": (
            f"Order placed successfully! 🎉 Your order will be delivered in {delivery_estimate}."
            if order_in.payment_method.lower() == "cod"
            else "Order saved. Please complete the UPI payment."
        )
    }


@router.post("/upload-payment/{order_id}")
async def upload_payment_screenshot(
    order_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    """
    Upload UPI payment screenshot and update order status.
    """
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    # Save file
    upload_dir = settings.UPLOAD_DIR
    ext = os.path.splitext(file.filename or "screenshot.jpg")[1] or ".jpg"
    filename = f"payment_{order.order_number}_{uuid.uuid4().hex[:8]}{ext}"
    file_path = os.path.join(upload_dir, filename)

    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)

    # Update order
    order.payment_screenshot = f"/uploads/{filename}"
    order.status = "Payment pending verification"
    db.commit()

    delivery_estimate = order.delivery_estimate or get_delivery_settings(db)["delivery_estimate"]

    return {
        "success": True,
        "message": "Thank you! Your payment screenshot is sent for verification ✅",
        "screenshot_url": f"/uploads/{filename}",
        "delivery_estimate": delivery_estimate,
    }


@router.get("/status/phone/{phone}")
def get_order_status_by_phone(phone: str, db: Session = Depends(get_db)):
    """
    Customer-facing: Look up latest order by phone number.
    """
    phone_clean = phone.strip().replace(" ", "").replace("-", "")
    # Try last 10 digits
    if len(phone_clean) > 10:
        phone_clean = phone_clean[-10:]

    order = db.query(Order).filter(
        Order.customer_phone.like(f"%{phone_clean}%")
    ).order_by(desc(Order.created_at)).first()

    if not order:
        return {"found": False, "message": "No order found for this phone number."}

    # Get item details
    item_details = []
    for item in order.items:
        product = db.query(Product).filter(Product.id == item.product_id).first()
        variant = db.query(ProductVariant).filter(ProductVariant.id == item.variant_id).first()
        item_details.append({
            "product_name": product.name if product else "Unknown",
            "size": variant.size if variant else "?",
            "quantity": item.quantity,
            "total_price": item.total_price,
        })

    return {
        "found": True,
        "order_id": order.id,
        "order_number": order.order_number,
        "status": order.status,
        "payment_method": order.payment_method,
        "total_amount": order.total_amount,
        "delivery_estimate": order.delivery_estimate or get_delivery_settings(db)["delivery_estimate"],
        "created_at": order.created_at.strftime("%Y-%m-%dT%H:%M:%SZ") if order.created_at else None,
        "items": item_details,
    }


@router.get("/my")
def get_my_orders(
    current_customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db)
):
    """Customer-facing: return all orders belonging to the signed-in customer."""
    filters = [Order.customer_id == current_customer.id]
    if current_customer.phone:
        clean_phone = current_customer.phone.strip().replace(" ", "").replace("-", "")
        if len(clean_phone) >= 10:
            clean_phone = clean_phone[-10:]
            filters.append(Order.customer_phone.like(f"%{clean_phone}%"))

    orders = (
        db.query(Order)
        .filter(or_(*filters))
        .order_by(desc(Order.created_at))
        .all()
    )
    return {
        "total": len(orders),
        "orders": [format_order_out(o, db) for o in orders],
    }


def build_invoice_payload(order: Order, db: Session) -> dict:
    """Build printable invoice data for an order."""
    shop = get_shop_settings(db)
    delivery = get_delivery_settings(db)
    inv_num = order.invoice_number or f"SSAI-INV-{order.id:06d}"
    items_out = []
    subtotal = 0.0
    for it in order.items:
        line_total = float(it.total_price or 0.0)
        subtotal += line_total
        items_out.append({
            "product_name": it.product.name if it.product else "Dress",
            "size": it.variant.size if it.variant else "Free Size",
            "color": it.variant.color if it.variant else "",
            "quantity": it.quantity,
            "unit_price": float(it.unit_price or 0.0),
            "line_total": line_total,
        })
    del_charge = float(getattr(order, "delivery_charge", 0.0) or 0.0)
    disc_amt = float(getattr(order, "discount_amount", 0.0) or 0.0)
    grand_total = float(order.total_amount if order.total_amount is not None else max(0.0, subtotal - disc_amt) + del_charge)
    return {
        "order_id": order.id,
        "order_number": order.order_number,
        "invoice_number": inv_num,
        "created_at": order.created_at.strftime("%Y-%m-%dT%H:%M:%SZ") if order.created_at else None,
        "status": order.status,
        "is_cancelled": "cancel" in (order.status or "").lower(),
        "payment_method": order.payment_method,
        "payment_channel": "Online" if (order.payment_method or "").lower() in ("upi", "online") else "COD",
        "payment_status": order.payment_status,
        "delivery_estimate": order.delivery_estimate or delivery["delivery_estimate"],
        "customer_name": order.customer_name or "Customer",
        "customer_phone": order.customer_phone or "",
        "shipping_address": order.shipping_address or {},
        "shop": {
            "shop_name": shop["shop_name"],
            "shop_address": shop["shop_address"],
            "shop_phone": shop["shop_phone"],
            "gst_number": shop["gst_number"],
        },
        "items": items_out,
        "subtotal": round(subtotal, 2),
        "coupon_code": getattr(order, "coupon_code", None),
        "discount_amount": round(disc_amt, 2),
        "delivery_charge": round(del_charge, 2),
        "grand_total": round(grand_total, 2),
    }


class OrderReviewCreateIn(BaseModel):
    rating: int
    text: str


@router.post("/{order_id}/review")
def submit_order_review(
    order_id: int,
    body: OrderReviewCreateIn,
    current_customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    """Customer-facing: submit a rating (1-5) and review for a Delivered order."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    owns_by_id = order.customer_id == current_customer.id
    cust_phone = (current_customer.phone or "").strip()[-10:]
    ord_phone = (order.customer_phone or "").strip()[-10:]
    owns_by_phone = order.customer_id is None and bool(cust_phone) and cust_phone == ord_phone
    if not owns_by_id and not owns_by_phone:
        raise HTTPException(status_code=403, detail="You can only review your own orders.")

    if _normalize_order_stage(order.status) != "delivered":
        raise HTTPException(status_code=400, detail="You can only review delivered orders.")

    if body.rating < 1 or body.rating > 5:
        raise HTTPException(status_code=400, detail="Rating must be between 1 and 5.")

    clean_text = (body.text or "").strip()
    if len(clean_text) < 3:
        raise HTTPException(status_code=400, detail="Please enter a short review comment.")

    existing = db.query(ProductReview).filter(ProductReview.order_id == order.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="You have already reviewed this order.")

    if not order.items:
        raise HTTPException(status_code=400, detail="Order has no items to review.")

    first_item = order.items[0]
    size_val = first_item.variant.size if first_item.variant else None
    rev = ProductReview(
        product_id=first_item.product_id,
        order_id=order.id,
        customer_id=current_customer.id,
        size=size_val,
        rating=int(body.rating),
        text=clean_text[:1000],
        is_sample=False,
    )
    db.add(rev)
    db.commit()
    db.refresh(rev)
    return {"success": True, "review_id": rev.id, "message": "Thank you for your review!"}


@router.get("/{order_id}/invoice")
def get_customer_order_invoice(
    order_id: int,
    current_customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    """Customer-facing: return invoice for an order owned by the signed-in customer."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    owns_by_id = order.customer_id == current_customer.id
    cust_phone = (current_customer.phone or "").strip()[-10:]
    ord_phone = (order.customer_phone or "").strip()[-10:]
    owns_by_phone = order.customer_id is None and bool(cust_phone) and cust_phone == ord_phone
    if not owns_by_id and not owns_by_phone:
        raise HTTPException(status_code=403, detail="You can only view invoices for your own orders.")

    return build_invoice_payload(order, db)


def _build_tracking_payload(order: Order, db: Session) -> dict:
    del_settings = get_delivery_settings(db)
    min_days = order.delivery_min_days or del_settings["delivery_min_days"]
    max_days = order.delivery_max_days or del_settings["delivery_max_days"]
    delivery_est = order.delivery_estimate or del_settings["delivery_estimate"]
    base_dt = order.created_at or datetime.utcnow()
    est_start = base_dt + timedelta(days=min_days)
    est_end = base_dt + timedelta(days=max_days)

    stage = _normalize_order_stage(order.status)
    shipped_reached = stage in ("shipped", "delivered") or bool(order.shipped_at) or bool(order.tracking_id)

    def _iso(dt: Optional[datetime]) -> Optional[str]:
        return dt.strftime("%Y-%m-%dT%H:%M:%SZ") if dt else None

    if stage == "cancelled":
        timeline = [
            {"step": "Placed", "completed": True, "timestamp": _iso(order.created_at)},
            {"step": "Cancelled", "completed": True, "timestamp": _iso(order.cancelled_at or order.created_at)},
        ]
    else:
        stage_rank = {"placed": 0, "confirmed": 1, "packed": 2, "shipped": 3, "delivered": 4, "returned": 4}.get(stage, 0)
        timeline = [
            {"step": "Placed", "completed": stage_rank >= 0, "timestamp": _iso(order.created_at)},
            {"step": "Confirmed", "completed": stage_rank >= 1, "timestamp": _iso(order.confirmed_at)},
            {"step": "Packed", "completed": stage_rank >= 2, "timestamp": _iso(order.packed_at)},
            {"step": "Shipped", "completed": stage_rank >= 3, "timestamp": _iso(order.shipped_at)},
            {"step": "Delivered", "completed": stage_rank >= 4, "timestamp": _iso(order.delivered_at)},
        ]

    items_out = []
    for item in order.items:
        product = db.query(Product).filter(Product.id == item.product_id).first()
        variant = db.query(ProductVariant).filter(ProductVariant.id == item.variant_id).first()
        items_out.append({
            "product_name": product.name if product else "Unknown",
            "size": variant.size if variant else "?",
            "quantity": item.quantity,
            "total_price": item.total_price,
        })

    return {
        "order_id": order.id,
        "order_number": order.order_number,
        "status": order.status,
        "payment_method": order.payment_method,
        "payment_status": order.payment_status,
        "total_amount": order.total_amount,
        "shipped": shipped_reached,
        "courier_name": order.courier_name if shipped_reached else None,
        "tracking_id": order.tracking_id if shipped_reached else None,
        "tracking_notice": None if shipped_reached else "Tracking ID will be added once your order is shipped.",
        "delivery_estimate": delivery_est,
        "estimated_delivery_start": _iso(est_start),
        "estimated_delivery_end": _iso(est_end),
        "timeline": timeline,
        "items": items_out,
    }


def _verify_tracking_ownership(order: Order, current_customer: Customer):
    if order.customer_id == current_customer.id:
        return
    c_phone = (current_customer.phone or "").strip().replace(" ", "").replace("-", "")[-10:]
    o_phone = (order.customer_phone or "").strip().replace(" ", "").replace("-", "")[-10:]
    if c_phone and o_phone and c_phone == o_phone:
        return
    if order.customer_id is None:
        raise HTTPException(
            status_code=403,
            detail="This order is not linked to a customer account."
        )
    raise HTTPException(status_code=403, detail="You can only track your own orders.")


@router.get("/{order_id}/tracking")
def track_customer_order_by_id(
    order_id: int,
    current_customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db)
):
    """Dedicated tracking endpoint by order ID for the logged-in customer."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    _verify_tracking_ownership(order, current_customer)
    return _build_tracking_payload(order, db)


@router.get("/track/{identifier}")
def track_customer_order(
    identifier: str,
    current_customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db)
):
    """Track an order by order number or tracking ID. Strictly scoped to the signed-in customer."""
    key = identifier.strip()
    if not key:
        raise HTTPException(status_code=400, detail="Please enter an order number or tracking ID.")

    order = (
        db.query(Order)
        .filter(or_(Order.order_number == key, Order.tracking_id == key))
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail=f"No order found matching '{key}'.")

    _verify_tracking_ownership(order, current_customer)
    return _build_tracking_payload(order, db)


# ==================== CUSTOMER ORDER ACTIONS ====================

def _find_owned_order(db: Session, order_number: str, current_customer: Optional[Customer], phone: Optional[str] = None) -> Order:
    order = db.query(Order).filter(Order.order_number == order_number.strip()).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if current_customer:
        if order.customer_id == current_customer.id:
            return order
        cust_phone = (current_customer.phone or "").strip().replace(" ", "").replace("-", "")[-10:]
        ord_phone = (order.customer_phone or "").strip().replace(" ", "").replace("-", "")[-10:]
        if cust_phone and ord_phone and cust_phone == ord_phone:
            return order
        raise HTTPException(status_code=403, detail="This order does not belong to your account.")
    if phone:
        phone_clean = phone.strip().replace(" ", "").replace("-", "")[-10:]
        ord_phone = (order.customer_phone or "").strip().replace(" ", "").replace("-", "")[-10:]
        if phone_clean and ord_phone and phone_clean == ord_phone:
            return order
    raise HTTPException(status_code=403, detail="Please sign in to manage this order.")


def _check_delivered_within_window(order: Order, db: Session) -> int:
    stage = _normalize_order_stage(order.status)
    if stage != "delivered":
        raise HTTPException(
            status_code=400,
            detail=f"Returns and replacements are allowed only for Delivered orders (current status: {order.status})."
        )
    window_days = get_return_settings(db)["return_window_days"]
    ref_dt = order.delivered_at or order.created_at or datetime.utcnow()
    elapsed_days = (datetime.utcnow() - ref_dt).days
    if elapsed_days > window_days:
        raise HTTPException(
            status_code=400,
            detail=f"The {window_days}-day return/replacement window for order #{order.order_number} has expired."
        )
    return window_days


@router.post("/upload-return-photo")
async def upload_return_photo(
    file: UploadFile = File(...),
    current_customer: Customer = Depends(get_current_customer),
):
    """Upload an optional photo for a return or replacement request."""
    upload_dir = settings.UPLOAD_DIR
    os.makedirs(upload_dir, exist_ok=True)
    ext = os.path.splitext(file.filename or "return.jpg")[1] or ".jpg"
    filename = f"return_{current_customer.id}_{uuid.uuid4().hex[:8]}{ext}"
    file_path = os.path.join(upload_dir, filename)
    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)
    return {"success": True, "photo_url": f"/uploads/{filename}"}


@router.post("/cancel")
def cancel_customer_order(
    action: CustomerOrderActionRequest,
    current_customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db)
):
    """Cancel an order from chat (allowed only for Placed, Confirmed, or Packed)."""
    order = _find_owned_order(db, action.order_number, current_customer, action.phone)
    stage = _normalize_order_stage(order.status)

    if stage == "cancelled":
        return {"success": True, "order_number": order.order_number, "status": order.status, "message": "This order is already cancelled."}

    if stage == "shipped":
        raise HTTPException(
            status_code=400,
            detail="This order is already Shipped, so it cannot be cancelled now. Once it is delivered, you can request a return or replacement instead."
        )
    if stage == "delivered":
        raise HTTPException(
            status_code=400,
            detail="This order has already been delivered, so it cannot be cancelled. You can request a return or replacement instead."
        )
    if stage not in ("placed", "confirmed", "packed"):
        raise HTTPException(status_code=400, detail=f"This order cannot be cancelled (current status: {order.status}).")

    for item in order.items:
        atomic_restore_stock(db, item.variant_id, item.quantity)

    reason_clean = (action.reason or "Customer requested cancellation").strip()[:255]
    addr = dict(order.shipping_address or {}) if isinstance(order.shipping_address, dict) else {}
    addr["cancel_reason"] = reason_clean
    order.shipping_address = addr
    order.status = "Cancelled"
    order.cancelled_at = datetime.utcnow()
    if order.customer_id is None:
        order.customer_id = current_customer.id

    is_upi = (order.payment_method or "").lower() == "upi"
    was_paid = order.payment_status == "paid" or bool(order.payment_screenshot)
    if is_upi and order.payment_status == "paid":
        order.payment_status = "refund_pending"

    if is_upi and was_paid:
        reply_msg = (
            f"Your order **{order.order_number}** has been cancelled (Reason: {reason_clean}) and the items are back in stock. "
            f"Since you paid by UPI, the shop owner will handle your refund within 3 to 5 days."
        )
    elif is_upi:
        reply_msg = (
            f"Your order **{order.order_number}** has been cancelled (Reason: {reason_clean}) and the items are back in stock. "
            f"If any UPI payment was sent, the shop owner will verify and refund it within 3 to 5 days."
        )
    else:
        reply_msg = (
            f"Your order **{order.order_number}** has been cancelled (Reason: {reason_clean}) and the items are back in stock. "
            f"Since this was Cash on Delivery, no payment is due."
        )

    _push_customer_chat_update(
        db, order, reply_msg, "cancelled",
        extra_meta={"cancel_reason": reason_clean},
        dedupe_key=f"cancelled-{order.order_number}",
    )

    db.commit()
    db.refresh(order)
    return {"success": True, "order_number": order.order_number, "status": order.status, "message": reply_msg}


@router.post("/return")
def request_customer_return(
    action: CustomerReturnRequest,
    current_customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db)
):
    """Create a return request for a delivered order within the return window."""
    order = _find_owned_order(db, action.order_number, current_customer, action.phone)
    _check_delivered_within_window(order, db)

    existing = (
        db.query(Return)
        .filter(Return.order_id == order.id, Return.status.notin_(["Rejected", "Refunded"]))
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"A {existing.request_type or 'return'} request (#{existing.id}) is already active for order #{order.order_number} (Status: {existing.status})."
        )

    if not order.items:
        raise HTTPException(status_code=400, detail="Order has no items to return.")

    reason = (action.reason or "Customer requested a return").strip()[:255]
    first_item = order.items[0]
    is_online = (order.payment_method or "").lower() in ("upi", "online")
    if is_online:
        refund_method = "original_payment"
        refund_dest = "Original Online/UPI Payment"
    else:
        refund_method = "upi_bank"
        refund_dest = (
            sanitize_refund_destination(action.refund_destination)
            if action.refund_destination and action.refund_destination.strip()
            else "UPI / Masked Bank (pending)"
        )
    refund_amt = round(float(order.total_amount or 0.0), 2)

    ret = Return(
        order_id=order.id,
        order_item_id=first_item.id,
        customer_id=current_customer.id,
        request_type="return",
        reason=reason,
        photo_url=action.photo_url,
        refund_method=refund_method,
        refund_destination=refund_dest,
        refund_status="pending",
        refund_amount=refund_amt,
        status="Return requested",
    )
    db.add(ret)
    db.flush()

    db.add(ReturnRequestHistory(
        return_id=ret.id,
        from_status=None,
        to_status="Return requested",
        changed_by="customer",
        note=f"{reason} (Refund via {refund_method}: {refund_dest}, ₹{refund_amt:.2f})",
    ))

    refund_msg = (
        f"Refund of **₹{refund_amt:,.0f}** will be sent to your original Online/UPI payment method after pickup."
        if is_online
        else f"Refund of **₹{refund_amt:,.0f}** will be sent to `{refund_dest}` after pickup."
    )
    msg_text = (
        f"Your return request for order **{order.order_number}** has been submitted (Status: **Return requested**).\n"
        f"Reason: {reason}\n{refund_msg}\n\n"
        f"The shop owner will review your request shortly."
    )
    _push_customer_chat_update(
        db, order, msg_text, "return_requested",
        extra_meta={"return_id": ret.id},
    )

    db.commit()
    db.refresh(ret)
    return {
        "success": True,
        "return_id": ret.id,
        "order_number": order.order_number,
        "status": ret.status,
        "message": msg_text,
    }


@router.get("/replace-options/{order_number}")
def get_replace_options(
    order_number: str,
    current_customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db)
):
    """Return in-stock replacement options: other sizes/colours of same dress first, then similar dresses."""
    from app.api.products import format_product_out
    order = _find_owned_order(db, order_number, current_customer)
    _check_delivered_within_window(order, db)

    if not order.items:
        raise HTTPException(status_code=400, detail="Order has no items to replace.")

    orig_item = order.items[0]
    orig_prod = db.query(Product).filter(Product.id == orig_item.product_id).first()
    orig_variant = db.query(ProductVariant).filter(ProductVariant.id == orig_item.variant_id).first() if orig_item.variant_id else None

    def _in_stock_variants(prod: Product, prioritize_different_from: Optional[ProductVariant] = None) -> list:
        variants_out = []
        for v in (prod.variants or []):
            inv = db.query(Inventory).filter(Inventory.variant_id == v.id).first()
            if inv and inv.available_stock > 0:
                variants_out.append({
                    "variant_id": v.id,
                    "size": v.size,
                    "color": v.color,
                    "sku_variant": v.sku_variant,
                    "available_stock": inv.available_stock,
                    "is_different": bool(prioritize_different_from and v.id != prioritize_different_from.id),
                })
        if prioritize_different_from:
            variants_out.sort(key=lambda x: (0 if x["is_different"] else 1, x["size"]))
        return variants_out

    same_dress_option = None
    if orig_prod and orig_prod.is_active:
        same_variants = _in_stock_variants(orig_prod, orig_variant)
        if same_variants:
            p_dict = format_product_out(orig_prod).model_dump()
            p_dict["in_stock_variants"] = same_variants
            p_dict["option_label"] = "Same dress — other size / colour"
            same_dress_option = p_dict

    similar_options = []
    other_active = db.query(Product).filter(
        Product.is_active == True,
        Product.id != (orig_prod.id if orig_prod else -1)
    ).all()

    def _sim_score(p: Product) -> tuple:
        same_cat = 1 if (orig_prod and p.category_id == orig_prod.category_id) else 0
        same_occ = 1 if (orig_prod and p.occasion and orig_prod.occasion and p.occasion.lower() == orig_prod.occasion.lower()) else 0
        return (-same_cat, -same_occ, -(p.rating or 0))

    other_active.sort(key=_sim_score)
    for p in other_active:
        vs = _in_stock_variants(p)
        if vs:
            p_dict = format_product_out(p).model_dump()
            p_dict["in_stock_variants"] = vs
            p_dict["option_label"] = "Similar dress in stock"
            similar_options.append(p_dict)
        if len(similar_options) >= 4:
            break

    return {
        "order_number": order.order_number,
        "original_product_name": orig_prod.name if orig_prod else "Your dress",
        "original_size": orig_variant.size if orig_variant else None,
        "original_color": orig_variant.color if orig_variant else None,
        "same_dress": same_dress_option,
        "similar_dresses": similar_options,
    }


@router.post("/replace")
def request_customer_replace(
    action: CustomerReplaceRequest,
    current_customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db)
):
    """Create a replacement request for a delivered order within the return window."""
    order = _find_owned_order(db, action.order_number, current_customer)
    _check_delivered_within_window(order, db)

    existing = (
        db.query(Return)
        .filter(Return.order_id == order.id, Return.status.notin_(["Rejected", "Refunded"]))
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"A {existing.request_type or 'return'} request (#{existing.id}) is already active for order #{order.order_number} (Status: {existing.status})."
        )

    if not order.items:
        raise HTTPException(status_code=400, detail="Order has no items to replace.")

    rep_prod = db.query(Product).filter(Product.id == action.replacement_product_id, Product.is_active == True).first()
    if not rep_prod:
        raise HTTPException(status_code=404, detail="Selected replacement dress is not available.")

    rep_var = db.query(ProductVariant).filter(
        ProductVariant.product_id == rep_prod.id,
        ProductVariant.sku_variant == action.replacement_variant_sku,
    ).first()
    if not rep_var:
        raise HTTPException(status_code=404, detail="Selected replacement size/colour was not found.")

    inv = db.query(Inventory).filter(Inventory.variant_id == rep_var.id).first()
    if not inv or inv.available_stock < 1:
        raise HTTPException(status_code=400, detail="Sorry, the selected size/colour just went out of stock.")

    reason = (action.reason or "Customer requested a replacement").strip()[:255]
    first_item = order.items[0]
    ret = Return(
        order_id=order.id,
        order_item_id=first_item.id,
        customer_id=current_customer.id,
        request_type="replace",
        reason=reason,
        photo_url=action.photo_url,
        replacement_product_id=rep_prod.id,
        replacement_variant_id=rep_var.id,
        status="Return requested",
    )
    db.add(ret)
    db.flush()

    db.add(ReturnRequestHistory(
        return_id=ret.id,
        from_status=None,
        to_status="Return requested",
        changed_by="customer",
        note=f"Replacement chosen: {rep_prod.name} (Size {rep_var.size}, {rep_var.color}) — {reason}",
    ))

    msg_text = (
        f"Your replacement request for order **{order.order_number}** has been submitted (Status: **Return requested**).\n"
        f"• Replacement chosen: **{rep_prod.name}** (Size: {rep_var.size}, {rep_var.color})\n"
        f"• Reason: {reason}\n\n"
        f"The shop owner will review it shortly and confirm pickup & delivery details."
    )
    _push_customer_chat_update(
        db, order, msg_text, "replace_requested",
        extra_meta={"return_id": ret.id},
    )

    db.commit()
    db.refresh(ret)
    return {
        "success": True,
        "return_id": ret.id,
        "order_number": order.order_number,
        "status": ret.status,
        "replacement_product_name": rep_prod.name,
        "replacement_size": rep_var.size,
        "message": msg_text,
    }


# ==================== ADMIN ENDPOINTS ====================

@router.get("/admin/list")
def admin_list_orders(
    payment_type: Optional[str] = None,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    """Admin: list orders with optional COD/Online filter and payment channel breakdown."""
    all_orders = db.query(Order).order_by(desc(Order.created_at)).all()
    cod_orders = [o for o in all_orders if (o.payment_method or "cod").lower() == "cod"]
    online_orders = [o for o in all_orders if (o.payment_method or "").lower() in ("upi", "online")]

    if payment_type and payment_type.lower() == "cod":
        filtered = cod_orders
    elif payment_type and payment_type.lower() in ("online", "upi"):
        filtered = online_orders
    else:
        filtered = all_orders

    return {
        "total": len(filtered),
        "pending_verification": sum(1 for o in all_orders if o.status == "Payment pending verification"),
        "summary": {
            "cod_count": len(cod_orders),
            "cod_revenue": round(sum(float(o.total_amount or 0) for o in cod_orders if _normalize_order_stage(o.status) != "cancelled"), 2),
            "cod_paid_count": sum(1 for o in cod_orders if o.payment_status == "paid"),
            "online_count": len(online_orders),
            "online_revenue": round(sum(float(o.total_amount or 0) for o in online_orders if _normalize_order_stage(o.status) != "cancelled"), 2),
            "online_paid_count": sum(1 for o in online_orders if o.payment_status == "paid"),
            "total_discount_given": round(sum(float(getattr(o, "discount_amount", 0) or 0) for o in all_orders if _normalize_order_stage(o.status) != "cancelled"), 2),
        },
        "orders": [format_order_out(o, db) for o in filtered]
    }


@router.patch("/admin/{order_id}/status")
def admin_update_order_status(
    order_id: int,
    body: AdminOrderStatusUpdate,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    """Admin: transition order strictly step-by-step with courier tracking and confirmation."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    allowed_statuses = [
        "Placed", "Confirmed", "Packed", "Shipped", "Delivered", "Cancelled",
        "Verified", "Payment rejected",
    ]
    if body.status not in allowed_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Allowed: {allowed_statuses}")

    current_stage = _normalize_order_stage(order.status)
    target_stage = _normalize_order_stage(body.status)

    if current_stage in ORDER_FINAL_STAGES:
        raise HTTPException(
            status_code=400,
            detail=f"Order #{order.order_number} is {order.status} (final and locked) and cannot be moved to {body.status}."
        )

    valid_next_stages = {
        "placed": {"confirmed", "cancelled"},
        "confirmed": {"packed", "cancelled"},
        "packed": {"shipped", "cancelled"},
        "shipped": {"delivered"},
    }
    if target_stage not in valid_next_stages.get(current_stage, set()):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status move from '{order.status}' to '{body.status}'."
        )

    new_status = "Confirmed" if body.status == "Verified" else body.status
    now_utc = datetime.utcnow()

    if new_status == "Shipped":
        courier = (body.courier_name or "").strip()
        trk = (body.tracking_id or "").strip()
        if not courier or not trk:
            raise HTTPException(
                status_code=400,
                detail="Please select a courier and enter a tracking ID before marking the order as Shipped."
            )
        order.courier_name = courier[:100]
        order.tracking_id = trk[:100]
        order.shipped_at = now_utc

    elif new_status == "Cancelled":
        reason_clean = (body.cancel_reason or "").strip()[:255]
        if not reason_clean:
            raise HTTPException(status_code=400, detail="Please enter a reason before cancelling the order.")
        addr = dict(order.shipping_address or {}) if isinstance(order.shipping_address, dict) else {}
        addr["cancel_reason"] = reason_clean
        order.shipping_address = addr
        order.cancelled_at = now_utc
        for item in order.items:
            atomic_restore_stock(db, item.variant_id, item.quantity)

    elif new_status == "Confirmed":
        order.confirmed_at = now_utc
        if (order.payment_method or "").lower() == "upi":
            order.payment_status = "paid"

    elif new_status == "Packed":
        order.packed_at = now_utc

    elif new_status == "Delivered":
        order.delivered_at = now_utc
        if (order.payment_method or "").lower() == "cod":
            order.payment_status = "paid"

    elif new_status == "Payment rejected":
        order.payment_status = "failed"
        order.cancelled_at = now_utc

    order.status = new_status

    item_names = []
    for itm in order.items:
        prod = db.query(Product).filter(Product.id == itm.product_id).first()
        if prod and prod.name:
            item_names.append(prod.name)
    dress_name = ", ".join(dict.fromkeys(item_names)) if item_names else "your dress"
    delivery_estimate = order.delivery_estimate or get_delivery_settings(db)["delivery_estimate"]

    if new_status == "Confirmed":
        msg_content = (
            f"Your order #{order.order_number} ({dress_name}) is confirmed! "
            f"Your order will be delivered in {delivery_estimate}."
        )
        _push_customer_chat_update(db, order, msg_content, "verified", {"dress_name": dress_name}, dedupe_key=f"confirmed-{order.order_number}")
    elif new_status == "Packed":
        msg_content = f"Your order #{order.order_number} ({dress_name}) is packed and ready for shipping! 📦"
        _push_customer_chat_update(db, order, msg_content, "packed", {"dress_name": dress_name}, dedupe_key=f"packed-{order.order_number}")
    elif new_status == "Shipped":
        msg_content = (
            f"Your order #{order.order_number} ({dress_name}) has been shipped with {order.courier_name}, "
            f"tracking ID {order.tracking_id}. 🚚"
        )
        _push_customer_chat_update(
            db, order, msg_content, "shipped",
            {"dress_name": dress_name, "courier_name": order.courier_name, "tracking_id": order.tracking_id},
            dedupe_key=f"shipped-{order.order_number}",
        )
    elif new_status == "Delivered":
        msg_content = f"Your order #{order.order_number} ({dress_name}) was delivered. Thank you! 🎉"
        _push_customer_chat_update(db, order, msg_content, "delivered", {"dress_name": dress_name}, dedupe_key=f"delivered-{order.order_number}")
    elif new_status == "Cancelled":
        reason_text = (order.shipping_address or {}).get("cancel_reason", "") if isinstance(order.shipping_address, dict) else ""
        if (order.payment_method or "").lower() == "upi" and order.payment_status == "paid":
            order.payment_status = "refund_pending"
            refund_note = "Since you paid by UPI, the shop owner will refund your payment within 3 to 5 days."
        elif (order.payment_method or "").lower() == "upi":
            refund_note = "If any UPI payment was sent, the shop owner will handle your refund within 3 to 5 days."
        else:
            refund_note = "Since this was Cash on Delivery, no payment is due."
        msg_content = (
            f"Your order #{order.order_number} ({dress_name}) was cancelled"
            + (f" (Reason: {reason_text}). " if reason_text else ". ")
            + refund_note
        )
        _push_customer_chat_update(db, order, msg_content, "cancelled", {"dress_name": dress_name}, dedupe_key=f"cancelled-{order.order_number}")
    elif new_status == "Payment rejected":
        owner_email = get_setting(db, "owner_contact_email", "kudshiyakathooon@gmail.com")
        msg_content = (
            f"Sorry, we could not verify your payment for order #{order.order_number} ({dress_name}). "
            f"Please contact the shop at {owner_email} or try the payment again."
        )
        _push_customer_chat_update(db, order, msg_content, "rejected", {"dress_name": dress_name}, dedupe_key=f"rejected-{order.order_number}")

    db.commit()
    return {"success": True, "order_id": order_id, "new_status": order.status}


@router.get("/admin/returns")
def admin_list_returns(
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    """Admin: list all return and replacement requests with full history."""
    rets = db.query(Return).order_by(desc(Return.created_at), desc(Return.id)).all()
    results = []
    for r in rets:
        order = r.order
        orig_item = r.order_item
        orig_prod = db.query(Product).filter(Product.id == orig_item.product_id).first() if orig_item else None
        orig_var = db.query(ProductVariant).filter(ProductVariant.id == orig_item.variant_id).first() if (orig_item and orig_item.variant_id) else None
        rep_prod = r.replacement_product
        rep_var = r.replacement_variant

        def _primary_img(p: Optional[Product]) -> Optional[str]:
            if not p or not p.images:
                return None
            for img in p.images:
                if img.is_primary:
                    return img.image_url
            return p.images[0].image_url

        results.append({
            "id": r.id,
            "request_type": r.request_type or "return",
            "status": r.status,
            "reason": r.reason,
            "photo_url": r.photo_url,
            "delivery_person": r.delivery_person,
            "rejection_reason": r.rejection_reason,
            "order_id": r.order_id,
            "order_number": order.order_number if order else f"#{r.order_id}",
            "order_total": order.total_amount if order else 0.0,
            "order_discount_amount": float(getattr(order, "discount_amount", 0.0) or 0.0) if order else 0.0,
            "order_coupon_code": getattr(order, "coupon_code", None) if order else None,
            "payment_method": order.payment_method if order else "cod",
            "refund_method": r.refund_method or ("original_payment" if (order and (order.payment_method or "").lower() in ("upi", "online")) else "upi_bank"),
            "refund_destination": r.refund_destination,
            "refund_status": r.refund_status or "pending",
            "refund_amount": float(r.refund_amount) if r.refund_amount is not None else (float(order.total_amount) if order else 0.0),
            "refund_reference": r.refund_reference,
            "customer_name": (r.customer.name if r.customer and r.customer.name else None) or (order.customer_name if order else "Customer"),
            "customer_phone": (r.customer.phone if r.customer and r.customer.phone else None) or (order.customer_phone if order else ""),
            "original_item": {
                "product_name": orig_prod.name if orig_prod else "Item",
                "size": orig_var.size if orig_var else None,
                "color": orig_var.color if orig_var else None,
                "product_image": _primary_img(orig_prod),
            },
            "replacement_item": {
                "product_id": rep_prod.id,
                "product_name": rep_prod.name,
                "size": rep_var.size if rep_var else None,
                "color": rep_var.color if rep_var else None,
                "product_image": _primary_img(rep_prod),
                "replacement_order_id": r.replacement_order_id,
            } if rep_prod else None,
            "created_at": r.created_at.strftime("%Y-%m-%dT%H:%M:%SZ") if r.created_at else None,
            "updated_at": r.updated_at.strftime("%Y-%m-%dT%H:%M:%SZ") if r.updated_at else None,
            "history": [
                {
                    "id": h.id,
                    "from_status": h.from_status,
                    "to_status": h.to_status,
                    "changed_by": h.changed_by,
                    "note": h.note,
                    "created_at": h.created_at.strftime("%Y-%m-%dT%H:%M:%SZ") if h.created_at else None,
                }
                for h in (r.history or [])
            ],
        })
    return {"total": len(results), "requests": results}


@router.patch("/admin/returns/{return_id}/status")
def admin_update_return_status(
    return_id: int,
    body: AdminReturnStatusUpdate,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    """Admin: update return/replacement request status, save history, and notify customer chat."""
    ret = db.query(Return).filter(Return.id == return_id).first()
    if not ret:
        raise HTTPException(status_code=404, detail="Return/replacement request not found")

    final_statuses = {"Refunded", "Rejected"}
    if ret.status in final_statuses:
        raise HTTPException(status_code=400, detail=f"Request #{ret.id} is already {ret.status} (final) and cannot be changed.")

    valid_transitions = {
        "Return requested": {"Approved", "Rejected"},
        "requested": {"Approved", "Rejected"},
        "Approved": {"Picked up"},
        "Picked up": {"Refunded"},
    }
    allowed_next = valid_transitions.get(ret.status, set())
    if body.status not in allowed_next:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status transition from '{ret.status}' to '{body.status}'. Allowed: {sorted(allowed_next)}"
        )

    order = ret.order
    old_status = ret.status
    req_type = ret.request_type or "return"
    req_label = "replacement" if req_type == "replace" else "return"
    ret_settings = get_return_settings(db)
    pickup_days = ret_settings["pickup_days"]
    delivery_estimate = get_delivery_settings(db)["delivery_estimate"]
    owner_email = get_setting(db, "owner_contact_email", "kudshiyakathooon@gmail.com")

    note = ""
    if body.status == "Approved":
        note = "Approved by owner"

        # For replacement requests, atomically reserve stock & create linked replacement order when approved
        if req_type == "replace" and ret.replacement_product_id and ret.replacement_variant_id and not ret.replacement_order_id:
            rep_prod = ret.replacement_product
            rep_var = ret.replacement_variant
            if not rep_var or not atomic_reserve_stock(db, rep_var.id, 1):
                raise HTTPException(status_code=400, detail="Replacement item is out of stock.")

            rep_order_num = f"REP-{order.order_number}-{ret.id}"
            rep_order = Order(
                order_number=rep_order_num,
                user_id=order.user_id,
                customer_id=order.customer_id or ret.customer_id,
                total_amount=0.0,
                discount_amount=0.0,
                status="Confirmed",
                payment_status=order.payment_status,
                payment_method=order.payment_method,
                customer_name=order.customer_name,
                customer_phone=order.customer_phone,
                chat_session_id=order.chat_session_id,
                delivery_min_days=order.delivery_min_days or get_delivery_settings(db)["delivery_min_days"],
                delivery_max_days=order.delivery_max_days or get_delivery_settings(db)["delivery_max_days"],
                delivery_estimate=delivery_estimate,
                shipping_address={
                    **(order.shipping_address or {}),
                    "replacement_for_order": order.order_number,
                },
            )
            db.add(rep_order)
            db.flush()
            db.add(OrderItem(
                order_id=rep_order.id,
                product_id=rep_prod.id,
                variant_id=rep_var.id,
                quantity=1,
                unit_price=0.0,
                total_price=0.0,
            ))
            ret.replacement_order_id = rep_order.id
            note += f" • Created replacement order #{rep_order_num}"

    elif body.status == "Rejected":
        reason_rej = (body.rejection_reason or "").strip()[:255]
        if not reason_rej:
            raise HTTPException(status_code=400, detail="Please enter a rejection reason.")
        ret.rejection_reason = reason_rej
        ret.refund_status = "not_applicable"
        note = f"Rejected: {reason_rej}"

    elif body.status == "Picked up":
        note = "Item picked up from customer"
        if ret.order_item and ret.order_item.variant_id:
            atomic_restore_stock(db, ret.order_item.variant_id, ret.order_item.quantity or 1)
            note += f" • Restored {ret.order_item.quantity or 1} unit(s) back to size stock"
        if req_type == "return":
            ret.refund_status = "initiated"

    elif body.status == "Refunded":
        refund_amt = float(ret.refund_amount if ret.refund_amount is not None else (order.total_amount or 0.0))
        mock_ref = f"MOCK-REF-{ret.id:05d}"
        ret.refund_reference = mock_ref
        ret.refund_status = "completed"
        note = f"Mock refund completed ({mock_ref}, ₹{refund_amt:,.2f})"
        if req_type == "return":
            order.payment_status = "refunded"

    ret.status = body.status
    ret.updated_at = datetime.utcnow()
    db.add(ReturnRequestHistory(
        return_id=ret.id,
        from_status=old_status,
        to_status=body.status,
        changed_by="admin",
        note=note,
    ))

    # Build automatic friendly customer chat message
    if body.status == "Approved":
        if req_type == "replace":
            rep_name = ret.replacement_product.name if ret.replacement_product else "your replacement item"
            rep_size = f" (Size {ret.replacement_variant.size})" if ret.replacement_variant else ""
            msg_content = (
                f"Your replacement for order **#{order.order_number}** ({rep_name}{rep_size}) is approved! "
                f"Pickup will be arranged within {pickup_days} days, "
                f"and your replacement will be delivered in {delivery_estimate}. Please keep the item packed with tags."
            )
        else:
            msg_content = (
                f"Your return for order **#{order.order_number}** is approved. "
                f"Pickup will be arranged within {pickup_days} days. "
                f"Please keep the item packed with tags. Refunds are handled directly by the owner once picked up."
            )
    elif body.status == "Picked up":
        if req_type == "replace":
            msg_content = (
                f"Your original item for order **#{order.order_number}** has been picked up! "
                f"Your replacement item will be delivered in {delivery_estimate}."
            )
        else:
            msg_content = (
                f"Your item for order **#{order.order_number}** has been picked up! "
                f"The shop owner will handle your refund shortly."
            )
    elif body.status == "Refunded":
        if req_type == "replace":
            msg_content = (
                f"Your replacement request for order **#{order.order_number}** is complete. "
                f"Thank you for shopping with us!"
            )
        else:
            msg_content = (
                f"The shop owner has completed your refund for order **#{order.order_number}**. "
                f"Thank you for shopping with us!"
            )
    else:  # Rejected
        msg_content = (
            f"Sorry, your {req_label} request for order **#{order.order_number}** was not approved. "
            f"Reason: {ret.rejection_reason}. For any questions, please contact the owner at {owner_email}."
        )

    _push_customer_chat_update(
        db, order, msg_content, f"{req_type}_{body.status.lower().replace(' ', '_')}",
        extra_meta={"return_id": ret.id, "request_type": req_type},
    )

    db.commit()
    return {"success": True, "return_id": ret.id, "new_status": ret.status}
