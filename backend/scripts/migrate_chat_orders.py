import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "shopsense.db")

def migrate_chat_orders():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()

    # 1. Extend orders table with new chat-ordering fields
    c.execute("PRAGMA table_info(orders)")
    order_cols = [r[1] for r in c.fetchall()]
    print("Existing order columns:", order_cols)

    new_order_cols = {
        "customer_name": "VARCHAR(200)",
        "customer_phone": "VARCHAR(20)",
        "payment_method": "VARCHAR(50) DEFAULT 'cod'",
        "payment_screenshot": "VARCHAR(500)",
        "chat_session_id": "VARCHAR(100)",
    }
    for col, definition in new_order_cols.items():
        if col not in order_cols:
            print(f"Adding orders.{col}...")
            c.execute(f"ALTER TABLE orders ADD COLUMN {col} {definition}")

    # Reload columns
    c.execute("PRAGMA table_info(orders)")
    order_cols = [r[1] for r in c.fetchall()]
    print("Updated order columns:", order_cols)

    # 2. Update orders to allow NULL user_id (chat orders don't require a user)
    # SQLite doesn't support ALTER COLUMN, so we can just leave user_id as-is
    # We'll insert chat orders with user_id = NULL (requires allowing NULL)

    conn.commit()
    conn.close()
    print("Migration complete!")

if __name__ == "__main__":
    migrate_chat_orders()
