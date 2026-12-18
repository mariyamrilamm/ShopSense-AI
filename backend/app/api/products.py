import json
import os
import re
import time
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, desc, asc
from app.config import settings
from app.database.connection import get_db
from app.models.models import (
    Product, ProductImage, ProductVariant, Inventory, Category, User, AdminAction,
    OrderItem, Wishlist, CartItem, DemandScore, SalesForecast,
    PriceRecommendation, TryOnSession, PurchaseOrderItem
)
from app.schemas.schemas import (
    ProductOut, ProductDetailOut, ProductCreate, ProductUpdate, CategoryOut, ProductImageOut
)
from app.services.auth_service import get_current_admin_user
from app.services.cloudinary_service import upload_image, delete_image
from app.services.bulk_product_service import (
    parse_spreadsheet_rows,
    index_zip_photos,
    validate_bulk_rows,
    import_valid_bulk_rows,
    ai_autofill_from_zip,
    import_ai_edited_rows,
)

router = APIRouter(prefix="/products", tags=["Products"])

def get_project_root() -> str:
    cur = os.path.dirname(os.path.abspath(__file__))
    for _ in range(6):
        if os.path.exists(os.path.join(cur, "frontend")) and os.path.exists(os.path.join(cur, "backend")):
            return cur
        cur = os.path.dirname(cur)
    return cur

def check_garment_exists(garment_image: Optional[str]) -> bool:
    if not garment_image:
        return False
    base_proj = get_project_root()
    filename = os.path.basename(garment_image)
    candidates = [
        os.path.join(base_proj, "frontend", "public", "garments", filename),
        os.path.join(base_proj, "public", "garments", filename),
        os.path.join(base_proj, "backend", "uploads", filename),
        os.path.join(settings.UPLOAD_DIR, filename),
    ]
    return any(os.path.exists(p) for p in candidates)

