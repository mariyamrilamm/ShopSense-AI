import sqlite3
import datetime
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "shopsense.db")

def migrate_and_seed():
    print(f"Connecting to database at: {os.path.abspath(DB_PATH)}")
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()

    # 1. Check and add columns if they don't exist
    c.execute("PRAGMA table_info(products);")
    existing_columns = [col[1] for col in c.fetchall()]
    print(f"Existing columns in products: {existing_columns}")

    if "is_trending" not in existing_columns:
        print("Adding column is_trending to products...")
        c.execute("ALTER TABLE products ADD COLUMN is_trending BOOLEAN DEFAULT 0;")
        print("Added is_trending.")

    if "material" not in existing_columns:
        print("Adding column material to products...")
        c.execute("ALTER TABLE products ADD COLUMN material VARCHAR(100) DEFAULT 'Cotton';")
        print("Added material.")

    # Ensure all existing products have is_trending = 0
    c.execute("UPDATE products SET is_trending = 0;")

    # 2. Get category map
    c.execute("SELECT id, slug, name FROM categories;")
    categories = c.fetchall()
    cat_map = {cat[1]: cat[0] for cat in categories} # slug -> id
    print(f"Category map: {cat_map}")

    # Supplier id (default to 1 or 2)
    c.execute("SELECT id FROM suppliers LIMIT 1;")
    default_supplier_id = c.fetchone()[0]

    # 3. Define the 8 items from demo-photos
    demo_products = [
        {
            "name": "Vintage Washed Button-Down Denim Dress",
            "slug": "vintage-washed-button-down-denim-dress",
            "description": "Premium structured cotton denim midi dress with contrast stitching, full-length button front, and a cinched tie-belt for effortless styling.",
            "category_slug": "dresses",
            "price": 1799.0,
            "original_price": 2499.0,
            "discount_percent": 28.0,
            "sku": "DRS-DENIM-005",
            "occasion": "Casual",
            "style_type": "Chic Casual",
            "material": "Cotton Denim",
            "is_trending": True,
            "rating": 4.8,
            "total_reviews": 340,
            "image_url": "/uploads/denim_dress.jpg",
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
            "category_slug": "dresses",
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
            "image_url": "/uploads/maxi_gown.jpg",
            "variants": [
                ("XS", "Celestial Blue", "#87ceeb", "DRS-MAXI-006-XS", 8),
                ("S", "Celestial Blue", "#87ceeb", "DRS-MAXI-006-S", 15),
                ("M", "Celestial Blue", "#87ceeb", "DRS-MAXI-006-M", 20),
                ("L", "Celestial Blue", "#87ceeb", "DRS-MAXI-006-L", 14),
                ("XL", "Celestial Blue", "#87ceeb", "DRS-MAXI-006-XL", 6),
            ]
        },
        {
            "name": "Embroidered Sage Green Straight Kurta",
            "slug": "embroidered-sage-green-straight-kurta",
            "description": "Elegant straight-cut kurta crafted from rich chanderi cotton silk with delicate tonal threadwork and side slits for graceful movement.",
            "category_slug": "kurtas",
            "price": 1499.0,
            "original_price": 1999.0,
            "discount_percent": 25.0,
            "sku": "KRT-SAGE-007",
            "occasion": "Festive",
            "style_type": "Ethnic Grace",
            "material": "Chanderi Silk Cotton",
            "is_trending": True,
            "rating": 4.8,
            "total_reviews": 180,
            "image_url": "/uploads/kurta.jpg",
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
            "category_slug": "ethnic-wear",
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
            "image_url": "/uploads/salwar.jpg",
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
            "category_slug": "ethnic-wear",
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
            "image_url": "/uploads/abaya.jpg",
            "variants": [
                ("XS", "Taupe Grey", "#b38b6d", "ETH-ABAYA-009-XS", 10),
                ("S", "Taupe Grey", "#b38b6d", "ETH-ABAYA-009-S", 15),
                ("M", "Taupe Grey", "#b38b6d", "ETH-ABAYA-009-M", 20),
                ("L", "Taupe Grey", "#b38b6d", "ETH-ABAYA-009-L", 15),
                ("XL", "Taupe Grey", "#b38b6d", "ETH-ABAYA-009-XL", 10),
            ]
        },
        {
            "name": "Bridal Champagne Lace Wedding Gown",
            "slug": "bridal-champagne-lace-wedding-gown",
            "description": "Breathtaking bridal champagne lace gown with embroidered bodice, sweetheart neckline, delicate cap sleeves, and sweeping court train.",
            "category_slug": "dresses",
            "price": 1999.0, # Rule: between ₹1,800 to ₹2,000
            "original_price": 2999.0,
            "discount_percent": 33.0,
            "sku": "DRS-WEDDING-010",
            "occasion": "wedding", # Rule: occasion 'wedding'
            "style_type": "Bridal Couture",
            "material": "Embroidered Tulle & Satin",
            "is_trending": False, # Rule: not in the 5 trending
            "rating": 4.9,
            "total_reviews": 98,
            "image_url": "/uploads/wedding_gown.jpg",
            "variants": [
                ("XS", "Champagne Ivory", "#f7e7ce", "DRS-WEDDING-010-XS", 6),
                ("S", "Champagne Ivory", "#f7e7ce", "DRS-WEDDING-010-S", 12),
                ("M", "Champagne Ivory", "#f7e7ce", "DRS-WEDDING-010-M", 18),
                ("L", "Champagne Ivory", "#f7e7ce", "DRS-WEDDING-010-L", 12),
                ("XL", "Champagne Ivory", "#f7e7ce", "DRS-WEDDING-010-XL", 6),
            ]
        },
        {
            "name": "Glam Crimson Red Party Top",
            "slug": "glam-crimson-red-party-top",
            "description": "Vibrant party-ready crimson top in rich stretch satin knit with flattering square neckline and fitted silhouette.",
            "category_slug": "tops",
            "price": 999.0,
            "original_price": 1499.0,
            "discount_percent": 33.0,
            "sku": "TOP-PARTY-011",
            "occasion": "party", # Rule: occasion 'party'
            "style_type": "Evening Glam",
            "material": "Ribbed Satin Knit",
            "is_trending": False,
            "rating": 4.7,
            "total_reviews": 112,
            "image_url": "/uploads/party_top.jpg",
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
            "category_slug": "jeans",
            "price": 1599.0,
            "original_price": 2199.0,
            "discount_percent": 27.0,
            "sku": "JNS-PARTY-012",
            "occasion": "party", # Rule: occasion 'party'
            "style_type": "Nightout Chic",
            "material": "Stretch Denim Cotton",
            "is_trending": False,
            "rating": 4.8,
            "total_reviews": 85,
            "image_url": "/uploads/party_jeans.jpg",
            "variants": [
                ("26", "Denim Blue", "#2b4c7e", "JNS-PARTY-012-26", 10),
                ("28", "Denim Blue", "#2b4c7e", "JNS-PARTY-012-28", 18),
                ("30", "Denim Blue", "#2b4c7e", "JNS-PARTY-012-30", 25),
                ("32", "Denim Blue", "#2b4c7e", "JNS-PARTY-012-32", 20),
                ("34", "Denim Blue", "#2b4c7e", "JNS-PARTY-012-34", 10),
            ]
        }
    ]

    now_str = datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")

    for p in demo_products:
        cat_id = cat_map.get(p["category_slug"], 1)

        # Check if already exists by SKU
        c.execute("SELECT id FROM products WHERE sku = ?;", (p["sku"],))
        existing = c.fetchone()

        if existing:
            prod_id = existing[0]
            print(f"Updating existing product: {p['name']} (ID: {prod_id})")
            c.execute("""
                UPDATE products SET
                    name = ?, slug = ?, description = ?, category_id = ?, price = ?,
                    original_price = ?, discount_percent = ?, occasion = ?, style_type = ?,
                    material = ?, is_trending = ?, is_active = 1, updated_at = ?
                WHERE id = ?;
            """, (
                p["name"], p["slug"], p["description"], cat_id, p["price"],
                p["original_price"], p["discount_percent"], p["occasion"], p["style_type"],
                p["material"], 1 if p["is_trending"] else 0, now_str, prod_id
            ))
            # Delete old image and variants to re-insert fresh
            c.execute("DELETE FROM product_images WHERE product_id = ?;", (prod_id,))
            c.execute("DELETE FROM inventory WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id = ?);", (prod_id,))
            c.execute("DELETE FROM product_variants WHERE product_id = ?;", (prod_id,))
        else:
            print(f"Inserting new product: {p['name']}")
            c.execute("""
                INSERT INTO products (
                    name, slug, description, category_id, supplier_id, price,
                    original_price, discount_percent, sku, is_active, is_trending,
                    occasion, style_type, material, rating, total_reviews,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?);
            """, (
                p["name"], p["slug"], p["description"], cat_id, default_supplier_id,
                p["price"], p["original_price"], p["discount_percent"], p["sku"],
                1 if p["is_trending"] else 0, p["occasion"], p["style_type"],
                p["material"], p["rating"], p["total_reviews"], now_str, now_str
            ))
            prod_id = c.lastrowid

        # Insert primary image
        c.execute("""
            INSERT INTO product_images (product_id, image_url, is_primary, display_order, created_at)
            VALUES (?, ?, 1, 0, ?);
        """, (prod_id, p["image_url"], now_str))

        # Insert variants and inventory
        for size, color, code, v_sku, stock in p["variants"]:
            c.execute("""
                INSERT INTO product_variants (product_id, size, color, color_code, sku_variant, additional_price)
                VALUES (?, ?, ?, ?, ?, 0.0);
            """, (prod_id, size, color, code, v_sku))
            var_id = c.lastrowid

            c.execute("""
                INSERT INTO inventory (variant_id, total_stock, available_stock, reserved_stock, incoming_stock, damaged_returned_stock, reorder_point, last_restocked_at)
                VALUES (?, ?, ?, 0, 0, 0, 5, ?);
            """, (var_id, stock, stock, now_str))

    conn.commit()
    print("Database migration and product seeding completed successfully!")

    # Verify all products
    c.execute("SELECT id, name, price, occasion, is_trending, material FROM products ORDER BY id;")
    all_products = c.fetchall()
    print("\n--- ALL PRODUCTS IN DATABASE ---")
    trending_count = 0
    for prod in all_products:
        is_trend = bool(prod[4])
        if is_trend:
            trending_count += 1
        print(f"ID {prod[0]:2d} | {prod[1]:<45} | Rs.{prod[2]:<7.0f} | Occasion: {prod[3]:<10} | Trending: {str(is_trend):<5} | Material: {prod[5]}")

    print(f"\nTotal Products: {len(all_products)}")
    print(f"Total Trending Products: {trending_count} (Expected: exactly 5)")
    conn.close()

if __name__ == "__main__":
    migrate_and_seed()
