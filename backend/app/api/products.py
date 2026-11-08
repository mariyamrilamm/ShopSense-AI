import re
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, desc, asc
from app.database.connection import get_db
from app.models.models import (
    Product, ProductImage, ProductVariant, Inventory, Category, User, AdminAction
)
from app.schemas.schemas import (
    ProductOut, ProductDetailOut, ProductCreate, ProductUpdate, CategoryOut, ProductImageOut
)
from app.services.auth_service import get_current_admin_user
from app.services.cloudinary_service import upload_image, delete_image

router = APIRouter(prefix="/products", tags=["Products"])

def format_product_out(p: Product) -> ProductOut:
    colors = list(set(v.color for v in p.variants))
    sizes = list(set(v.size for v in p.variants))
    avail_stock = sum(v.inventory.available_stock for v in p.variants if v.inventory) if p.variants else 0
    primary_img = None
    if p.images:
        for img in p.images:
            if img.is_primary:
                primary_img = img.image_url
                break
        if not primary_img:
            primary_img = p.images[0].image_url

    return ProductOut(
        id=p.id,
        name=p.name,
        slug=p.slug,
        description=p.description,
        category_id=p.category_id,
        category_name=p.category.name if p.category else "",
        price=p.price,
        original_price=p.original_price,
        discount_percent=p.discount_percent,
        sku=p.sku,
        is_active=p.is_active,
        is_trending=getattr(p, "is_trending", False) or False,
        occasion=p.occasion,
        style_type=p.style_type,
        material=getattr(p, "material", "Cotton") or "Cotton",
        rating=p.rating,
        total_reviews=p.total_reviews,
        primary_image=primary_img,
        available_colors=colors,
        available_sizes=sizes,
        in_stock=(avail_stock > 0),
        total_available_stock=avail_stock,
        created_at=p.created_at
    )

