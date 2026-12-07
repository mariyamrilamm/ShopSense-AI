import sqlite3
import datetime
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "shopsense.db")

def setup_7_dresses():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()

    # 1. Ensure required columns exist in products
    c.execute("PRAGMA table_info(products);")
    existing_cols = [col[1] for col in c.fetchall()]
    print(f"Existing columns: {existing_cols}")

    for col_name, col_def in [
        ("material", "VARCHAR(100) DEFAULT 'Cotton'"),
        ("length", "VARCHAR(100) DEFAULT 'Midi (44 inches)'"),
        ("sleeves", "VARCHAR(100) DEFAULT 'Full sleeves'"),
        ("includes", "VARCHAR(200) DEFAULT 'Dress only'"),
        ("is_trending", "BOOLEAN DEFAULT 0")
    ]:
        if col_name not in existing_cols:
            print(f"Adding column {col_name} to products...")
            c.execute(f"ALTER TABLE products ADD COLUMN {col_name} {col_def};")

    # Set all products inactive first
    c.execute("UPDATE products SET is_active = 0;")
    conn.commit()

    # 2. Get category map
    c.execute("SELECT id, slug FROM categories;")
    cat_map = {slug: cid for cid, slug in c.fetchall()}

    # Supplier
    c.execute("SELECT id FROM suppliers LIMIT 1;")
    supp_row = c.fetchone()
    supplier_id = supp_row[0] if supp_row else 1

    now_str = datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")

    # 3. Exactly 7 products definitions
    seven_products = [
        {
            "sku": "DRS-DENIM-005",
            "name": "Vintage Washed Button-Down Denim Dress",
            "slug": "vintage-washed-button-down-denim-dress",
            "description": "Premium structured cotton denim midi dress with contrast stitching, full-length button front, and a cinched tie-belt for effortless styling.",
            "category_slug": "dresses",
            "price": 1799.0,
            "original_price": 2499.0,
            "discount_percent": 28.0,
            "occasion": "Casual",
            "style_type": "Chic Casual",
            "material": "100% Washed Cotton Denim",
            "length": "Midi (44 inches)",
            "sleeves": "Sleeveless",
            "includes": "Dress only with matching tie-belt (No dupatta, no pant)",
            "is_trending": 1,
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
            "sku": "DRS-MAXI-006",
            "name": "Celestial Blue Flowy Maxi Gown",
            "slug": "celestial-blue-flowy-maxi-gown",
            "description": "Ethereal floor-length pleated maxi gown in soft celestial blue chiffon with flutter sleeves and cascading tiered hem.",
            "category_slug": "dresses",
            "price": 2299.0,
            "original_price": 2999.0,
            "discount_percent": 23.0,
            "occasion": "Party",
            "style_type": "Romantic Chic",
            "material": "Pleated Georgette Chiffon",
            "length": "Floor length (54 inches)",
            "sleeves": "Flutter short sleeves",
            "includes": "Gown only (No dupatta, no pant)",
            "is_trending": 1,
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
            "sku": "KRT-SAGE-007",
            "name": "Embroidered Sage Green Straight Kurta",
            "slug": "embroidered-sage-green-straight-kurta",
            "description": "Elegant straight-cut kurta crafted from rich chanderi cotton silk with delicate tonal threadwork and side slits for graceful movement.",
            "category_slug": "kurtas",
            "price": 1499.0,
            "original_price": 1999.0,
            "discount_percent": 25.0,
            "occasion": "Festive",
            "style_type": "Ethnic Grace",
            "material": "Chanderi Silk Cotton",
            "length": "Calf length (46 inches)",
            "sleeves": "3/4th sleeves",
            "includes": "Kurta only (No dupatta, no pant included)",
            "is_trending": 1,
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
            "sku": "ETH-SALWAR-008",
            "name": "Royal Ivory Zari Embroidered Salwar Suit",
            "slug": "royal-ivory-zari-salwar-suit",
            "description": "Luminous ivory and golden zari embroidered salwar suit set complete with matching tapered trousers and sheer organza dupatta.",
            "category_slug": "ethnic-wear",
            "price": 2899.0,
            "original_price": 3799.0,
            "discount_percent": 24.0,
            "occasion": "Festive",
            "style_type": "Heritage Elegance",
            "material": "Chanderi Silk & Organza",
            "length": "Knee length Kurta (42 inches) + Full Salwar (38 inches)",
            "sleeves": "Full sleeves with zari cuffs",
            "includes": "3-Piece Set: Kurta, Matching Salwar Pant, and Embroidered Organza Dupatta included",
            "is_trending": 1,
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
            "sku": "ETH-ABAYA-009",
            "name": "Flared Crepe Modest Abaya",
            "slug": "flared-crepe-modest-abaya",
            "description": "Flowy premium nida crepe modest abaya with flared silhouette, loose bishop sleeves, and subtle self-textured detailing.",
            "category_slug": "ethnic-wear",
            "price": 2499.0,
            "original_price": 3299.0,
            "discount_percent": 24.0,
            "occasion": "Festive",
            "style_type": "Modest Elegance",
            "material": "Premium Nida Crepe",
            "length": "Full floor length (56 inches)",
            "sleeves": "Full loose bishop sleeves",
            "includes": "Abaya gown with matching hijab/stole (No pant)",
            "is_trending": 1,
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
            "sku": "DRS-WEDDING-010",
            "name": "Bridal Champagne Lace Wedding Gown",
            "slug": "bridal-champagne-lace-wedding-gown",
            "description": "Breathtaking bridal champagne lace gown with embroidered bodice, sweetheart neckline, delicate cap sleeves, and sweeping court train.",
            "category_slug": "dresses",
            "price": 1999.0,
            "original_price": 2999.0,
            "discount_percent": 33.0,
            "occasion": "wedding",
            "style_type": "Bridal Couture",
            "material": "Embroidered French Lace, Tulle & Satin",
            "length": "Floor length with train (58 inches)",
            "sleeves": "Delicate cap sleeves",
            "includes": "Wedding gown only with sweeping court train (No dupatta, no pant)",
            "is_trending": 0,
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
            "sku": "SET-PARTY-025",
            "name": "Party Top & Jeans Set",
            "slug": "party-top-and-jeans-set",
            "description": "Chic 2-piece evening co-ord set featuring the vibrant Crimson Red satin square-neck top paired with high-rise sculpted stretch denim party jeans.",
            "category_slug": "tops",
            "price": 2598.0,
            "original_price": 3698.0,
            "discount_percent": 30.0,
            "occasion": "party",
            "style_type": "Nightout Chic",
            "material": "Crimson Satin Knit Top + Stretch Denim Cotton Jeans",
            "length": "Top: Crop regular (20 inches) | Jeans: High-rise full length (38 inches)",
            "sleeves": "Top: Sleeveless (Square neck) | Jeans: Pants",
            "includes": "Top + Jeans pant",
            "is_trending": 0,
            "image_url": "/uploads/party_top_and_jeans.jpg",
            "variants": [
                ("XS", "Crimson & Indigo", "#990000", "SET-PARTY-025-XS", 10),
                ("S", "Crimson & Indigo", "#990000", "SET-PARTY-025-S", 20),
                ("M", "Crimson & Indigo", "#990000", "SET-PARTY-025-M", 25),
                ("L", "Crimson & Indigo", "#990000", "SET-PARTY-025-L", 20),
                ("XL", "Crimson & Indigo", "#990000", "SET-PARTY-025-XL", 10),
            ]
        }
    ]

    active_ids = []

    for item in seven_products:
        cat_id = cat_map.get(item["category_slug"], 1)

        # Check if already exists by SKU
        c.execute("SELECT id FROM products WHERE sku = ?;", (item["sku"],))
        row = c.fetchone()

        if row:
            prod_id = row[0]
            print(f"Updating product ID {prod_id}: {item['name']}")
            c.execute("""
                UPDATE products SET
                    name = ?, slug = ?, description = ?, category_id = ?, price = ?,
                    original_price = ?, discount_percent = ?, is_active = 1, occasion = ?,
                    style_type = ?, is_trending = ?, material = ?, length = ?, sleeves = ?,
                    includes = ?, updated_at = ?
                WHERE id = ?;
            """, (
                item["name"], item["slug"], item["description"], cat_id, item["price"],
                item["original_price"], item["discount_percent"], item["occasion"],
                item["style_type"], item["is_trending"], item["material"], item["length"],
                item["sleeves"], item["includes"], now_str, prod_id
            ))
        else:
            print(f"Inserting new product: {item['name']}")
            c.execute("""
                INSERT INTO products (
                    name, slug, description, category_id, supplier_id, price,
                    original_price, discount_percent, sku, is_active, is_trending,
                    occasion, style_type, material, length, sleeves, includes,
                    rating, total_reviews, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, 4.9, 150, ?, ?);
            """, (
                item["name"], item["slug"], item["description"], cat_id, supplier_id,
                item["price"], item["original_price"], item["discount_percent"], item["sku"],
                item["is_trending"], item["occasion"], item["style_type"], item["material"],
                item["length"], item["sleeves"], item["includes"], now_str, now_str
            ))
            prod_id = c.lastrowid

        active_ids.append(prod_id)

        # Update or Insert primary image
        c.execute("SELECT id FROM product_images WHERE product_id = ? AND is_primary = 1;", (prod_id,))
        img_row = c.fetchone()
        if img_row:
            c.execute("UPDATE product_images SET image_url = ? WHERE id = ?;", (item["image_url"], img_row[0]))
        else:
            c.execute("""
                INSERT INTO product_images (product_id, image_url, is_primary, display_order, created_at)
                VALUES (?, ?, 1, 0, ?);
            """, (prod_id, item["image_url"], now_str))

        # Update or Insert variants & inventory
        for size, color, color_code, sku_var, stock_qty in item["variants"]:
            c.execute("SELECT id FROM product_variants WHERE sku_variant = ?;", (sku_var,))
            var_row = c.fetchone()
            if var_row:
                var_id = var_row[0]
                c.execute("""
                    UPDATE product_variants SET size = ?, color = ?, color_code = ?, additional_price = 0.0
                    WHERE id = ?;
                """, (size, color, color_code, var_id))
            else:
                c.execute("""
                    INSERT INTO product_variants (product_id, size, color, color_code, sku_variant, additional_price)
                    VALUES (?, ?, ?, ?, ?, 0.0);
                """, (prod_id, size, color, color_code, sku_var))
                var_id = c.lastrowid

            # Ensure inventory row
            c.execute("SELECT id FROM inventory WHERE variant_id = ?;", (var_id,))
            inv_row = c.fetchone()
            if inv_row:
                c.execute("""
                    UPDATE inventory SET total_stock = ?, available_stock = ?, reserved_stock = 0, reorder_point = 5, last_restocked_at = ?
                    WHERE id = ?;
                """, (stock_qty, stock_qty, now_str, inv_row[0]))
            else:
                c.execute("""
                    INSERT INTO inventory (variant_id, total_stock, available_stock, reserved_stock, incoming_stock, damaged_returned_stock, reorder_point, last_restocked_at)
                    VALUES (?, ?, ?, 0, 0, 0, 5, ?);
                """, (var_id, stock_qty, stock_qty, now_str))

    # Ensure all other products are is_active = 0
    c.execute(f"UPDATE products SET is_active = 0 WHERE id NOT IN ({','.join(map(str, active_ids))});")
    conn.commit()

    # Verify active products count and details
    c.execute("SELECT id, sku, name, price, occasion, material, length, sleeves, includes, is_trending FROM products WHERE is_active = 1;")
    active_prods = c.fetchall()
    print("\n--- ACTIVE PRODUCTS IN DATABASE (Should be exactly 7) ---")
    for p in active_prods:
        c.execute("""
            SELECT GROUP_CONCAT(v.size || '(' || i.available_stock || ')')
            FROM product_variants v
            JOIN inventory i ON i.variant_id = v.id
            WHERE v.product_id = ?;
        """, (p[0],))
        stock_summary = c.fetchone()[0]
        print(f"ID {p[0]}: {p[2]} | Price: Rs.{p[3]} | Trending: {bool(p[9])} | Occasion: {p[4]} | Sizes & Stock: {stock_summary}")
        print(f"       Material: {p[5]}")
        print(f"       Length: {p[6]}")
        print(f"       Sleeves: {p[7]}")
        print(f"       Includes: {p[8]}")
        print("-" * 60)

    print(f"Total active products: {len(active_prods)}")
    conn.close()

if __name__ == "__main__":
    setup_7_dresses()