def auto_sync_garment_files(db: Session):
    """
    Checks if denim-dress.jpg, maxi-gown.jpg or wedding-gown.jpg exist in public/garments/.
    If newly present, copies to frontend/public/garments if needed, connects and enables them.
    """
    import shutil
    base_proj = get_project_root()
    fe_garments = os.path.join(base_proj, "frontend", "public", "garments")
    root_garments = os.path.join(base_proj, "public", "garments")
    os.makedirs(fe_garments, exist_ok=True)
    garment_dirs = [fe_garments, root_garments]

    def _ensure_in_fe(filename: str) -> bool:
        fe_path = os.path.join(fe_garments, filename)
        if os.path.exists(fe_path):
            return True
        root_path = os.path.join(root_garments, filename)
        if os.path.exists(root_path):
            try:
                shutil.copy2(root_path, fe_path)
                return True
            except Exception:
                return True
        return False

    # 1. Denim dress
    if _ensure_in_fe("denim-dress.jpg"):
        denim_prod = db.query(Product).filter(or_(Product.name.ilike("%denim%"), Product.id == 17)).first()
        if denim_prod and not denim_prod.garment_image:
            denim_prod.garment_image = "/garments/denim-dress.jpg"
            denim_prod.try_on_enabled = True
            db.commit()

    # 2. Maxi gown
    if _ensure_in_fe("maxi-gown.jpg"):
        maxi_prod = db.query(Product).filter(or_(Product.name.ilike("%maxi%"), Product.id == 18)).first()
        if maxi_prod and not maxi_prod.garment_image:
            maxi_prod.garment_image = "/garments/maxi-gown.jpg"
            maxi_prod.try_on_enabled = True
            db.commit()

    # 3. Wedding gown
    if _ensure_in_fe("wedding-gown.jpg"):
        wedding_prod = db.query(Product).filter(or_(Product.name.ilike("%wedding%"), Product.id == 22)).first()
        if wedding_prod and not wedding_prod.garment_image:
            wedding_prod.garment_image = "/garments/wedding-gown.jpg"
            wedding_prod.try_on_enabled = True
            db.commit()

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

    garment_img = getattr(p, "garment_image", None)
    garment_exists = check_garment_exists(garment_img)
    is_tryon_on = bool(settings.TRY_ON_ENABLED and getattr(p, "try_on_enabled", False) and garment_exists)

    return ProductOut(
        id=p.id,
        name=p.name,
        slug=p.slug,
        description=p.description,
        category_id=p.category_id,
        category_name=p.category.name if p.category else "",
        price=p.price,
        original_price=p.original_price,
        floor_price=getattr(p, "floor_price", None),
        discount_percent=p.discount_percent,
        sku=p.sku,
        is_active=p.is_active,
        is_trending=getattr(p, "is_trending", False) or False,
        occasion=p.occasion,
        style_type=p.style_type,
        material=getattr(p, "material", "Cotton") or "Cotton",
        length=getattr(p, "length", "Midi (44 inches)") or "Midi (44 inches)",
        sleeves=getattr(p, "sleeves", "Full sleeves") or "Full sleeves",
        includes=getattr(p, "includes", "Dress only") or "Dress only",
        try_on_enabled=is_tryon_on,
        garment_image=garment_img,
        rating=p.rating,
        total_reviews=p.total_reviews,
        primary_image=primary_img,
        available_colors=colors,
        available_sizes=sizes,
        in_stock=(avail_stock > 0),
        total_available_stock=avail_stock,
        wishlisted_count=len(p.wishlist_items),
        cart_count=sum(item.quantity for item in p.cart_items),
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
    try:
        auto_sync_garment_files(db)
    except Exception as e:
        print(f"[Garment Sync Warning]: {e}")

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
    p = db.query(Product).filter(Product.id == id, Product.is_active == True).first()
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")

    base_out = format_product_out(p)
    return ProductDetailOut(
        **base_out.dict(),
        images=p.images,
        variants=p.variants,
        category=p.category
    )

@router.post("/create-full", response_model=ProductDetailOut)
async def create_full_product(
    name: str = Form(...),
    description: Optional[str] = Form(None),
    category_id: int = Form(...),
    color: str = Form("Standard"),
    occasion: str = Form("Casual"),
    style_type: str = Form("Modern"),
    material: Optional[str] = Form(None),
    length: str = Form("Midi (44 inches)"),
    sleeves: str = Form("Full sleeves"),
    includes: str = Form("Dress only"),
    price: float = Form(...),
    original_price: Optional[float] = Form(None),
    sku: Optional[str] = Form(None),
    sizes: str = Form("XS,S,M,L,XL"),
    stock_per_size: int = Form(10),
    images: List[UploadFile] = File([]),
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    # 1. Slug & unique SKU generation
    slug = re.sub(r'[^a-zA-Z0-9]+', '-', name.lower()).strip('-')
    base_slug = slug
    counter = 1
    while db.query(Product).filter(Product.slug == slug).first():
        slug = f"{base_slug}-{counter}"
        counter += 1

    if not sku or not sku.strip():
        sku_clean = re.sub(r'[^A-Z0-9]+', '', name.upper())[:6] or "PROD"
        sku = f"DRS-{sku_clean}-{int(time.time()) % 10000:04d}"
    else:
        sku = sku.strip().upper()
        base_sku = sku
        c_sku = 1
        while db.query(Product).filter(Product.sku == sku).first():
            sku = f"{base_sku}-{c_sku}"
            c_sku += 1

    orig_price = original_price if (original_price and original_price >= price) else round(price * 1.3, 0)
    discount_pct = round(max(0.0, (orig_price - price) / orig_price * 100), 1)

    new_prod = Product(
        name=name.strip(),
        slug=slug,
        description=description.strip() if (description and description.strip()) else (
            f"{name.strip()} with {sleeves} and {length}."
            if not material
            else f"{name.strip()} crafted in {material} with {sleeves} and {length}."
        ),
        category_id=category_id,
        price=price,
        original_price=orig_price,
        discount_percent=discount_pct,
        sku=sku,
        occasion=occasion,
        style_type=style_type,
        material=(material.strip() if material and material.strip() else None),
        length=length,
        sleeves=sleeves,
        includes=includes,
        is_active=True,
        is_trending=False,
        rating=4.8,
        total_reviews=1
    )
    db.add(new_prod)
    db.flush()

    # 2. Variants and Inventory
    size_tokens = [s.strip().upper() for s in sizes.split(",") if s.strip()]
    if not size_tokens:
        size_tokens = ["FREE SIZE"]

    for sz in size_tokens:
        var = ProductVariant(
            product_id=new_prod.id,
            size=sz,
            color=color.strip(),
            sku_variant=f"{new_prod.sku}-{sz}",
            additional_price=0.0
        )
        db.add(var)
        db.flush()

        inv = Inventory(
            variant_id=var.id,
            total_stock=max(0, stock_per_size),
            available_stock=max(0, stock_per_size),
            reserved_stock=0,
            incoming_stock=0,
            reorder_point=3
        )
        db.add(inv)

    # 3. Product Images Upload
    if images:
        is_first = True
        for img_file in images:
            if img_file and img_file.filename:
                try:
                    img_url, pub_id = await upload_image(img_file, folder=f"shopsense/products/{new_prod.id}")
                    db.add(ProductImage(
                        product_id=new_prod.id,
                        image_url=img_url,
                        public_id=pub_id,
                        is_primary=is_first,
                        display_order=0 if is_first else 1
                    ))
                    is_first = False
                except Exception as e:
                    print(f"[Upload Full Product Image Warning]: {e}")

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

    try:
        from app.agents.orchestrator import _CACHE
        _CACHE.clear()
    except Exception:
        pass

    base_out = format_product_out(new_prod)
    return ProductDetailOut(
        **base_out.dict(),
        images=new_prod.images,
        variants=new_prod.variants,
        category=new_prod.category
    )


@router.post("/bulk-preview")
async def bulk_preview_products(
    file: UploadFile = File(...),
    photos_zip: Optional[UploadFile] = File(None),
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db),
):
    raw_bytes = await file.read()
    rows = parse_spreadsheet_rows(file.filename or "", raw_bytes)
    zip_bytes = await photos_zip.read() if (photos_zip and photos_zip.filename) else None
    zip_photos = index_zip_photos(zip_bytes)
    return validate_bulk_rows(rows, db, zip_photos)


@router.post("/bulk-import")
async def bulk_import_products(
    file: UploadFile = File(...),
    photos_zip: Optional[UploadFile] = File(None),
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db),
):
    raw_bytes = await file.read()
    rows = parse_spreadsheet_rows(file.filename or "", raw_bytes)
    zip_bytes = await photos_zip.read() if (photos_zip and photos_zip.filename) else None
    zip_photos = index_zip_photos(zip_bytes)
    preview = validate_bulk_rows(rows, db, zip_photos)
    return await import_valid_bulk_rows(preview, db, current_admin.id, zip_photos)


