"""Idempotent migration to clean up offers in existing SQLite DB without deleting orders or data."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database.connection import SessionLocal
from app.models.models import Offer


def cleanup_offers():
    db = SessionLocal()
    try:
        keep_active = {"XMAS15", "WELCOME10", "FESTIVE200"}
        offers = db.query(Offer).all()
        updated = 0
        has_festive200 = any(o.code == "FESTIVE200" for o in offers)
        for o in offers:
            if o.code == "FESTIVE250" and not has_festive200:
                o.code = "FESTIVE200"
                o.title = "₹200 Flat Festive Discount"
                o.description = "Flat ₹200 off on orders ₹2,000 and above."
                o.discount_type = "flat"
                o.discount_value = 200.0
                o.min_order_amount = 2000.0
                o.max_discount = None
                updated += 1
            elif o.code == "FESTIVE200":
                if o.discount_value != 200.0 or o.min_order_amount != 2000.0 or o.title != "₹200 Flat Festive Discount":
                    o.title = "₹200 Flat Festive Discount"
                    o.description = "Flat ₹200 off on orders ₹2,000 and above."
                    o.discount_type = "flat"
                    o.discount_value = 200.0
                    o.min_order_amount = 2000.0
                    o.max_discount = None
                    updated += 1
            elif o.code in ("XMAS15", "WELCOME10"):
                if o.max_discount is None or o.max_discount <= 0:
                    o.max_discount = 750.0 if o.code == "XMAS15" else 500.0
                    updated += 1
            elif o.code == "EXPIRED20":
                # Keep EXPIRED20 as expired test offer
                continue
            elif o.discount_type == "flat" and o.code not in keep_active and o.is_active:
                # Deactivate extra sample flat offers safely without deleting any data
                o.is_active = False
                updated += 1

        db.commit()
        print(f"Offers cleanup migration complete. Rows updated: {updated}")
    finally:
        db.close()


if __name__ == "__main__":
    cleanup_offers()
