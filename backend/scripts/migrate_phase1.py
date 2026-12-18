"""
Idempotent Phase 1 migration script.
Preserves all existing data; safely adds new columns, tables, and SQLite non-negative stock triggers.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import inspect, text
from app.database.connection import engine, Base
from app.models import models  # noqa: F401


def run_phase1_migration():
    # 1. Create any new tables (e.g. offers) without touching existing tables
    Base.metadata.create_all(bind=engine)

    inspector = inspect(engine)
    tables = set(inspector.get_table_names())

    with engine.begin() as conn:
        if "orders" in tables:
            order_cols = {col["name"] for col in inspector.get_columns("orders")}
            if "coupon_code" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN coupon_code VARCHAR(60)"))
            if "subtotal_amount" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN subtotal_amount FLOAT"))

        if "returns" in tables:
            ret_cols = {col["name"] for col in inspector.get_columns("returns")}
            if "refund_method" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN refund_method VARCHAR(30)"))
            if "refund_destination" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN refund_destination VARCHAR(120)"))
            if "refund_status" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN refund_status VARCHAR(30) DEFAULT 'pending'"))
            if "refund_amount" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN refund_amount FLOAT"))
            if "refund_reference" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN refund_reference VARCHAR(80)"))

        # Enforce non-negative stock at the SQLite DB level via idempotent triggers
        if "inventory" in tables and engine.dialect.name == "sqlite":
            conn.execute(text("UPDATE inventory SET available_stock = 0 WHERE available_stock < 0"))
            conn.execute(text("UPDATE inventory SET total_stock = 0 WHERE total_stock < 0"))
            conn.execute(text("""
                CREATE TRIGGER IF NOT EXISTS ck_inventory_nonneg_insert
                BEFORE INSERT ON inventory
                FOR EACH ROW
                WHEN NEW.available_stock < 0 OR NEW.total_stock < 0
                BEGIN
                    SELECT RAISE(ABORT, 'Stock cannot be negative');
                END;
            """))
            conn.execute(text("""
                CREATE TRIGGER IF NOT EXISTS ck_inventory_nonneg_update
                BEFORE UPDATE ON inventory
                FOR EACH ROW
                WHEN NEW.available_stock < 0 OR NEW.total_stock < 0
                BEGIN
                    SELECT RAISE(ABORT, 'Stock cannot be negative');
                END;
            """))


if __name__ == "__main__":
    run_phase1_migration()
    print("Phase 1 migration completed successfully.")
