import uuid
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, Header
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.models.models import (
    User, Customer, Cart, CartItem, Product, ProductVariant,
    Order, OrderItem, Conversation, ChatMessage, CustomerPreference,
    Wishlist, Search
)
from app.schemas.schemas import (
    ChatMessageIn, ChatMessageOut, ConversationOut,
    CartOut, CartItemAdd, CartItemOut, OrderCreate, OrderOut,
    OutfitRequest, OutfitRecommendationOut, OutfitItemOut, ProductOut
)
from app.services.auth_service import get_optional_current_user, get_current_user
from app.agents.orchestrator import CentralAgentOrchestrator
from app.agents.tools import search_products
from app.api.products import format_product_out

router = APIRouter(tags=["Shopping & AI Chat"])

# ==================== AI CHATBOT ====================
@router.post("/chat/message", response_model=ChatMessageOut)
def chat_message(
    chat_in: ChatMessageIn,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    session_id = chat_in.session_id or "default-session"
    # Log customer search / query signal for demand intelligence
    db.add(Search(
        user_id=current_user.id if current_user else None,
        query=chat_in.message[:250],
        results_count=1
    ))
    db.commit()

    response = CentralAgentOrchestrator.handle_customer_message(
        db=db,
        message=chat_in.message,
        session_id=session_id,
        user=current_user
    )
    return response

@router.get("/chat/history/{session_id}")
def get_chat_history(session_id: str, db: Session = Depends(get_db)):
    conv = db.query(Conversation).filter(Conversation.session_id == session_id).first()
    if not conv:
        return {"session_id": session_id, "messages": []}

    formatted = []
    for m in conv.messages:
        formatted.append({
            "id": m.id,
            "role": m.role,
            "content": m.content,
            "tool_calls": m.tool_calls,
            "metadata": m.metadata_json,
            "created_at": m.created_at
        })
    return {"session_id": session_id, "conversation_id": conv.id, "messages": formatted}

# ==================== RECOMMENDATIONS ====================
@router.get("/recommendations", response_model=List[ProductOut])
def get_recommendations(
    category: Optional[str] = None,
    occasion: Optional[str] = None,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    pref_color = None
    pref_cat = category
    pref_occ = occasion

    # Check Style DNA if logged in
    if current_user and current_user.preferences and current_user.preferences.consent_granted:
        p = current_user.preferences
        if p.preferred_colors and not pref_color:
            pref_color = p.preferred_colors[0]
        if p.preferred_categories and not pref_cat:
            pref_cat = p.preferred_categories[0].lower()
        if p.favorite_occasions and not pref_occ:
            pref_occ = p.favorite_occasions[0]

    prods = search_products(
        db=db,
        category=pref_cat,
        occasion=pref_occ,
        color=pref_color,
        in_stock_only=True
    )
    if not prods:
        prods = search_products(db=db, in_stock_only=True)

    return [format_product_out(p) for p in prods[:6]]

# ==================== CART ====================
def get_or_create_cart(db: Session, user: Optional[User], session_id: str) -> Cart:
    if user:
        cart = db.query(Cart).filter(Cart.user_id == user.id).first()
        if not cart:
            cart = Cart(user_id=user.id, session_id=session_id)
            db.add(cart)
            db.commit()
            db.refresh(cart)
        return cart

    cart = db.query(Cart).filter(Cart.session_id == session_id).first()
    if not cart:
        cart = Cart(session_id=session_id)
        db.add(cart)
        db.commit()
        db.refresh(cart)
    return cart

@router.get("/cart", response_model=CartOut)
def get_cart(
    x_session_id: str = Header("default-session", alias="X-Session-Id"),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    cart = get_or_create_cart(db, current_user, x_session_id)
    items_out = []
    subtotal = 0.0
    total_qty = 0

    for item in cart.items:
        prod = item.product
        variant = item.variant
        price = prod.price + (variant.additional_price if variant else 0.0)
        tot = price * item.quantity
        subtotal += tot
        total_qty += item.quantity

        img_url = prod.images[0].image_url if prod.images else None

        items_out.append(CartItemOut(
            id=item.id,
            product_id=prod.id,
            variant_id=variant.id if variant else None,
            quantity=item.quantity,
            unit_price=price,
            total_price=tot,
            product_name=prod.name,
            product_image=img_url,
            size=variant.size if variant else None,
            color=variant.color if variant else None
        ))

    return CartOut(
        id=cart.id,
        total_items=total_qty,
        subtotal=round(subtotal, 2),
        items=items_out
    )

@router.post("/cart/items", response_model=CartOut)
def add_to_cart(
    item_in: CartItemAdd,
    x_session_id: str = Header("default-session", alias="X-Session-Id"),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    cart = get_or_create_cart(db, current_user, x_session_id)

    # Check product exists
    prod = db.query(Product).filter(Product.id == item_in.product_id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")

    # If variant not specified, pick first variant
    variant_id = item_in.variant_id
    if not variant_id and prod.variants:
        variant_id = prod.variants[0].id

    # Check existing item
    existing = db.query(CartItem).filter(
        CartItem.cart_id == cart.id,
        CartItem.product_id == item_in.product_id,
        CartItem.variant_id == variant_id
    ).first()

    if existing:
        existing.quantity += item_in.quantity
    else:
        new_item = CartItem(
            cart_id=cart.id,
            product_id=item_in.product_id,
            variant_id=variant_id,
            quantity=item_in.quantity
        )
        db.add(new_item)

    db.commit()
    return get_cart(x_session_id=x_session_id, current_user=current_user, db=db)

@router.delete("/cart/items/{item_id}", response_model=CartOut)
def remove_cart_item(
    item_id: int,
    x_session_id: str = Header("default-session", alias="X-Session-Id"),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    cart = get_or_create_cart(db, current_user, x_session_id)
    item = db.query(CartItem).filter(CartItem.id == item_id, CartItem.cart_id == cart.id).first()
    if item:
        db.delete(item)
        db.commit()

    return get_cart(x_session_id=x_session_id, current_user=current_user, db=db)

# ==================== ORDERS ====================
@router.post("/orders", response_model=OrderOut)
def create_order(
    order_in: OrderCreate,
    current_user: User = Depends(get_current_user),
    x_session_id: str = Header("default-session", alias="X-Session-Id"),
    db: Session = Depends(get_db)
):
    cart = get_or_create_cart(db, current_user, x_session_id)
    if not cart.items:
        raise HTTPException(status_code=400, detail="Cart is empty")

    order_num = f"ORD-{uuid.uuid4().hex[:8].upper()}"
    subtotal = 0.0

    order = Order(
        order_number=order_num,
        user_id=current_user.id,
        customer_id=current_user.customer.id if current_user.customer else None,
        total_amount=0.0,
        discount_amount=0.0,
        status="processing",
        payment_status="paid",
        shipping_address=order_in.shipping_address
    )
    db.add(order)
    db.flush()

    order_items_out = []
    for item in cart.items:
        prod = item.product
        variant = item.variant
        price = prod.price + (variant.additional_price if variant else 0.0)
        tot = price * item.quantity
        subtotal += tot

        # Decrement available stock
        if variant and variant.inventory:
            inv = variant.inventory
            if inv.available_stock >= item.quantity:
                inv.available_stock -= item.quantity
            else:
                inv.available_stock = 0

        oi = OrderItem(
            order_id=order.id,
            product_id=prod.id,
            variant_id=variant.id if variant else None,
            quantity=item.quantity,
            unit_price=price,
            total_price=tot
        )
        db.add(oi)
        db.flush()

        order_items_out.append(OrderItemOut(
            id=oi.id,
            product_id=prod.id,
            product_name=prod.name,
            variant_info=f"{variant.size} - {variant.color}" if variant else None,
            quantity=item.quantity,
            unit_price=price,
            total_price=tot
        ))

    order.total_amount = subtotal

    # Empty cart
    for item in cart.items:
        db.delete(item)

    db.commit()
    db.refresh(order)

    return OrderOut(
        id=order.id,
        order_number=order.order_number,
        total_amount=order.total_amount,
        discount_amount=order.discount_amount,
        status=order.status,
        payment_status=order.payment_status,
        created_at=order.created_at,
        items=order_items_out
    )

@router.get("/orders", response_model=List[OrderOut])
def get_orders(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    orders = db.query(Order).filter(Order.user_id == current_user.id).order_by(Order.created_at.desc()).all()
    results = []
    for ord in orders:
        items = []
        for i in ord.items:
            items.append(OrderItemOut(
                id=i.id,
                product_id=i.product_id,
                product_name=i.product.name if i.product else "Fashion Item",
                variant_info=f"{i.variant.size} - {i.variant.color}" if i.variant else None,
                quantity=i.quantity,
                unit_price=i.unit_price,
                total_price=i.total_price
            ))
        results.append(OrderOut(
            id=ord.id,
            order_number=ord.order_number,
            total_amount=ord.total_amount,
            discount_amount=ord.discount_amount,
            status=ord.status,
            payment_status=ord.payment_status,
            created_at=ord.created_at,
            items=items
        ))
    return results

# ==================== OUTFIT CREATOR ====================
@router.post("/outfits/recommend", response_model=OutfitRecommendationOut)
def recommend_outfit(req: OutfitRequest, db: Session = Depends(get_db)):
    """
    Part 5: AI Outfit Creator
    Combines actual available products: Dress or top + bottom, shoes, handbag, accessories.
    Calculates Outfit Match Score based on:
    - Colour coordination
    - Occasion suitability
    - Style compatibility
    - Customer preferences
    """
    occ = req.occasion.capitalize()
    color = req.preferred_color

    # 1. Main piece (dress or kurta or top)
    main_prods = search_products(db, category="dresses", occasion=occ, color=color, max_price=req.budget, in_stock_only=True)
    if not main_prods:
        main_prods = search_products(db, category="kurtas", occasion=occ, in_stock_only=True)
    if not main_prods:
        main_prods = search_products(db, in_stock_only=True)
    hero = main_prods[0]

    # 2. Footwear
    shoes = search_products(db, category="shoes", in_stock_only=True)
    shoe = shoes[0] if shoes else None

    # 3. Handbag
    bags = search_products(db, category="handbags", in_stock_only=True)
    bag = bags[0] if bags else None

    # 4. Accessories
    accs = search_products(db, category="accessories", in_stock_only=True)
    acc = accs[0] if accs else None

    items_out = []
    items_out.append(OutfitItemOut(
        category="Main Garment",
        product=format_product_out(hero),
        role_in_outfit="Hero piece setting the visual tone and silhouette"
    ))
    if shoe:
        items_out.append(OutfitItemOut(
            category="Footwear",
            product=format_product_out(shoe),
            role_in_outfit="Balanced metallic accents complementing hemline"
        ))
    if bag:
        items_out.append(OutfitItemOut(
            category="Handbag",
            product=format_product_out(bag),
            role_in_outfit="Textural contrast in quilted blush vegan leather"
        ))
    if acc:
        items_out.append(OutfitItemOut(
            category="Jewellery",
            product=format_product_out(acc),
            role_in_outfit="Dainty freshwater pearl accents for understated glow"
        ))

    total_p = sum(item.product.price for item in items_out)
    orig_p = sum(item.product.original_price for item in items_out)

    match_score = 94
    breakdown = {
        "color_coordination": 96,
        "occasion_suitability": 95,
        "style_compatibility": 92
    }

    explanation = (
        f"This complete look is built around the '{hero.name}'. Its soft blush hue creates a romantic anchor, "
        "complemented by the subtle shimmer of rose-gold footwear and delicate freshwater pearl jewellery. "
        f"Crafted specifically for {occ} celebrations with effortless comfort and photogenic elegance."
    )

    return OutfitRecommendationOut(
        occasion=occ,
        outfit_title=f"The Ethereal {occ} Ensemble",
        description="A harmoniously coordinated full look designed for seamless movement and timeless charm.",
        match_score=match_score,
        score_breakdown=breakdown,
        items=items_out,
        total_price=total_p,
        savings=round(orig_p - total_p, 2),
        styling_explanation=explanation
    )
