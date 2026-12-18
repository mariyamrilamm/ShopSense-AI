import uuid
import pytest
from fastapi.testclient import TestClient

from app.main import app, startup_event
from app.config import settings
from app.database.connection import SessionLocal
from app.models.models import (
    Product, ProductVariant, Inventory, Order, OrderItem,
    Category, Customer, User, AdminNotification, ProductReview
)
from app.services.auth_service import create_customer_access_token, hash_customer_password, hash_password
from app.services.proactive_service import run_stockout_check, generate_feedback_report

client = TestClient(app)


@pytest.fixture(scope="module")
def admin_headers():
    startup_event()
    res = client.post("/auth/admin-verify", json={"password": settings.ADMIN_PASSWORD})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_stockout_calculation_and_no_duplicate_alerts(admin_headers):
    db = SessionLocal()
    try:
        uid = uuid.uuid4().hex[:6].upper()
        cat = db.query(Category).first()
        prod = Product(
            name=f"Stockout Test Dress {uid}",
            slug=f"stockout-test-{uid.lower()}",
            description="Test",
            category_id=cat.id,
            price=1200.0,
            original_price=1500.0,
            sku=f"STK-{uid}",
            is_active=True,
        )
        db.add(prod)
        db.flush()

        var = ProductVariant(
            product_id=prod.id,
            size="M",
            color="Blue",
            sku_variant=f"STK-{uid}-M",
            additional_price=0.0,
        )
        db.add(var)
        db.flush()

        db.add(Inventory(
            variant_id=var.id,
            total_stock=4,
            available_stock=4,
            reserved_stock=0,
            incoming_stock=0,
            reorder_point=2,
        ))

        admin_u = db.query(User).filter(User.role == "admin").first()
        # 21 units sold over last 21 days -> avg_daily_sales = 1.0, days_to_stockout = 4.0 (<= 7.0)
        ord_row = Order(
            order_number=f"STKORD-{uid}",
            user_id=admin_u.id,
            total_amount=1200.0,
            status="Delivered",
            payment_status="paid",
            payment_method="cod",
        )
        db.add(ord_row)
        db.flush()
        db.add(OrderItem(
            order_id=ord_row.id,
            product_id=prod.id,
            variant_id=var.id,
            quantity=21,
            unit_price=1200.0,
            total_price=25200.0,
        ))
        db.commit()

        # First check creates 1 alert for this variant
        run_stockout_check(db)
        alerts = db.query(AdminNotification).filter(
            AdminNotification.variant_id == var.id,
            AdminNotification.is_read == False,
        ).all()
        assert len(alerts) == 1
        assert alerts[0].avg_daily_sales == 1.0
        assert alerts[0].days_to_stockout == 4.0
        assert alerts[0].suggested_restock_qty == 17  # 21*1.0 - 4

        # Second check MUST NOT create a duplicate unread alert
        run_stockout_check(db)
        alerts_after = db.query(AdminNotification).filter(
            AdminNotification.variant_id == var.id,
            AdminNotification.is_read == False,
        ).all()
        assert len(alerts_after) == 1

        # Protected admin notification endpoints work with admin JWT
        assert client.get("/admin/notifications").status_code == 401
        res_mark = client.patch(f"/admin/notifications/{alerts[0].id}/read", headers=admin_headers)
        assert res_mark.status_code == 200
    finally:
        db.close()


def test_feedback_report_grouping_and_customer_review(admin_headers):
    db = SessionLocal()
    try:
        uid = uuid.uuid4().hex[:6].upper()
        cat = db.query(Category).first()
        prod = Product(
            name=f"Feedback Dress {uid}",
            slug=f"feedback-dress-{uid.lower()}",
            description="Test",
            category_id=cat.id,
            price=1500.0,
            original_price=1999.0,
            sku=f"FDB-{uid}",
            is_active=True,
        )
        db.add(prod)
        db.flush()
        var = ProductVariant(
            product_id=prod.id,
            size="L",
            color="Green",
            sku_variant=f"FDB-{uid}-L",
            additional_price=0.0,
        )
        db.add(var)
        db.flush()

        phone = f"8{uuid.uuid4().int % 10**9:09d}"
        u = User(
            email=f"rev_{phone}_{uid.lower()}@shopsense.local",
            hashed_password=hash_password("TestPass123"),
            full_name="Reviewer",
            role="customer",
            is_active=True,
        )
        db.add(u)
        db.flush()
        cust = Customer(
            user_id=u.id,
            name="Reviewer",
            phone=phone,
            password_hash=hash_customer_password("TestPass123"),
        )
        db.add(cust)
        db.flush()

        ord_row = Order(
            order_number=f"FDBORD-{uid}",
            user_id=u.id,
            customer_id=cust.id,
            total_amount=1500.0,
            status="Delivered",
            payment_status="paid",
            payment_method="cod",
        )
        db.add(ord_row)
        db.flush()
        db.add(OrderItem(
            order_id=ord_row.id,
            product_id=prod.id,
            variant_id=var.id,
            quantity=1,
            unit_price=1500.0,
            total_price=1500.0,
        ))
        db.commit()

        cust_headers = {"X-Customer-Token": create_customer_access_token(cust)}
        rev_res = client.post(
            f"/orders/{ord_row.id}/review",
            json={"rating": 2, "text": "Size L is too tight and delivery was late."},
            headers=cust_headers,
        )
        assert rev_res.status_code == 200

        # Admin endpoint protected
        assert client.get("/admin/feedback-report").status_code == 401
        rep_res = client.get("/admin/feedback-report", headers=admin_headers)
        assert rep_res.status_code == 200
        report = rep_res.json()

        assert report["includes_sample_data"] is True
        theme_names = {t["theme"] for t in report["themes"]}
        assert "size/fit" in theme_names
        assert "delivery" in theme_names
        assert len(report["top_complaints_by_product"]) > 0
        assert any(s["size"] == "L" for s in report["top_complaints_by_size"])
        assert len(report["prioritised_actions"]) > 0
    finally:
        db.close()
