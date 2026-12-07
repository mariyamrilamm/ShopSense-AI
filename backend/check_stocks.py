import sqlite3

conn = sqlite3.connect('backend/shopsense.db')
c = conn.cursor()
c.execute("""
SELECT p.id, p.name, v.id, v.size, i.available_stock, i.total_stock
FROM products p
JOIN product_variants v ON p.id = v.product_id
LEFT JOIN inventory i ON v.id = i.variant_id
WHERE p.name LIKE '%Wedding Gown%' OR p.name LIKE '%Abaya%'
ORDER BY p.id, v.id
""")
for r in c.fetchall():
    print(r)
