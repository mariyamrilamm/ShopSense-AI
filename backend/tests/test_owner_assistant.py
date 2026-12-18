from datetime import datetime, timedelta
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.database.connection import SessionLocal
from app.models.models import Order, OrderItem, Product, ProductVariant, User
from app.services.auth_service import create_access_token
from app.services.daily_report_service import _today_ist_str

client = TestClient(app)


@pytest.fixture
def admin_headers():
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.role == "admin").first()
        token = create_access_token(data={"sub": admin.email, "role": "admin"})
        return {"Authorization": f"Bearer {token}"}
    finally:
        db.close()


def test_owner_assistant_requires_admin_role():
    res = client.post("/admin/buyer-advisor", json={"question": "hey"})
    assert res.status_code in (401, 403)

    db = SessionLocal()
    try:
        cust_user = db.query(User).filter(User.role == "customer").first()
        if cust_user:
            token = create_access_token(data={"sub": cust_user.email, "role": "customer"})
            res2 = client.post(
                "/admin/buyer-advisor",
                json={"question": "hey"},
                headers={"Authorization": f"Bearer {token}"},
            )
            assert res2.status_code in (401, 403)
    finally:
        db.close()


def test_owner_assistant_greetings_multilingual(admin_headers):
    for q in ["hey", "good morning", "नमस्ते", "ನಮಸ್ಕಾರ"]:
        res = client.post("/admin/buyer-advisor", json={"question": q}, headers=admin_headers)
        assert res.status_code == 200
        ans = res.json()["answer"]
        assert "Owner Assistant" in ans
        assert "Sales" in ans


def test_owner_assistant_sales_today_matches_daily_report(admin_headers):
    today_str = _today_ist_str()
    rep_res = client.get(f"/admin/reports/daily?date={today_str}", headers=admin_headers)
    assert rep_res.status_code == 200
    rep = rep_res.json()

    adv_res = client.post("/admin/buyer-advisor", json={"question": "sales today"}, headers=admin_headers)
    assert adv_res.status_code == 200
    adv = adv_res.json()

    if rep["orders_count"] == 0:
        assert "No sales on that date" in adv["answer"]
    else:
        assert str(rep["orders_count"]) in adv["answer"]
        assert f"₹{rep['revenue']['net_revenue']:,.2f}" in adv["answer"]
        assert adv["total_estimated_budget"] == rep["revenue"]["net_revenue"]


def test_owner_assistant_sales_on_specific_date_and_empty_date(admin_headers):
    # Empty future date
    empty_res = client.post("/admin/buyer-advisor", json={"question": "sales on 2099-03-01"}, headers=admin_headers)
    assert empty_res.status_code == 200
    assert "No sales on that date" in empty_res.json()["answer"]

    # Seed an order on 2026-12-17 IST (2026-12-17 06:30 UTC)
    db = SessionLocal()
    order_id = None
    try:
        user = db.query(User).first()
        prod = db.query(Product).first()
        var = db.query(ProductVariant).filter(ProductVariant.product_id == prod.id).first()
        o = Order(
            order_number=f"TST-OA-{int(datetime.utcnow().timestamp())}",
            invoice_number="SSAI-INV-OA-1",
            user_id=user.id,
            customer_name="OA Test",
            customer_phone="9876543210",
            subtotal_amount=1450.0,
            discount_amount=0.0,
            total_amount=1450.0,
            status="Delivered",
            payment_method="upi",
            payment_status="paid",
            created_at=datetime(2026, 12, 17, 6, 30, 0),
        )
        db.add(o)
        db.flush()
        order_id = o.id
        db.add(OrderItem(
            order_id=o.id,
            product_id=prod.id,
            variant_id=var.id,
            quantity=1,
            unit_price=1450.0,
            total_price=1450.0,
        ))
        db.commit()

        rep_res = client.get("/admin/reports/daily?date=2026-12-17", headers=admin_headers)
        assert rep_res.status_code == 200
        rep = rep_res.json()

        res = client.post("/admin/buyer-advisor", json={"question": "sales on 2026-12-17"}, headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert "2026-12-17" in data["answer"]
        assert f"₹{rep['revenue']['net_revenue']:,.2f}" in data["answer"]
        assert str(rep["orders_count"]) in data["answer"]
    finally:
        if order_id is not None:
            db.query(OrderItem).filter(OrderItem.order_id == order_id).delete(synchronize_session=False)
            db.query(Order).filter(Order.id == order_id).delete(synchronize_session=False)
            db.commit()
        db.close()


def test_owner_assistant_unknown_question_fallback(admin_headers):
    res = client.post(
        "/admin/buyer-advisor",
        json={"question": "what is the weather on mars"},
        headers=admin_headers,
    )
    assert res.status_code == 200
    ans = res.json()["answer"]
    assert "understand" in ans.lower()
    assert "Sales today" in ans