@router.post("/bulk-ai-autofill")
async def bulk_ai_autofill_products(
    photos_zip: UploadFile = File(...),
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db),
):
    zip_bytes = await photos_zip.read()
    return ai_autofill_from_zip(zip_bytes, db)


@router.post("/bulk-ai-import")
async def bulk_ai_import_products(
    photos_zip: UploadFile = File(...),
    rows_json: str = Form(...),
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db),
):
    try:
        rows = json.loads(rows_json)
        if not isinstance(rows, list):
            raise ValueError("rows_json must be a list")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid rows_json payload.")
    zip_bytes = await photos_zip.read()
    zip_photos = index_zip_photos(zip_bytes)
    return await import_ai_edited_rows(rows, db, current_admin.id, zip_photos)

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

    try:
        from app.agents.orchestrator import _CACHE
        _CACHE.clear()
    except Exception:
        pass

    base_out = format_product_out(new_prod)
    return ProductDetailOut(
        **base_out.dict(),
        images=new_prod.images,
        variants=new_prod.variants,
        category=new_prod.category
    )


@router.post("/bulk-preview")
async def bulk_preview_products(
    file: UploadFile = File(...),
    photos_zip: Optional[UploadFile] = File(None),
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db),
):
    raw_bytes = await file.read()
    rows = parse_spreadsheet_rows(file.filename or "", raw_bytes)
    zip_bytes = await photos_zip.read() if (photos_zip and photos_zip.filename) else None
    zip_photos = index_zip_photos(zip_bytes)
    return validate_bulk_rows(rows, db, zip_photos)


@router.post("/bulk-import")
async def bulk_import_products(
    file: UploadFile = File(...),
    photos_zip: Optional[UploadFile] = File(None),
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db),
):
    raw_bytes = await file.read()
    rows = parse_spreadsheet_rows(file.filename or "", raw_bytes)
    zip_bytes = await photos_zip.read() if (photos_zip and photos_zip.filename) else None
    zip_photos = index_zip_photos(zip_bytes)
    preview = validate_bulk_rows(rows, db, zip_photos)
    return await import_valid_bulk_rows(preview, db, current_admin.id, zip_photos)


@router.post("/bulk-ai-autofill")
async def bulk_ai_autofill_products(
    photos_zip: UploadFile = File(...),
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db),
):
    zip_bytes = await photos_zip.read()
    return ai_autofill_from_zip(zip_bytes, db)


