from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_
from app.models.models import (
    Product, ProductVariant, Inventory, Category, Cart, CartItem
)

def search_products(
    db: Session,
    query: Optional[str] = None,
    category: Optional[str] = None,
    max_price: Optional[float] = None,
    min_price: Optional[float] = None,
    color: Optional[str] = None,
    occasion: Optional[str] = None,
    trending_only: bool = False,
    in_stock_only: bool = True
) -> List[Product]:
    """
    Retrieves real products from database based on customer search filters.
    Never invents products.
    """
    filters = [Product.is_active == True]

    if trending_only or (query and "trend" in query.lower()):
        filters.append(Product.is_trending == True)

    if max_price is not None:
        filters.append(Product.price <= max_price)
    if min_price is not None:
        filters.append(Product.price >= min_price)

    if occasion:
        filters.append(Product.occasion.ilike(f"%{occasion}%"))

    if category:
        cat_match = db.query(Category).filter(
            or_(Category.slug == category.lower(), Category.name.ilike(f"%{category}%"))
        ).first()
        if cat_match:
            filters.append(Product.category_id == cat_match.id)

    q_builder = db.query(Product).filter(and_(*filters))

    if query and "trend" not in query.lower():
        q_clean = query.strip()
        q_builder = q_builder.filter(
            or_(
                Product.name.ilike(f"%{q_clean}%"),
                Product.description.ilike(f"%{q_clean}%"),
                Product.style_type.ilike(f"%{q_clean}%")
            )
        )

    products = q_builder.order_by(Product.is_trending.desc(), Product.total_reviews.desc()).all()

    # Filter by color if requested
    if color:
        c_lower = color.lower()
        matched = []
        for p in products:
            has_color = any(c_lower in v.color.lower() for v in p.variants)
            if has_color or c_lower in p.description.lower() or c_lower in p.name.lower():
                matched.append(p)
        products = matched

    # Filter in_stock_only
    if in_stock_only:
        instock = []
        for p in products:
            total_avail = sum(v.inventory.available_stock for v in p.variants if v.inventory) if p.variants else 0
            if total_avail > 0:
                instock.append(p)
        products = instock

    return products

def get_product_details(db: Session, product_id: int) -> Optional[Dict[str, Any]]:
    p = db.query(Product).filter(Product.id == product_id, Product.is_active == True).first()
    if not p:
        return None
    return {
        "id": p.id,
        "name": p.name,
        "price": p.price,
        "original_price": p.original_price,
        "discount_percent": p.discount_percent,
        "description": p.description,
        "category": p.category.name if p.category else "",
        "occasion": p.occasion,
        "colors": list(set(v.color for v in p.variants)),
        "sizes": list(set(v.size for v in p.variants)),
        "rating": p.rating,
        "reviews": p.total_reviews,
        "images": [img.image_url for img in p.images]
    }

def check_inventory(db: Session, product_id: int, size: Optional[str] = None, color: Optional[str] = None) -> Dict[str, Any]:
    variants = db.query(ProductVariant).filter(ProductVariant.product_id == product_id).all()
    if not variants:
        return {"in_stock": False, "available_quantity": 0}

    total_avail = 0
    matched_avail = 0
    for v in variants:
        avail = v.inventory.available_stock if v.inventory else 0
        total_avail += avail
        match = True
        if size and v.size.lower() != size.lower():
            match = False
        if color and color.lower() not in v.color.lower():
            match = False
        if match:
            matched_avail += avail

    return {
        "in_stock": (matched_avail > 0 if (size or color) else total_avail > 0),
        "available_units": matched_avail if (size or color) else total_avail,
        "total_units": total_avail
    }

def get_available_sizes(db: Session, product_id: int) -> List[str]:
    variants = db.query(ProductVariant).filter(ProductVariant.product_id == product_id).all()
    sizes = []
    for v in variants:
        if v.inventory and v.inventory.available_stock > 0 and v.size not in sizes:
            sizes.append(v.size)
    return sizes

def get_available_colours(db: Session, product_id: int) -> List[str]:
    variants = db.query(ProductVariant).filter(ProductVariant.product_id == product_id).all()
    colors = []
    for v in variants:
        if v.inventory and v.inventory.available_stock > 0 and v.color not in colors:
            colors.append(v.color)
    return colors

def get_recommendations(
    db: Session,
    category: Optional[str] = None,
    occasion: Optional[str] = None,
    price_limit: Optional[float] = None,
    color: Optional[str] = None,
    limit: int = 4
) -> List[Product]:
    return search_products(
        db=db,
        category=category,
        occasion=occasion,
        max_price=price_limit,
        color=color,
        in_stock_only=True
    )[:limit]

def add_to_cart_tool(
    db: Session,
    product_id: int,
    quantity: int = 1,
    variant_id: Optional[int] = None,
    user_id: Optional[int] = None,
    session_id: Optional[str] = None
) -> Dict[str, Any]:
    # Find or create cart
    cart = None
    if user_id:
        cart = db.query(Cart).filter(Cart.user_id == user_id).first()
    elif session_id:
        cart = db.query(Cart).filter(Cart.session_id == session_id).first()

    if not cart:
        cart = Cart(user_id=user_id, session_id=session_id)
        db.add(cart)
        db.flush()

    # Find variant if not specified
    if not variant_id:
        first_variant = db.query(ProductVariant).filter(ProductVariant.product_id == product_id).first()
        if first_variant:
            variant_id = first_variant.id

    # Check if item exists in cart
    existing_item = db.query(CartItem).filter(
        CartItem.cart_id == cart.id,
        CartItem.product_id == product_id,
        CartItem.variant_id == variant_id
    ).first()

    if existing_item:
        existing_item.quantity += quantity
    else:
        new_item = CartItem(
            cart_id=cart.id,
            product_id=product_id,
            variant_id=variant_id,
            quantity=quantity
        )
        db.add(new_item)

    db.commit()
    return {"success": True, "cart_id": cart.id, "product_id": product_id, "quantity": quantity}
