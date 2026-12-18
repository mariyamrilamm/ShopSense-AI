import datetime
from sqlalchemy.orm import Session
from app.models.models import (
    User, Customer, Category, Supplier, Product, ProductImage,
    ProductVariant, Inventory, Festival, DemandScore, SalesForecast,
    PriceRecommendation, Order, OrderItem, Search, ChatMessage,
    Wishlist, Cart, CartItem, CustomerPreference, Offer, ProductReview
)
from app.services.auth_service import hash_password
from app.services.auth_service import verify_password
from app.config import settings

def seed_sample_offers(db: Session):
    """Idempotently seed sample offers/coupons without modifying existing data."""
    now = datetime.datetime.utcnow()
    year_end = datetime.datetime(now.year, 12, 31, 23, 59, 59)
    desired_offers = [
        Offer(
            code="XMAS15",
            title="Christmas Special 15% Off",
            description="Celebrate Christmas with 15% off across our festive collection!",
            discount_type="percent",
            discount_value=15.0,
            min_order_amount=999.0,
            max_discount=750.0,
            valid_from=now - datetime.timedelta(days=1),
            valid_until=year_end,
            usage_limit=500,
            used_count=0,
            is_active=True,
            festival_tag="Christmas",
        ),
        Offer(
            code="WELCOME10",
            title="10% Off Welcome Offer",
            description="Get 10% off (up to ₹500) on orders ₹999 and above.",
            discount_type="percent",
            discount_value=10.0,
            min_order_amount=999.0,
            max_discount=500.0,
            valid_from=now - datetime.timedelta(days=1),
            valid_until=now + datetime.timedelta(days=90),
            usage_limit=500,
            used_count=0,
            is_active=True,
        ),
        Offer(
            code="FESTIVE200",
            title="₹200 Flat Festive Discount",
            description="Flat ₹200 off on orders ₹2,000 and above.",
            discount_type="flat",
            discount_value=200.0,
            min_order_amount=2000.0,
            max_discount=None,
            valid_from=now - datetime.timedelta(days=1),
            valid_until=now + datetime.timedelta(days=60),
            usage_limit=200,
            used_count=0,
            is_active=True,
        ),
        Offer(
            code="EXPIRED20",
            title="Expired 20% Promo",
            description="Sample expired coupon for server-side validation testing.",
            discount_type="percent",
            discount_value=20.0,
            min_order_amount=500.0,
            max_discount=400.0,
            valid_from=now - datetime.timedelta(days=30),
            valid_until=now - datetime.timedelta(days=5),
            usage_limit=100,
            used_count=0,
            is_active=True,
        ),
    ]
    existing_codes = {o.code for o in db.query(Offer.code).all()}
    added = False
    for offer in desired_offers:
        if offer.code not in existing_codes:
            db.add(offer)
            added = True
    if added:
        db.commit()


def seed_sample_reviews(db: Session):
    """Idempotently seed sample product reviews marked is_sample=True."""
    if db.query(ProductReview).count() > 0:
        return
    prods = db.query(Product).order_by(Product.id.asc()).limit(5).all()
    if not prods:
        return
    samples = [
        ProductReview(
            product_id=prods[0].id,
            size="M",
            rating=5,
            text="Loved the fabric and fit! Very comfortable and delivery was super fast.",
            is_sample=True,
        ),
        ProductReview(
            product_id=prods[0].id,
            size="L",
            rating=2,
            text="Size L felt a bit tight around the waist and stitching quality could be better.",
            is_sample=True,
        ),
        ProductReview(
            product_id=prods[min(1, len(prods) - 1)].id,
            size="S",
            rating=2,
            text="Colour looked slightly darker than the photo and delivery took longer than expected.",
            is_sample=True,
        ),
        ProductReview(
            product_id=prods[min(2, len(prods) - 1)].id,
            size="M",
            rating=3,
            text="Nice dress overall, though the price feels slightly expensive.",
            is_sample=True,
        ),
    ]
    db.add_all(samples)
    db.commit()