@router.post("/bulk-ai-import")
async def bulk_ai_import_products(
    photos_zip: UploadFile = File(...),
    rows_json: str = Form(...),
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db),
):
    try:
        rows = json.loads(rows_json)
        if not isinstance(rows, list):
            raise ValueError("rows_json must be a list")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid rows_json payload.")
    zip_bytes = await photos_zip.read()
    zip_photos = index_zip_photos(zip_bytes)
    return await import_ai_edited_rows(rows, db, current_admin.id, zip_photos)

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

    prod_name = prod.name
    order_count = db.query(OrderItem).filter(OrderItem.product_id == prod.id).count()

    if order_count > 0:
        # Safe archive: keep order history intact while hiding from customers and lists
        prod.is_active = False
        prod.is_trending = False
        db.add(AdminAction(
            admin_id=current_admin.id,
            action_type="PRODUCT_ARCHIVED",
            target_entity="product",
            target_id=prod.id,
            details={"name": prod_name, "order_item_count": order_count}
        ))
        db.commit()
        try:
            from app.agents.orchestrator import _CACHE
            _CACHE.clear()
        except Exception:
            pass
        return {
            "action": "archived",
            "product_id": id,
            "product_name": prod_name,
            "message": f"Archived \"{prod_name}\" because it has past orders ({order_count} order item(s)). Order history is preserved and it is now hidden from customers and lists."
        }

    # No past orders: safe full delete of images, stock rows, demand signals, and product
    image_urls_to_clean = [img.image_url for img in prod.images if img.image_url]
    for img in prod.images:
        if img.public_id:
            try:
                delete_image(img.public_id)
            except Exception:
                pass

    variant_ids = [v.id for v in prod.variants]
    if variant_ids:
        db.query(PurchaseOrderItem).filter(PurchaseOrderItem.variant_id.in_(variant_ids)).delete(synchronize_session=False)
        db.query(CartItem).filter(CartItem.variant_id.in_(variant_ids)).delete(synchronize_session=False)
        db.query(Inventory).filter(Inventory.variant_id.in_(variant_ids)).delete(synchronize_session=False)

    db.query(CartItem).filter(CartItem.product_id == prod.id).delete(synchronize_session=False)
    db.query(Wishlist).filter(Wishlist.product_id == prod.id).delete(synchronize_session=False)
    db.query(TryOnSession).filter(TryOnSession.product_id == prod.id).delete(synchronize_session=False)
    db.query(DemandScore).filter(DemandScore.product_id == prod.id).delete(synchronize_session=False)
    db.query(SalesForecast).filter(SalesForecast.product_id == prod.id).delete(synchronize_session=False)
    db.query(PriceRecommendation).filter(PriceRecommendation.product_id == prod.id).delete(synchronize_session=False)
    db.query(ProductImage).filter(ProductImage.product_id == prod.id).delete(synchronize_session=False)
    db.query(ProductVariant).filter(ProductVariant.product_id == prod.id).delete(synchronize_session=False)
    db.expire(prod, ["images", "variants", "demand_scores", "sales_forecasts", "price_recommendations"])

    db.delete(prod)
    db.add(AdminAction(
        admin_id=current_admin.id,
        action_type="PRODUCT_DELETED",
        target_entity="product",
        target_id=id,
        details={"name": prod_name}
    ))
    db.commit()

    # Clean up unshared local uploaded image files
    for img_url in image_urls_to_clean:
        if img_url.startswith("/uploads/"):
            still_referenced = db.query(ProductImage).filter(ProductImage.image_url == img_url).count() > 0
            if not still_referenced:
                local_path = os.path.join(settings.UPLOAD_DIR, os.path.basename(img_url))
                if os.path.isfile(local_path):
                    try:
                        os.remove(local_path)
                    except Exception:
                        pass

    try:
        from app.agents.orchestrator import _CACHE
        _CACHE.clear()
    except Exception:
        pass

    return {
        "action": "deleted",
        "product_id": id,
        "product_name": prod_name,
        "message": f"Deleted \"{prod_name}\" completely along with its images, stock rows, and demand signals."
    }

@router.patch("/{id}/toggle-try-on")
def toggle_product_try_on(
    id: int,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    prod = db.query(Product).filter(Product.id == id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")

    current_val = bool(getattr(prod, "try_on_enabled", False))
    prod.try_on_enabled = not current_val
    db.commit()
    db.refresh(prod)

    base_out = format_product_out(prod)
    return {
        "id": prod.id,
        "name": prod.name,
        "try_on_enabled": prod.try_on_enabled,
        "garment_image": prod.garment_image,
        "product": base_out
    }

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