@router.get("/categories", response_model=List[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return db.query(Category).all()

@router.get("", response_model=List[ProductOut])
def get_products(
    category: Optional[str] = Query(None, description="Category slug or name"),
    min_price: Optional[float] = Query(None),
    max_price: Optional[float] = Query(None),
    color: Optional[str] = Query(None),
    size: Optional[str] = Query(None),
    occasion: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    trending: Optional[bool] = Query(None, description="Filter by trending products"),
    sort_by: Optional[str] = Query("popular", description="popular, trending, price_asc, price_desc, rating, newest"),
    in_stock_only: Optional[bool] = Query(False),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db)
):
    query = db.query(Product).filter(Product.is_active == True)

    if trending is not None:
        query = query.filter(Product.is_trending == trending)

    if category:
        cat = db.query(Category).filter(
            or_(Category.slug == category.lower(), Category.name.ilike(f"%{category}%"))
        ).first()
        if cat:
            query = query.filter(Product.category_id == cat.id)

    if min_price is not None:
        query = query.filter(Product.price >= min_price)
    if max_price is not None:
        query = query.filter(Product.price <= max_price)

    if occasion:
        query = query.filter(Product.occasion.ilike(f"%{occasion}%"))

    if search:
        s_term = search.strip()
        query = query.filter(
            or_(
                Product.name.ilike(f"%{s_term}%"),
                Product.description.ilike(f"%{s_term}%"),
                Product.sku.ilike(f"%{s_term}%"),
                Product.style_type.ilike(f"%{s_term}%")
            )
        )

    # Sorting
    if sort_by == "price_asc":
        query = query.order_by(asc(Product.price))
    elif sort_by == "price_desc":
        query = query.order_by(desc(Product.price))
    elif sort_by == "rating":
        query = query.order_by(desc(Product.rating))
    elif sort_by == "trending":
        query = query.order_by(desc(Product.is_trending), desc(Product.total_reviews))
    elif sort_by == "newest":
        query = query.order_by(desc(Product.created_at))
    else:  # popular
        query = query.order_by(desc(Product.total_reviews), desc(Product.rating))

    products = query.limit(limit).all()

    # Memory filtering for nested variant properties (color, size, in_stock)
    filtered = []
    for p in products:
        if color:
            c_match = any(color.lower() in v.color.lower() for v in p.variants)
            if not c_match:
                continue
        if size:
            s_match = any(size.lower() == v.size.lower() for v in p.variants)
            if not s_match:
                continue
        if in_stock_only:
            stock = sum(v.inventory.available_stock for v in p.variants if v.inventory) if p.variants else 0
            if stock <= 0:
                continue
        filtered.append(format_product_out(p))

    return filtered

@router.get("/{id}", response_model=ProductDetailOut)
def get_product(id: int, db: Session = Depends(get_db)):
    p = db.query(Product).filter(Product.id == id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")

    base_out = format_product_out(p)
    return ProductDetailOut(
        **base_out.dict(),
        images=p.images,
        variants=p.variants,
        category=p.category
    )

@router.post("", response_model=ProductDetailOut)
def create_product(
    product_in: ProductCreate,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    slug = re.sub(r'[^a-zA-Z0-9]+', '-', product_in.name.lower()).strip('-')
    # Check if slug exists, append counter if needed
    base_slug = slug
    counter = 1
    while db.query(Product).filter(Product.slug == slug).first():
        slug = f"{base_slug}-{counter}"
        counter += 1

    new_prod = Product(
        name=product_in.name,
        slug=slug,
        description=product_in.description,
        category_id=product_in.category_id,
        price=product_in.price,
        original_price=product_in.original_price,
        discount_percent=product_in.discount_percent or round(max(0.0, (product_in.original_price - product_in.price)/product_in.original_price * 100), 1),
        sku=product_in.sku,
        occasion=product_in.occasion or "Casual",
        style_type=product_in.style_type or "Modern",
        is_active=True
    )
    db.add(new_prod)
    db.flush()

    # Variants & Inventory
    if product_in.variants:
        for v_in in product_in.variants:
            v = ProductVariant(
                product_id=new_prod.id,
                size=v_in.size,
                color=v_in.color,
                color_code=v_in.color_code,
                sku_variant=v_in.sku_variant,
                additional_price=v_in.additional_price
            )
            db.add(v)
            db.flush()

            inv = Inventory(
                variant_id=v.id,
                total_stock=v_in.initial_stock,
                available_stock=v_in.initial_stock,
                reserved_stock=0,
                incoming_stock=0,
                damaged_returned_stock=0,
                reorder_point=5
            )
            db.add(inv)
    else:
        # Default variant if none specified
        default_v = ProductVariant(
            product_id=new_prod.id,
            size="Free Size",
            color="Standard",
            sku_variant=f"{new_prod.sku}-FS",
            additional_price=0.0
        )
        db.add(default_v)
        db.flush()
        db.add(Inventory(
            variant_id=default_v.id,
            total_stock=15,
            available_stock=15,
            reserved_stock=0,
            incoming_stock=0,
            reorder_point=5
        ))

    # Audit log
    db.add(AdminAction(
        admin_id=current_admin.id,
        action_type="PRODUCT_CREATED",
        target_entity="product",
        target_id=new_prod.id,
        details={"name": new_prod.name, "sku": new_prod.sku, "price": new_prod.price}
    ))

    db.commit()
    db.refresh(new_prod)

    base_out = format_product_out(new_prod)
    return ProductDetailOut(
        **base_out.dict(),
        images=new_prod.images,
        variants=new_prod.variants,
        category=new_prod.category
    )

@router.put("/{id}", response_model=ProductDetailOut)
def update_product(
    id: int,
    prod_update: ProductUpdate,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    prod = db.query(Product).filter(Product.id == id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")

    update_data = prod_update.dict(exclude_unset=True)
    for field, val in update_data.items():
        setattr(prod, field, val)

    # Recalculate discount if price changed
    if prod.original_price > 0 and prod.price <= prod.original_price:
        prod.discount_percent = round((prod.original_price - prod.price) / prod.original_price * 100, 1)

    db.add(AdminAction(
        admin_id=current_admin.id,
        action_type="PRODUCT_UPDATED",
        target_entity="product",
        target_id=prod.id,
        details=update_data
    ))

    db.commit()
    db.refresh(prod)

    base_out = format_product_out(prod)
    return ProductDetailOut(
        **base_out.dict(),
        images=prod.images,
        variants=prod.variants,
        category=prod.category
    )

@router.delete("/{id}")
def delete_product(
    id: int,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    prod = db.query(Product).filter(Product.id == id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")

    prod.is_active = False  # Soft delete
    db.add(AdminAction(
        admin_id=current_admin.id,
        action_type="PRODUCT_DEACTIVATED",
        target_entity="product",
        target_id=prod.id,
        details={"name": prod.name}
    ))
    db.commit()
    return {"message": f"Product '{prod.name}' deactivated successfully"}

# ==================== PRODUCT IMAGE UPLOADS ====================
@router.post("/{id}/images", response_model=ProductImageOut)
async def upload_product_image(
    id: int,
    file: UploadFile = File(...),
    is_primary: bool = False,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    """
    Admin Image Upload:
    Directly uploads image to Cloudinary (or local fallback),
    associates image with product ID in PostgreSQL.
    """
    prod = db.query(Product).filter(Product.id == id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")

    img_url, public_id = await upload_image(file, folder=f"shopsense/products/{prod.id}")

    # If first image or marked is_primary, clear other primaries
    if is_primary or len(prod.images) == 0:
        for existing in prod.images:
            existing.is_primary = False
        is_primary = True

    new_img = ProductImage(
        product_id=prod.id,
        image_url=img_url,
        public_id=public_id,
        is_primary=is_primary,
        display_order=len(prod.images)
    )
    db.add(new_img)

    db.add(AdminAction(
        admin_id=current_admin.id,
        action_type="IMAGE_UPLOADED",
        target_entity="product_image",
        target_id=prod.id,
        details={"image_url": img_url, "public_id": public_id}
    ))

    db.commit()
    db.refresh(new_img)
    return new_img

@router.delete("/{id}/images/{image_id}")
def delete_product_image(
    id: int,
    image_id: int,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    img = db.query(ProductImage).filter(ProductImage.id == image_id, ProductImage.product_id == id).first()
    if not img:
        raise HTTPException(status_code=404, detail="Image not found")

    if img.public_id:
        delete_image(img.public_id)

    db.delete(img)
    db.commit()
    return {"message": "Product image deleted successfully"}
