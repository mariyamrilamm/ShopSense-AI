"""
Idempotent Phase 2 migration script.
Creates admin_notifications and product_reviews tables if missing without deleting any existing data.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import inspect, text
from app.database.connection import engine, Base
from app.models import models  # noqa: F401


def run_phase2_migration():
    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    with engine.begin() as conn:
        if "product_reviews" in tables:
            cols = {c["name"] for c in inspector.get_columns("product_reviews")}
            if "is_sample" not in cols:
                conn.execute(text("ALTER TABLE product_reviews ADD COLUMN is_sample BOOLEAN DEFAULT 0"))
            if "customer_id" not in cols:
                conn.execute(text("ALTER TABLE product_reviews ADD COLUMN customer_id INTEGER"))
        if "offers" in tables:
            offer_cols = {c["name"] for c in inspector.get_columns("offers")}
            if "product_id" not in offer_cols:
                conn.execute(text("ALTER TABLE offers ADD COLUMN product_id INTEGER"))
            if "category_id" not in offer_cols:
                conn.execute(text("ALTER TABLE offers ADD COLUMN category_id INTEGER"))
            if "festival_tag" not in offer_cols:
                conn.execute(text("ALTER TABLE offers ADD COLUMN festival_tag VARCHAR(100)"))


if __name__ == "__main__":
    run_phase2_migration()
    print("Phase 2 migration completed successfully.")
