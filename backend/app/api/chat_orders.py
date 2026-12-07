"""
Chat Orders API
Handles the full ordering flow from the WhatsApp-style chat interface.
"""
import os
import uuid
import shutil
from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from sqlalchemy import desc
from pydantic import BaseModel
from app.database.connection import get_db
from app.models.models import (
    Product, ProductVariant, Inventory, Order, OrderItem,
    Conversation, ChatMessage
)
from app.config import settings
from app.services.auth_service import get_current_admin_user
from app.services.settings_service import get_setting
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
    payment_method: str        # "cod" or "upi"
    session_id: Optional[str] = None


class AdminOrderStatusUpdate(BaseModel):
    status: str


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

    return {
        "id": order.id,
        "order_number": order.order_number,
        "customer_name": order.customer_name,
        "customer_phone": order.customer_phone,
        "status": order.status,
        "payment_method": order.payment_method,
        "payment_screenshot": order.payment_screenshot,
        "total_amount": order.total_amount,
        "shipping_address": order.shipping_address,
        "created_at": order.created_at.strftime("%Y-%m-%dT%H:%M:%SZ") if order.created_at else None,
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

    # 4. Deduct stock
    inv.available_stock -= order_in.quantity
    inv.total_stock -= order_in.quantity

    # 5. Build order
    order_number = f"SS{datetime.utcnow().strftime('%Y%m%d')}{str(uuid.uuid4())[:6].upper()}"
    unit_price = product.price
    total_amount = unit_price * order_in.quantity

    anon_user = get_or_create_anonymous_user(db)

    if order_in.payment_method.lower() == "cod":
        order_status = "Placed (COD)"
        payment_status = "pending"
    else:
        order_status = "Payment pending verification"
        payment_status = "pending"

    new_order = Order(
        order_number=order_number,
        user_id=anon_user.id,
        total_amount=total_amount,
        discount_amount=0.0,
        status=order_status,
        payment_status=payment_status,
        payment_method=order_in.payment_method.lower(),
        customer_name=order_in.customer_name,
        customer_phone=order_in.customer_phone,
        chat_session_id=order_in.session_id,
        shipping_address={
            "name": order_in.customer_name,
            "phone": order_in.customer_phone,
            "address": order_in.address,
            "pincode": order_in.pincode,
        }
    )
    db.add(new_order)
    db.flush()

    order_item = OrderItem(
        order_id=new_order.id,
        product_id=product.id,
        variant_id=variant.id,
        quantity=order_in.quantity,
        unit_price=unit_price,
        total_price=total_amount
    )
    db.add(order_item)
    db.commit()
    db.refresh(new_order)

    return {
        "success": True,
        "order_number": order_number,
        "order_id": new_order.id,
        "status": order_status,
        "total_amount": total_amount,
        "payment_method": order_in.payment_method.lower(),
        "message": (
            f"Order placed successfully! 🎉 It will reach you within a few days."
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

    return {
        "success": True,
        "message": "Thank you! Your payment screenshot is sent for verification ✅",
        "screenshot_url": f"/uploads/{filename}"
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
        "order_number": order.order_number,
        "status": order.status,
        "payment_method": order.payment_method,
        "total_amount": order.total_amount,
        "created_at": order.created_at.strftime("%Y-%m-%dT%H:%M:%SZ") if order.created_at else None,
        "items": item_details,
    }


# ==================== ADMIN ENDPOINTS ====================

@router.get("/admin/list")
def admin_list_orders(
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    """Admin: list all chat orders, most recent first."""
    orders = db.query(Order).order_by(desc(Order.created_at)).all()
    return {
        "total": len(orders),
        "pending_verification": sum(1 for o in orders if o.status == "Payment pending verification"),
        "orders": [format_order_out(o, db) for o in orders]
    }


@router.patch("/admin/{order_id}/status")
def admin_update_order_status(
    order_id: int,
    body: AdminOrderStatusUpdate,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    """Admin: verify or reject UPI payment."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    allowed_statuses = ["Verified", "Payment rejected", "Placed (COD)", "Shipped", "Delivered", "Cancelled"]
    if body.status not in allowed_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Allowed: {allowed_statuses}")

    order.status = body.status
    if body.status == "Verified":
        order.payment_status = "paid"
    elif body.status == "Payment rejected":
        order.payment_status = "failed"

    # Push warm order update message into the customer's chat history on Verify or Reject
    if body.status in ("Verified", "Payment rejected") and order.chat_session_id:
        conv = db.query(Conversation).filter(
            Conversation.session_id == order.chat_session_id
        ).first()
        if not conv:
            conv = Conversation(
                session_id=order.chat_session_id,
                user_id=order.user_id,
                context_data={}
            )
            db.add(conv)
            db.flush()

        item_names = []
        for itm in order.items:
            prod = db.query(Product).filter(Product.id == itm.product_id).first()
            if prod and prod.name:
                item_names.append(prod.name)
        dress_name = ", ".join(dict.fromkeys(item_names)) if item_names else "your dress"

        if body.status == "Verified":
            delivery_estimate = get_setting(db, "delivery_estimate", "3 to 5 days")
            update_kind = "verified"
            msg_content = (
                f"Good news! Your payment for order #{order.order_number} ({dress_name}) is verified "
                f"and your order is confirmed. Your dress will be delivered in about {delivery_estimate}. "
                f"Thank you for shopping with us!"
            )
        else:
            owner_email = get_setting(db, "owner_contact_email", "kudshiyakathooon@gmail.com")
            update_kind = "rejected"
            msg_content = (
                f"Sorry, we could not verify your payment for order #{order.order_number} ({dress_name}). "
                f"Please contact the shop at {owner_email} or try the payment again."
            )

        already_sent = any(
            isinstance(m.metadata_json, dict)
            and m.metadata_json.get("is_order_update") is True
            and m.metadata_json.get("order_number") == order.order_number
            and m.metadata_json.get("order_update_type") == update_kind
            for m in (conv.messages or [])
        )
        if not already_sent:
            now_utc = datetime.utcnow()
            db.add(ChatMessage(
                conversation_id=conv.id,
                role="assistant",
                content=msg_content,
                metadata_json={
                    "is_order_update": True,
                    "order_update_type": update_kind,
                    "order_id": order.id,
                    "order_number": order.order_number,
                    "dress_name": dress_name,
                    "path": "order_update",
                },
                created_at=now_utc,
            ))
            conv.updated_at = now_utc

    db.commit()

    return {"success": True, "order_id": order_id, "new_status": body.status}