def seed_database(db: Session):
    existing_user = db.query(User).filter(User.email == "admin@shopsense.ai").first()
    if existing_user:
        if not verify_password(settings.ADMIN_PASSWORD, existing_user.hashed_password):
            existing_user.hashed_password = hash_password(settings.ADMIN_PASSWORD)
            db.commit()
        seed_sample_offers(db)
        seed_sample_reviews(db)
        return

    print("[Seed] Seeding database with initial data...")

    # 1. Users & Customers
    admin_user = User(
        email="admin@shopsense.ai",
        hashed_password=hash_password(settings.ADMIN_PASSWORD),
        full_name="Retail Manager",
        role="admin",
        is_active=True
    )
    db.add(admin_user)

    customer_user = User(
        email="sophia@shopsense.ai",
        hashed_password=hash_password("Sophia@2026"),
        full_name="Sophia Sharma",
        role="customer",
        is_active=True
    )
    db.add(customer_user)
    db.flush()

    customer_profile = Customer(
        user_id=customer_user.id,
        phone="+91 98765 43210",
        address="42 Lotus Boulevard, Indiranagar",
        city="Bengaluru",
        state="Karnataka",
        postal_code="560038"
    )
    db.add(customer_profile)

    customer_pref = CustomerPreference(
        user_id=customer_user.id,
        preferred_colors=["Baby Pink", "Blush Pink", "Ivory", "Rose Gold"],
        preferred_categories=["Dresses", "Kurtas", "Ethnic Wear"],
        budget_min=1000.0,
        budget_max=4000.0,
        favorite_occasions=["Birthdays", "Festivals", "Casual outings"],
        style_tags=["Romantic", "Chic", "Graceful"],
        consent_granted=True
    )
    db.add(customer_pref)

    # 2. Categories
    categories_data = [
        ("Dresses", "dresses", "Elegant dresses for birthdays, brunches, and celebrations", "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=800&q=80"),
        ("Tops", "tops", "Chic everyday tops, blouses, and knitwear", "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&q=80"),
        ("Jeans", "jeans", "Tailored high-rise denims and relaxed fits", "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&q=80"),
        ("Kurtas", "kurtas", "Festive and everyday hand-embroidered kurtas", "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&q=80"),
        ("Ethnic Wear", "ethnic-wear", "Anarkalis, lehengas, and celebration sets", "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&q=80"),
        ("Skirts", "skirts", "Flowy tulle, pleated, and wrap skirts", "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&q=80"),
        ("Shoes", "shoes", "Block heels, strappy stilettos, and mules", "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=800&q=80"),
        ("Handbags", "handbags", "Quilted crossbodies, tote bags, and clutches", "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800&q=80"),
        ("Accessories", "accessories", "Dainty pearl jewellery, earrings, and scarves", "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&q=80"),
    ]

    cat_map = {}
    for name, slug, desc, img in categories_data:
        cat = Category(name=name, slug=slug, description=desc, image_url=img)
        db.add(cat)
        db.flush()
        cat_map[slug] = cat.id

    # 3. Suppliers
    suppliers_data = [
        ("Aura Textiles & Silk Co.", "aura@suppliers.com", "+91 91234 56789", "Surat, Gujarat", 5, 4.9),
        ("Blush Atelier Couture", "blush@suppliers.com", "+91 92345 67890", "Jaipur, Rajasthan", 7, 4.8),
        ("Heritage Crafts & Weaves", "heritage@suppliers.com", "+91 93456 78901", "Varanasi, UP", 10, 4.7),
        ("Luxe Accessories Studio", "luxe@suppliers.com", "+91 94567 89012", "Mumbai, Maharashtra", 4, 4.8)
    ]
    sup_map = {}
    for name, email, phone, addr, lead, rat in suppliers_data:
        sup = Supplier(name=name, contact_email=email, phone=phone, address=addr, lead_time_days=lead, rating=rat)
        db.add(sup)
        db.flush()
        sup_map[name] = sup.id

    # 4. Festivals
    festivals_data = [
        (
            "Diwali Festive Gala", "diwali-festive-gala",
            "The festival of lights — celebrate in opulent silks, rose gold embellishments, and festive pinks.",
            datetime.datetime(2026, 11, 1), datetime.datetime(2026, 11, 6),
            "Pan-India", ["Gold", "Baby Pink", "Maroon", "Rose Gold"],
            ["Ethnic Wear", "Kurtas", "Festive Sarees"],
            "https://images.unsplash.com/photo-1605651202774-7d573fd3f12d?w=800&q=80"
        ),
        (
            "Winter Wedding Season", "wedding-season",
            "Romantic silhouettes, pastel lehengas, and ethereal evening gowns for cocktail and sangeet nights.",
            datetime.datetime(2026, 11, 15), datetime.datetime(2026, 12, 30),
            "Pan-India", ["Blush Pink", "Ivory", "Rose Gold", "Sage Green"],
            ["Ethnic Wear", "Dresses", "Shoes", "Accessories"],
            "https://images.unsplash.com/photo-1519741497674-611481863552?w=800&q=80"
        ),
        (
            "Christmas & New Year Glam", "christmas-new-year",
            "Sparkle and shine with slip dresses, party heels, and statement evening bags.",
            datetime.datetime(2026, 12, 20), datetime.datetime(2027, 1, 3),
            "National", ["Rose Gold", "Wine Red", "Cream", "Silver"],
            ["Dresses", "Shoes", "Handbags", "Accessories"],
            "https://images.unsplash.com/photo-1512389142860-9c449e58a543?w=800&q=80"
        ),
        (
            "Navratri Celebration", "navratri-celebration",
            "Nine nights of dance and joy with vibrant flare skirts and embellished kurtas.",
            datetime.datetime(2026, 10, 10), datetime.datetime(2026, 10, 19),
            "West & North", ["Rani Pink", "Mustard Yellow", "Royal Blue", "Emerald"],
            ["Ethnic Wear", "Skirts", "Kurtas"],
            "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&q=80"
        ),
    ]
    for name, slug, desc, s_date, e_date, reg, cols, styles, img in festivals_data:
        fest = Festival(
            name=name, slug=slug, description=desc,
            start_date=s_date, end_date=e_date, region=reg,
            suggested_colors=cols, suggested_styles=styles,
            image_url=img, is_active=True
        )
        db.add(fest)

    # 5. Products Catalogue (Real Data with exact prices, discounts, stock, variants matching visual reference)
    products_seed = [
        {
            "name": "Floral Puff Sleeve Dress",
            "slug": "floral-puff-sleeve-dress",
            "description": "Crafted from accordion-pleated chiffon with a delicate floral print, feminine puff sleeves, and sweetheart neckline. Features subtle pastel tones ideal for birthdays and celebrations.",
            "category": "dresses",
            "supplier": "Blush Atelier Couture",
            "price": 1599.0,
            "original_price": 1999.0,
            "discount_percent": 20.0,
            "sku": "DRS-FLORAL-001",
            "occasion": "Birthday",
            "style_type": "Romantic Chic",
            "rating": 4.7,
            "total_reviews": 1200,
            "images": [
                ("https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80", True),
                ("https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=800&q=80", False)
            ],
            "variants": [
                ("XS", "Blush Floral", "#FFD1DC", "DRS-FLORAL-001-XS", 10),
                ("S", "Blush Floral", "#FFD1DC", "DRS-FLORAL-001-S", 15),
                ("M", "Blush Floral", "#FFD1DC", "DRS-FLORAL-001-M", 20),
                ("L", "Blush Floral", "#FFD1DC", "DRS-FLORAL-001-L", 12)
            ]
        },
        {
            "name": "Elegant Midi Dress",
            "slug": "elegant-midi-dress",
            "description": "Elegantly tailored midi dress in solid baby pink with fluttering cap sleeves and a tailored waist. Perfect balance of sophistication and comfort for brunches and dinners.",
            "category": "dresses",
            "supplier": "Blush Atelier Couture",
            "price": 1699.0,
            "original_price": 1999.0,
            "discount_percent": 15.0,
            "sku": "DRS-MIDI-002",
            "occasion": "Birthday",
            "style_type": "Classic Chic",
            "rating": 4.8,
            "total_reviews": 856,
            "images": [
                ("https://images.unsplash.com/photo-1568252542512-9fe8fe9c87bb?w=800&q=80", True)
            ],
            "variants": [
                ("S", "Baby Pink", "#FFB6C1", "DRS-MIDI-002-S", 14),
                ("M", "Baby Pink", "#FFB6C1", "DRS-MIDI-002-M", 18),
                ("L", "Baby Pink", "#FFB6C1", "DRS-MIDI-002-L", 8)
            ]
        },
        {
            "name": "Tiered Dress",
            "slug": "tiered-dress",
            "description": "Airy layered tiers with button-down front in luminous blush pink. Designed for graceful movement and effortless styling.",
            "category": "dresses",
            "supplier": "Blush Atelier Couture",
            "price": 1499.0,
            "original_price": 1999.0,
            "discount_percent": 25.0,
            "sku": "DRS-TIERED-003",
            "occasion": "Birthday",
            "style_type": "Modern Casual",
            "rating": 4.6,
            "total_reviews": 720,
            "images": [
                ("https://images.unsplash.com/photo-1585487000160-6ebcfceb0d03?w=800&q=80", True)
            ],
            "variants": [
                ("S", "Pastel Pink", "#FFD1DC", "DRS-TIERED-003-S", 12),
                ("M", "Pastel Pink", "#FFD1DC", "DRS-TIERED-003-M", 16),
                ("L", "Pastel Pink", "#FFD1DC", "DRS-TIERED-003-L", 10)
            ]
        },
        {
            "name": "Square Neck Dress",
            "slug": "square-neck-dress",
            "description": "Clean square neckline with puff shoulders and a cinched smocked bodice in soft rose pink. Flattering on every silhouette.",
            "category": "dresses",
            "supplier": "Blush Atelier Couture",
            "price": 1639.0,
            "original_price": 1999.0,
            "discount_percent": 18.0,
            "sku": "DRS-SQUARE-004",
            "occasion": "Birthday",
            "style_type": "Modern Chic",
            "rating": 4.7,
            "total_reviews": 930,
            "images": [
                ("https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=800&q=80", True)
            ],
            "variants": [
                ("XS", "Blush Pink", "#FFD1DC", "DRS-SQUARE-004-XS", 8),
                ("S", "Blush Pink", "#FFD1DC", "DRS-SQUARE-004-S", 14),
                ("M", "Blush Pink", "#FFD1DC", "DRS-SQUARE-004-M", 18),
                ("L", "Blush Pink", "#FFD1DC", "DRS-SQUARE-004-L", 10)
            ]
        },
        {
            "name": "Blush Rose Pleated Midi Dress",
            "slug": "blush-rose-pleated-midi-dress",
            "description": "Crafted from accordion-pleated chiffon in a gentle blush rose hue. Features a sweetheart neckline, delicate flutter sleeves, and an airy midi skirt perfect for restaurant celebrations and birthday dinners.",
            "category": "dresses",
            "supplier": "Blush Atelier Couture",
            "price": 1899.0,
            "original_price": 2799.0,
            "discount_percent": 32.0,
            "sku": "DRS-BLUSH-001",
            "occasion": "Birthday",
            "style_type": "Romantic Chic",
            "rating": 4.9,
            "total_reviews": 48,
            "images": [
                ("https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=800&q=80", True),
                ("https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80", False)
            ],
            "variants": [
                ("XS", "Blush Pink", "#FFD1DC", "DRS-BLUSH-001-XS", 8),
                ("S", "Blush Pink", "#FFD1DC", "DRS-BLUSH-001-S", 12),
                ("M", "Blush Pink", "#FFD1DC", "DRS-BLUSH-001-M", 15),
                ("L", "Blush Pink", "#FFD1DC", "DRS-BLUSH-001-L", 10),
                ("M", "Cream Ivory", "#FFFDD0", "DRS-CREAM-001-M", 8)
            ]
        },
        {
            "name": "Aura Silk Anarkali Kurta Set",
            "slug": "aura-silk-anarkali-kurta-set",
            "description": "Exquisite chanderi silk anarkali kurta paired with tapered pants and an organza dupatta embellished with rose gold gota patti embroidery. Regal choice for festivals and weddings.",
            "category": "ethnic-wear",
            "supplier": "Heritage Crafts & Weaves",
            "price": 3499.0,
            "original_price": 4999.0,
            "discount_percent": 30.0,
            "sku": "ETH-AURA-002",
            "occasion": "Wedding",
            "style_type": "Festive Ethnic",
            "rating": 4.9,
            "total_reviews": 64,
            "images": [
                ("https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&q=80", True),
                ("https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&q=80", False)
            ],
            "variants": [
                ("S", "Baby Pink & Gold", "#FFD1DC", "ETH-AURA-002-S", 6),
                ("M", "Baby Pink & Gold", "#FFD1DC", "ETH-AURA-002-M", 10),
                ("L", "Baby Pink & Gold", "#FFD1DC", "ETH-AURA-002-L", 8),
                ("XL", "Baby Pink & Gold", "#FFD1DC", "ETH-AURA-002-XL", 4)
            ]
        },
        {
            "name": "Pastel Organza Tiered Sundress",
            "slug": "pastel-organza-tiered-sundress",
            "description": "Sunlit perfection with layered tiers in soft pastel pink. Includes adjustable bow shoulder ties and smocked bodice for a flattering silhouette.",
            "category": "dresses",
            "supplier": "Blush Atelier Couture",
            "price": 1499.0,
            "original_price": 2199.0,
            "discount_percent": 32.0,
            "sku": "DRS-ORGANZA-003",
            "occasion": "College",
            "style_type": "Casual Minimal",
            "rating": 4.7,
            "total_reviews": 32,
            "images": [
                ("https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&q=80", True)
            ],
            "variants": [
                ("S", "Baby Pink", "#FFB6C1", "DRS-ORG-003-S", 14),
                ("M", "Baby Pink", "#FFB6C1", "DRS-ORG-003-M", 20),
                ("L", "Baby Pink", "#FFB6C1", "DRS-ORG-003-L", 12)
            ]
        },
        {
            "name": "Embroidered Chanderi Straight Kurta",
            "slug": "embroidered-chanderi-straight-kurta",
            "description": "Breathable chanderi cotton kurta with subtle tonal thread embroidery and keyhole neck detail. Pairs seamlessly with palazzos or light denim.",
            "category": "kurtas",
            "supplier": "Aura Textiles & Silk Co.",
            "price": 1299.0,
            "original_price": 1899.0,
            "discount_percent": 31.0,
            "sku": "KRT-CHAND-004",
            "occasion": "Casual",
            "style_type": "Modern Ethnic",
            "rating": 4.8,
            "total_reviews": 29,
            "images": [
                ("https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&q=80", True)
            ],
            "variants": [
                ("XS", "Cream Blush", "#FFF0F5", "KRT-CHAND-004-XS", 6),
                ("S", "Cream Blush", "#FFF0F5", "KRT-CHAND-004-S", 15),
                ("M", "Cream Blush", "#FFF0F5", "KRT-CHAND-004-M", 18),
                ("L", "Cream Blush", "#FFF0F5", "KRT-CHAND-004-L", 10)
            ]
        },
        {
            "name": "Satin Halter Slip Cocktail Dress",
            "slug": "satin-halter-slip-cocktail-dress",
            "description": "Liquid satin cocktail dress with a drape halter neck and open back in luminous rose gold. Ideal for birthday soirees and upscale restaurant dinners.",
            "category": "dresses",
            "supplier": "Blush Atelier Couture",
            "price": 1999.0,
            "original_price": 3299.0,
            "discount_percent": 39.0,
            "sku": "DRS-SATIN-005",
            "occasion": "Party",
            "style_type": "Evening Glam",
            "rating": 4.9,
            "total_reviews": 56,
            "images": [
                ("https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=800&q=80", True)
            ],
            "variants": [
                ("S", "Rose Gold", "#B76E79", "DRS-SATIN-005-S", 8),
                ("M", "Rose Gold", "#B76E79", "DRS-SATIN-005-M", 14),
                ("L", "Rose Gold", "#B76E79", "DRS-SATIN-005-L", 9)
            ]
        },
        {
            "name": "High-Rise Wide-Leg Tailored Jeans",
            "slug": "high-rise-wide-leg-tailored-jeans",
            "description": "Premium 100% cotton denim with flattering high waist and clean wide-leg cut. An everyday staple with timeless elegance.",
            "category": "jeans",
            "supplier": "Aura Textiles & Silk Co.",
            "price": 1799.0,
            "original_price": 2499.0,
            "discount_percent": 28.0,
            "sku": "JNS-WIDE-006",
            "occasion": "Casual",
            "style_type": "Minimal Chic",
            "rating": 4.6,
            "total_reviews": 38,
            "images": [
                ("https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&q=80", True)
            ],
            "variants": [
                ("26", "Ecru Cream", "#F5F5DC", "JNS-WIDE-006-26", 10),
                ("28", "Ecru Cream", "#F5F5DC", "JNS-WIDE-006-28", 16),
                ("30", "Ecru Cream", "#F5F5DC", "JNS-WIDE-006-30", 12),
                ("32", "Ecru Cream", "#F5F5DC", "JNS-WIDE-006-32", 6)
            ]
        },
        {
            "name": "Silk Organza Wrap Blouse",
            "slug": "silk-organza-wrap-blouse",
            "description": "Dramatic poet sleeves and an adjustable wrap waist cut from semi-sheer silk organza. Pairs exquisitely with high-rise trousers or skirts.",
            "category": "tops",
            "supplier": "Blush Atelier Couture",
            "price": 1299.0,
            "original_price": 1899.0,
            "discount_percent": 31.0,
            "sku": "TOP-WRAP-007",
            "occasion": "Restaurant",
            "style_type": "Romantic Chic",
            "rating": 4.8,
            "total_reviews": 24,
            "images": [
                ("https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&q=80", True)
            ],
            "variants": [
                ("S", "Blush Pink", "#FFD1DC", "TOP-WRAP-007-S", 12),
                ("M", "Blush Pink", "#FFD1DC", "TOP-WRAP-007-M", 15),
                ("L", "Blush Pink", "#FFD1DC", "TOP-WRAP-007-L", 10)
            ]
        },
        {
            "name": "Flared Tulle Ballet Skirt",
            "slug": "flared-tulle-ballet-skirt",
            "description": "Voluminous four-layer tulle skirt with an elasticated metallic waistband. Dreamy and enchanting for birthday celebrations and festivals.",
            "category": "skirts",
            "supplier": "Blush Atelier Couture",
            "price": 1599.0,
            "original_price": 2299.0,
            "discount_percent": 30.0,
            "sku": "SKT-TULLE-008",
            "occasion": "Birthday",
            "style_type": "Romantic Chic",
            "rating": 4.7,
            "total_reviews": 19,
            "images": [
                ("https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&q=80", True)
            ],
            "variants": [
                ("Free Size", "Dusty Rose", "#DCAE96", "SKT-TULLE-008-FS", 18)
            ]
        },
        {
            "name": "Strappy Rose Gold Block Heels",
            "slug": "strappy-rose-gold-block-heels",
            "description": "Cushioned memory-foam insole with metallic rose-gold vegan leather straps and a supportive 2.5-inch block heel for comfortable all-evening wear.",
            "category": "shoes",
            "supplier": "Luxe Accessories Studio",
            "price": 1499.0,
            "original_price": 2199.0,
            "discount_percent": 32.0,
            "sku": "SH-HEEL-009",
            "occasion": "Party",
            "style_type": "Evening Glam",
            "rating": 4.9,
            "total_reviews": 42,
            "images": [
                ("https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=800&q=80", True)
            ],
            "variants": [
                ("36", "Rose Gold", "#B76E79", "SH-HEEL-009-36", 6),
                ("37", "Rose Gold", "#B76E79", "SH-HEEL-009-37", 10),
                ("38", "Rose Gold", "#B76E79", "SH-HEEL-009-38", 12),
                ("39", "Rose Gold", "#B76E79", "SH-HEEL-009-39", 8)
            ]
        },
        {
            "name": "Blush Quilted Crossbody Bag",
            "slug": "blush-quilted-crossbody-bag",
            "description": "Signature diamond-quilted vegan leather with a brushed gold turn-lock clasp and woven chain shoulder strap. Sized for phone, lip gloss, and essentials.",
            "category": "handbags",
            "supplier": "Luxe Accessories Studio",
            "price": 1299.0,
            "original_price": 1899.0,
            "discount_percent": 31.0,
            "sku": "BAG-QUILT-010",
            "occasion": "Restaurant",
            "style_type": "Luxury Classic",
            "rating": 4.8,
            "total_reviews": 51,
            "images": [
                ("https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800&q=80", True)
            ],
            "variants": [
                ("One Size", "Blush Pink", "#FFD1DC", "BAG-QUILT-010-OS", 24)
            ]
        },
        {
            "name": "Dainty Freshwater Pearl Jewellery Set",
            "slug": "dainty-freshwater-pearl-jewellery-set",
            "description": "Hand-strung baroque freshwater pearls with 18k gold-plated hypoallergenic chain and matching stud earrings. Understated luxury for any outfit.",
            "category": "accessories",
            "supplier": "Luxe Accessories Studio",
            "price": 699.0,
            "original_price": 1099.0,
            "discount_percent": 36.0,
            "sku": "ACC-PEARL-011",
            "occasion": "Casual",
            "style_type": "Minimal Chic",
            "rating": 4.9,
            "total_reviews": 73,
            "images": [
                ("https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&q=80", True)
            ],
            "variants": [
                ("One Size", "Pearl & Gold", "#FDFBF7", "ACC-PEARL-011-OS", 45)
            ]
        },
        {
            "name": "Banarasi Katan Silk Festive Saree",
            "slug": "banarasi-katan-silk-festive-saree",
            "description": "Authentic handloom pure katan silk saree in vivid rani pink with intricate gold zari brocade motifs across the pallu. Unmatched festive splendour.",
            "category": "ethnic-wear",
            "supplier": "Heritage Crafts & Weaves",
            "price": 4899.0,
            "original_price": 6999.0,
            "discount_percent": 30.0,
            "sku": "ETH-BANARASI-012",
            "occasion": "Festivals",
            "style_type": "Heritage Royal",
            "material": "Pure Katan Silk",
            "is_trending": False,
            "rating": 5.0,
            "total_reviews": 18,
            "images": [
                ("https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&q=80", True)
            ],
            "variants": [
                ("Free Size", "Rani Pink & Gold", "#E30B5C", "ETH-BAN-012-FS", 3)  # LOW STOCK: 3 units!
            ]
        },
        {
            "name": "Vintage Washed Button-Down Denim Dress",
            "slug": "vintage-washed-button-down-denim-dress",
            "description": "Premium structured cotton denim midi dress with contrast stitching, full-length button front, and a cinched tie-belt for effortless styling.",
            "category": "dresses",
            "supplier": "Blush Atelier Couture",
            "price": 1799.0,
            "original_price": 2499.0,
            "discount_percent": 28.0,
            "sku": "DRS-DENIM-005",
            "occasion": "Casual",
            "style_type": "Chic Casual",
            "material": "Cotton Denim",
            "is_trending": True,
            "try_on_enabled": True,
            "garment_image": "/garments/denim-dress.jpg",
            "rating": 4.8,
            "total_reviews": 340,
            "images": [
                ("/uploads/denim_dress.jpg", True)
            ],
            "variants": [
                ("XS", "Denim Blue", "#3a608f", "DRS-DENIM-005-XS", 8),
                ("S", "Denim Blue", "#3a608f", "DRS-DENIM-005-S", 16),
                ("M", "Denim Blue", "#3a608f", "DRS-DENIM-005-M", 22),
                ("L", "Denim Blue", "#3a608f", "DRS-DENIM-005-L", 18),
                ("XL", "Denim Blue", "#3a608f", "DRS-DENIM-005-XL", 10),
            ]
        },
        {
            "name": "Celestial Blue Flowy Maxi Gown",
            "slug": "celestial-blue-flowy-maxi-gown",
            "description": "Ethereal floor-length pleated maxi gown in soft celestial blue chiffon with flutter sleeves and cascading tiered hem.",
            "category": "dresses",
            "supplier": "Blush Atelier Couture",
            "price": 2299.0,
            "original_price": 2999.0,
            "discount_percent": 23.0,
            "sku": "DRS-MAXI-006",
            "occasion": "Party",
            "style_type": "Romantic Chic",
            "material": "Pleated Chiffon",
            "is_trending": True,
            "rating": 4.9,
            "total_reviews": 215,
            "images": [
                ("/uploads/maxi_gown.jpg", True)
            ],
            "variants": [
                ("XS", "Celestial Blue", "#87ceeb", "DRS-MAXI-006-XS", 1),
                ("S", "Celestial Blue", "#87ceeb", "DRS-MAXI-006-S", 0),
                ("M", "Celestial Blue", "#87ceeb", "DRS-MAXI-006-M", 1),
                ("L", "Celestial Blue", "#87ceeb", "DRS-MAXI-006-L", 0),
                ("XL", "Celestial Blue", "#87ceeb", "DRS-MAXI-006-XL", 0),
            ]
        },
        {
            "name": "Embroidered Sage Green Straight Kurta",
            "slug": "embroidered-sage-green-straight-kurta",
            "description": "Elegant straight-cut kurta crafted from rich chanderi cotton silk with delicate tonal threadwork and side slits for graceful movement.",
            "category": "kurtas",
            "supplier": "Heritage Crafts & Weaves",
            "price": 1499.0,
            "original_price": 1999.0,
            "discount_percent": 25.0,
            "sku": "KRT-SAGE-007",
            "occasion": "Festive",
            "style_type": "Ethnic Grace",
            "material": "Chanderi Silk Cotton",
            "is_trending": True,
            "try_on_enabled": True,
            "garment_image": "/garments/denim-dress.jpg",
            "rating": 4.8,
            "total_reviews": 180,
            "images": [
                ("/uploads/kurta.jpg", True)
            ],
            "variants": [
                ("S", "Sage Green", "#9caf88", "KRT-SAGE-007-S", 14),
                ("M", "Sage Green", "#9caf88", "KRT-SAGE-007-M", 25),
                ("L", "Sage Green", "#9caf88", "KRT-SAGE-007-L", 20),
                ("XL", "Sage Green", "#9caf88", "KRT-SAGE-007-XL", 15),
                ("XXL", "Sage Green", "#9caf88", "KRT-SAGE-007-XXL", 8),
            ]
        },
        {
            "name": "Royal Ivory Zari Embroidered Salwar Suit",
            "slug": "royal-ivory-zari-salwar-suit",
            "description": "Luminous ivory and golden zari embroidered salwar suit set complete with matching tapered trousers and sheer organza dupatta.",
            "category": "ethnic-wear",
            "supplier": "Heritage Crafts & Weaves",
            "price": 2899.0,
            "original_price": 3799.0,
            "discount_percent": 24.0,
            "sku": "ETH-SALWAR-008",
            "occasion": "Festive",
            "style_type": "Heritage Elegance",
            "material": "Chanderi Silk & Organza",
            "is_trending": True,
            "rating": 4.9,
            "total_reviews": 145,
            "images": [
                ("/uploads/salwar.jpg", True)
            ],
            "variants": [
                ("S", "Ivory Gold", "#fffff0", "ETH-SALWAR-008-S", 10),
                ("M", "Ivory Gold", "#fffff0", "ETH-SALWAR-008-M", 20),
                ("L", "Ivory Gold", "#fffff0", "ETH-SALWAR-008-L", 18),
                ("XL", "Ivory Gold", "#fffff0", "ETH-SALWAR-008-XL", 12),
                ("XXL", "Ivory Gold", "#fffff0", "ETH-SALWAR-008-XXL", 8),
            ]
        },
        {
            "name": "Flared Crepe Modest Abaya",
            "slug": "flared-crepe-modest-abaya",
            "description": "Flowy premium nida crepe modest abaya with flared silhouette, loose bishop sleeves, and subtle self-textured detailing.",
            "category": "ethnic-wear",
            "supplier": "Aura Textiles & Silk Co.",
            "price": 2499.0,
            "original_price": 3299.0,
            "discount_percent": 24.0,
            "sku": "ETH-ABAYA-009",
            "occasion": "Festive",
            "style_type": "Modest Elegance",
            "material": "Nida Crepe",
            "is_trending": True,
            "rating": 4.9,
            "total_reviews": 160,
            "images": [
                ("/uploads/abaya.jpg", True)
            ],
            "variants": [
                ("XS", "Taupe Grey", "#b38b6d", "ETH-ABAYA-009-XS", 0),
                ("S", "Taupe Grey", "#b38b6d", "ETH-ABAYA-009-S", 0),
                ("M", "Taupe Grey", "#b38b6d", "ETH-ABAYA-009-M", 0),
                ("L", "Taupe Grey", "#b38b6d", "ETH-ABAYA-009-L", 0),
                ("XL", "Taupe Grey", "#b38b6d", "ETH-ABAYA-009-XL", 0),
            ]
        },
        {
            "name": "Bridal Champagne Lace Wedding Gown",
            "slug": "bridal-champagne-lace-wedding-gown",
            "description": "Breathtaking bridal champagne lace gown with embroidered bodice, sweetheart neckline, delicate cap sleeves, and sweeping court train.",
            "category": "dresses",
            "supplier": "Blush Atelier Couture",
            "price": 1999.0,
            "original_price": 2999.0,
            "discount_percent": 33.0,
            "sku": "DRS-WEDDING-010",
            "occasion": "wedding",
            "style_type": "Bridal Couture",
            "material": "Embroidered Tulle & Satin",
            "is_trending": False,
            "rating": 4.9,
            "total_reviews": 98,
            "images": [
                ("/uploads/wedding_gown.jpg", True)
            ],
            "variants": [
                ("XS", "Champagne Ivory", "#f7e7ce", "DRS-WEDDING-010-XS", 0),
                ("S", "Champagne Ivory", "#f7e7ce", "DRS-WEDDING-010-S", 1),
                ("M", "Champagne Ivory", "#f7e7ce", "DRS-WEDDING-010-M", 2),
                ("L", "Champagne Ivory", "#f7e7ce", "DRS-WEDDING-010-L", 1),
                ("XL", "Champagne Ivory", "#f7e7ce", "DRS-WEDDING-010-XL", 0),
            ]
        },
        {
            "name": "Glam Crimson Red Party Top",
            "slug": "glam-crimson-red-party-top",
            "description": "Vibrant party-ready crimson top in rich stretch satin knit with flattering square neckline and fitted silhouette.",
            "category": "tops",
            "supplier": "Blush Atelier Couture",
            "price": 999.0,
            "original_price": 1499.0,
            "discount_percent": 33.0,
            "sku": "TOP-PARTY-011",
            "occasion": "party",
            "style_type": "Evening Glam",
            "material": "Ribbed Satin Knit",
            "is_trending": False,
            "rating": 4.7,
            "total_reviews": 112,
            "images": [
                ("/uploads/party_top.jpg", True)
            ],
            "variants": [
                ("XS", "Crimson Red", "#990000", "TOP-PARTY-011-XS", 12),
                ("S", "Crimson Red", "#990000", "TOP-PARTY-011-S", 25),
                ("M", "Crimson Red", "#990000", "TOP-PARTY-011-M", 30),
                ("L", "Crimson Red", "#990000", "TOP-PARTY-011-L", 20),
                ("XL", "Crimson Red", "#990000", "TOP-PARTY-011-XL", 10),
            ]
        },
        {
            "name": "High-Rise Slim Fit Party Jeans",
            "slug": "high-rise-slim-fit-party-jeans",
            "description": "Tailored slim-fit stretch party jeans with high-rise waist, sculpting contour seams, and clean deep indigo wash.",
            "category": "jeans",
            "supplier": "Aura Textiles & Silk Co.",
            "price": 1599.0,
            "original_price": 2199.0,
            "discount_percent": 27.0,
            "sku": "JNS-PARTY-012",
            "occasion": "party",
            "style_type": "Nightout Chic",
            "material": "Stretch Denim Cotton",
            "is_trending": False,
            "rating": 4.8,
            "total_reviews": 85,
            "images": [
                ("/uploads/party_jeans.jpg", True)
            ],
            "variants": [
                ("26", "Denim Blue", "#2b4c7e", "JNS-PARTY-012-26", 10),
                ("28", "Denim Blue", "#2b4c7e", "JNS-PARTY-012-28", 18),
                ("30", "Denim Blue", "#2b4c7e", "JNS-PARTY-012-30", 25),
                ("32", "Denim Blue", "#2b4c7e", "JNS-PARTY-012-32", 20),
                ("34", "Denim Blue", "#2b4c7e", "JNS-PARTY-012-34", 10),
            ]
        }
    ]

    prod_objs = []
    for p_info in products_seed:
        cat_id = cat_map.get(p_info["category"])
        sup_id = sup_map.get(p_info["supplier"])

        prod = Product(
            name=p_info["name"],
            slug=p_info["slug"],
            description=p_info["description"],
            category_id=cat_id,
            supplier_id=sup_id,
            price=p_info["price"],
            original_price=p_info["original_price"],
            discount_percent=p_info["discount_percent"],
            sku=p_info["sku"],
            occasion=p_info["occasion"],
            style_type=p_info["style_type"],
            material=p_info.get("material", "Cotton"),
            is_trending=p_info.get("is_trending", False),
            try_on_enabled=p_info.get("try_on_enabled", False),
            garment_image=p_info.get("garment_image", None),
            rating=p_info["rating"],
            total_reviews=p_info["total_reviews"],
            is_active=True
        )
        db.add(prod)
        db.flush()
        prod_objs.append(prod)

        # Images
        for idx, (img_url, is_primary) in enumerate(p_info["images"]):
            img = ProductImage(
                product_id=prod.id,
                image_url=img_url,
                is_primary=is_primary,
                display_order=idx
            )
            db.add(img)

        # Variants & Inventory
        for size, color, code, v_sku, stock in p_info["variants"]:
            variant = ProductVariant(
                product_id=prod.id,
                size=size,
                color=color,
                color_code=code,
                sku_variant=v_sku,
                additional_price=0.0
            )
            db.add(variant)
            db.flush()

            inv = Inventory(
                variant_id=variant.id,
                total_stock=stock + 2,
                available_stock=stock,
                reserved_stock=2,
                incoming_stock=5 if stock <= 5 else 0,
                damaged_returned_stock=0,
                reorder_point=5
            )
            db.add(inv)

    db.commit()

    # 6. Seed Demand Scores & Sales Forecasts
    for prod in prod_objs:
        is_hero = "Blush" in prod.name or "Aura" in prod.name or "Satin" in prod.name
        s_score = 88.0 if is_hero else 42.0
        c_score = 92.0 if is_hero else 35.0
        w_score = 80.0 if is_hero else 30.0
        a_score = 85.0 if is_hero else 25.0
        p_score = 78.0 if is_hero else 20.0
        u_score = 15.0 if is_hero else 5.0

        # Formula: D = 0.15S + 0.20C + 0.10W + 0.15A + 0.30P + 0.10U
        d_val = round(0.15*s_score + 0.20*c_score + 0.10*w_score + 0.15*a_score + 0.30*p_score + 0.10*u_score, 1)
        d_level = "high" if d_val >= 65 else ("medium" if d_val >= 35 else "low")
        d_trend = "increasing" if is_hero else "stable"

        ds = DemandScore(
            product_id=prod.id,
            search_score=s_score,
            chat_score=c_score,
            wishlist_score=w_score,
            cart_score=a_score,
            purchase_score=p_score,
            unmet_demand_score=u_score,
            composite_demand_score=d_val,
            demand_level=d_level,
            trend_direction=d_trend
        )
        db.add(ds)

        # Sales forecast for next 30 days
        pred_units = 65 if is_hero else 18
        sf = SalesForecast(
            product_id=prod.id,
            forecast_period="Next 30 Days",
            predicted_sales_units=pred_units,
            confidence_lower=int(pred_units * 0.8),
            confidence_upper=int(pred_units * 1.25),
            growth_rate=18.5 if is_hero else 4.2
        )
        db.add(sf)

    # 7. Seed Sample Orders and Searches for realistic analytics
    sample_order = Order(
        order_number="ORD-2026-9041",
        user_id=customer_user.id,
        customer_id=customer_profile.id,
        total_amount=3398.0,
        discount_amount=400.0,
        status="delivered",
        payment_status="paid",
        shipping_address={"city": "Bengaluru", "state": "Karnataka", "pincode": "560038"}
    )
    db.add(sample_order)
    db.flush()

    order_item1 = OrderItem(
        order_id=sample_order.id,
        product_id=prod_objs[0].id,
        variant_id=prod_objs[0].variants[1].id,
        quantity=1,
        unit_price=1899.0,
        total_price=1899.0
    )
    order_item2 = OrderItem(
        order_id=sample_order.id,
        product_id=prod_objs[8].id,
        variant_id=prod_objs[8].variants[1].id,
        quantity=1,
        unit_price=1499.0,
        total_price=1499.0
    )
    db.add(order_item1)
    db.add(order_item2)

    # Searches
    for q in ["baby pink birthday dress", "wedding outfit", "kurtas under 2000", "blush pink", "rose gold heels"]:
        db.add(Search(user_id=customer_user.id, query=q, results_count=4))

    db.commit()
    seed_sample_offers(db)
    seed_sample_reviews(db)
    print("[Seed] Database successfully seeded with 12 products, categories, festivals, and analytics!")
