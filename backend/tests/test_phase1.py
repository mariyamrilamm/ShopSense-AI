import uuid
from datetime import datetime, timedelta
import pytest
from fastapi.testclient import TestClient

from app.main import app, startup_event
from app.config import settings
from app.database.connection import SessionLocal
from app.models.models import Product, ProductVariant, Inventory, Order, Offer, Customer, Category, User
from app.services.auth_service import create_customer_access_token, hash_customer_password, hash_password
from app.services.commerce_service import atomic_reserve_stock

client = TestClient(app)


@pytest.fixture(scope="module")
def admin_headers():
    startup_event()
    res = client.post("/auth/admin-verify", json={"password": settings.ADMIN_PASSWORD})
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _make_test_product_and_customer(db):
    uid = uuid.uuid4().hex[:6].upper()
    cat = db.query(Category).first()
    if not cat:
        cat = Category(name=f"Cat-{uid}", slug=f"cat-{uid.lower()}")
        db.add(cat)
        db.flush()

    prod = Product(
        name=f"Phase1 Test Dress {uid}",
        slug=f"phase1-test-dress-{uid.lower()}",
        description="Test dress",
        category_id=cat.id,
        price=1000.0,
        original_price=1500.0,
        discount_percent=33.3,
        sku=f"TST-{uid}",
        is_active=True,
    )
    db.add(prod)
    db.flush()

    var_s = ProductVariant(product_id=prod.id, size="S", color="Red", sku_variant=f"TST-{uid}-S", additional_price=0.0)
    var_m = ProductVariant(product_id=prod.id, size="M", color="Red", sku_variant=f"TST-{uid}-M", additional_price=0.0)
    var_l = ProductVariant(product_id=prod.id, size="L", color="Red", sku_variant=f"TST-{uid}-L", additional_price=0.0)
    db.add_all([var_s, var_m, var_l])
    db.flush()

    db.add_all([
        Inventory(variant_id=var_s.id, total_stock=2, available_stock=2, reserved_stock=0, incoming_stock=0, reorder_point=1),
        Inventory(variant_id=var_m.id, total_stock=3, available_stock=3, reserved_stock=0, incoming_stock=0, reorder_point=1),
        Inventory(variant_id=var_l.id, total_stock=0, available_stock=0, reserved_stock=0, incoming_stock=0, reorder_point=1),
    ])

    phone = f"9{uuid.uuid4().int % 10**9:09d}"
    u = User(
        email=f"cust_{phone}_{uid.lower()}@shopsense.local",
        hashed_password=hash_password("TestPass123"),
        full_name="Phase1 Tester",
        role="customer",
        is_active=True,
    )
    db.add(u)
    db.flush()
    cust = Customer(
        user_id=u.id,
        name="Phase1 Tester",
        phone=phone,
        password_hash=hash_customer_password("TestPass123"),
    )
    db.add(cust)
    db.commit()
    db.refresh(prod)
    db.refresh(var_s)
    db.refresh(var_m)
    db.refresh(var_l)
    db.refresh(cust)
    return prod, var_s, var_m, var_l, cust


def test_atomic_stock_never_negative_and_cancel_restores(admin_headers):
    db = SessionLocal()
    try:
        prod, var_s, _var_m, _var_l, cust = _make_test_product_and_customer(db)
        cust_headers = {"X-Customer-Token": create_customer_access_token(cust)}

        # 1. Oversell fails cleanly and leaves stock intact
        res_fail = client.post(
            "/orders/place",
            json={
                "product_id": prod.id,
                "variant_sku": var_s.sku_variant,
                "quantity": 5,
                "customer_name": cust.name,
                "customer_phone": cust.phone,
                "address": "12 MG Road",
                "pincode": "560001",
                "payment_method": "cod",
            },
            headers=cust_headers,
        )
        assert res_fail.status_code == 400
        db.expire_all()
        inv_s = db.query(Inventory).filter(Inventory.variant_id == var_s.id).first()
        assert inv_s.available_stock == 2

        # 2. Direct atomic reserve cannot go below 0
        assert atomic_reserve_stock(db, var_s.id, 3) is False
        db.rollback()

        # 3. Valid order decrements stock, cancel restores stock
        res_ok = client.post(
            "/orders/place",
            json={
                "product_id": prod.id,
                "variant_sku": var_s.sku_variant,
                "quantity": 2,
                "customer_name": cust.name,
                "customer_phone": cust.phone,
                "address": "12 MG Road",
                "pincode": "560001",
                "payment_method": "cod",
            },
            headers=cust_headers,
        )
        assert res_ok.status_code == 200
        order_num = res_ok.json()["order_number"]
        db.expire_all()
        inv_s = db.query(Inventory).filter(Inventory.variant_id == var_s.id).first()
        assert inv_s.available_stock == 0

        res_cancel = client.post(
            "/orders/cancel",
            json={"order_number": order_num, "reason": "Changed mind"},
            headers=cust_headers,
        )
        assert res_cancel.status_code == 200
        db.expire_all()
        inv_s = db.query(Inventory).filter(Inventory.variant_id == var_s.id).first()
        assert inv_s.available_stock == 2
    finally:
        db.close()


def test_coupons_validation_invoice_and_usage_increment(admin_headers):
    db = SessionLocal()
    try:
        prod, var_s, _var_m, _var_l, cust = _make_test_product_and_customer(db)
        cust_headers = {"X-Customer-Token": create_customer_access_token(cust)}
        code = f"SAVE{uuid.uuid4().hex[:5].upper()}"

        # Admin route protected by role
        unauth = client.post("/admin/offers", json={"code": code, "title": "Test", "discount_type": "flat", "discount_value": 100})
        assert unauth.status_code == 401

        created = client.post(
            "/admin/offers",
            json={
                "code": code,
                "title": "Flat 200 Off",
                "discount_type": "flat",
                "discount_value": 200,
                "min_order_amount": 2000,
                "valid_from": (datetime.utcnow() - timedelta(days=1)).strftime("%Y-%m-%d"),
                "valid_until": (datetime.utcnow() + timedelta(days=10)).strftime("%Y-%m-%d"),
                "usage_limit": 5,
            },
            headers=admin_headers,
        )
        assert created.status_code == 200

        # Expired coupon rejected on server
        expired_res = client.post("/offers/validate", json={"code": "EXPIRED20", "subtotal": 2000})
        assert expired_res.status_code == 400

        # Valid coupon computed on server
        val_res = client.post("/offers/validate", json={"code": code, "subtotal": 2000})
        assert val_res.status_code == 200
        assert val_res.json()["discount_amount"] == 200.0

        # Place order with coupon -> used_count incremented and invoice reflects discount
        ord_res = client.post(
            "/orders/place",
            json={
                "product_id": prod.id,
                "variant_sku": var_s.sku_variant,
                "quantity": 2,
                "customer_name": cust.name,
                "customer_phone": cust.phone,
                "address": "12 MG Road",
                "pincode": "560001",
                "payment_method": "upi",
                "coupon_code": code,
            },
            headers=cust_headers,
        )
        assert ord_res.status_code == 200
        ord_data = ord_res.json()
        assert ord_data["discount_amount"] == 200.0
        assert ord_data["coupon_code"] == code
        assert ord_data["total_amount"] == 1800.0 + ord_data["delivery_charge"]

        db.expire_all()
        offer_row = db.query(Offer).filter(Offer.code == code).first()
        assert offer_row.used_count == 1

        inv_res = client.get(f"/orders/{ord_data['order_id']}/invoice", headers=cust_headers)
        assert inv_res.status_code == 200
        assert inv_res.json()["coupon_code"] == code
        assert inv_res.json()["discount_amount"] == 200.0
    finally:
        db.query(Offer).filter(Offer.code == code).delete(synchronize_session=False)
        db.commit()
        db.close()


def test_cod_and_online_returns_and_exchange_stock(admin_headers):
    db = SessionLocal()
    try:
        prod, var_s, var_m, var_l, cust = _make_test_product_and_customer(db)
        cust_headers = {"X-Customer-Token": create_customer_access_token(cust)}

        # 1. COD order -> Deliver -> Return with full bank number -> stored masked ****6789 -> Mock Refund
        cod_res = client.post(
            "/orders/place",
            json={
                "product_id": prod.id,
                "variant_sku": var_s.sku_variant,
                "quantity": 1,
                "customer_name": cust.name,
                "customer_phone": cust.phone,
                "address": "12 MG Road",
                "pincode": "560001",
                "payment_method": "cod",
            },
            headers=cust_headers,
        )
        assert cod_res.status_code == 200
        cod_id = cod_res.json()["order_id"]
        cod_num = cod_res.json()["order_number"]

        for st, extra in [("Confirmed", {}), ("Packed", {}), ("Shipped", {"courier_name": "DTDC", "tracking_id": "TRK-1"}), ("Delivered", {})]:
            r = client.patch(f"/orders/admin/{cod_id}/status", json={"status": st, **extra}, headers=admin_headers)
            assert r.status_code == 200

        ret_res = client.post(
            "/orders/return",
            json={"order_number": cod_num, "reason": "Size does not fit", "refund_destination": "1234567890126789"},
            headers=cust_headers,
        )
        assert ret_res.status_code == 200
        ret_id = ret_res.json()["return_id"]

        list_rets = client.get("/orders/admin/returns", headers=admin_headers).json()["requests"]
        ret_row = next(r for r in list_rets if r["id"] == ret_id)
        assert ret_row["refund_method"] == "upi_bank"
        assert ret_row["refund_destination"] == "Bank ****6789"  # never stores full account number

        assert client.patch(f"/orders/admin/returns/{ret_id}/status", json={"status": "Approved"}, headers=admin_headers).status_code == 200
        assert client.patch(f"/orders/admin/returns/{ret_id}/status", json={"status": "Picked up"}, headers=admin_headers).status_code == 200
        assert client.patch(f"/orders/admin/returns/{ret_id}/status", json={"status": "Refunded"}, headers=admin_headers).status_code == 200

        db.expire_all()
        inv_s = db.query(Inventory).filter(Inventory.variant_id == var_s.id).first()
        assert inv_s.available_stock == 2  # restored on Picked up

        # 2. Online (UPI) order -> Deliver -> Exchange to L (0 stock, fails) vs M (in stock, reserves M)
        upi_res = client.post(
            "/orders/place",
            json={
                "product_id": prod.id,
                "variant_sku": var_s.sku_variant,
                "quantity": 1,
                "customer_name": cust.name,
                "customer_phone": cust.phone,
                "address": "12 MG Road",
                "pincode": "560001",
                "payment_method": "upi",
            },
            headers=cust_headers,
        )
        assert upi_res.status_code == 200
        upi_id = upi_res.json()["order_id"]
        upi_num = upi_res.json()["order_number"]
        for st, extra in [("Confirmed", {}), ("Packed", {}), ("Shipped", {"courier_name": "DTDC", "tracking_id": "TRK-2"}), ("Delivered", {})]:
            assert client.patch(f"/orders/admin/{upi_id}/status", json={"status": st, **extra}, headers=admin_headers).status_code == 200

        # Out-of-stock exchange rejected cleanly
        rep_oos = client.post(
            "/orders/replace",
            json={
                "order_number": upi_num,
                "reason": "Size does not fit",
                "replacement_product_id": prod.id,
                "replacement_variant_sku": var_l.sku_variant,
            },
            headers=cust_headers,
        )
        assert rep_oos.status_code == 400

        # In-stock exchange succeeds and reserves M on Admin Approval
        rep_ok = client.post(
            "/orders/replace",
            json={
                "order_number": upi_num,
                "reason": "Size does not fit",
                "replacement_product_id": prod.id,
                "replacement_variant_sku": var_m.sku_variant,
            },
            headers=cust_headers,
        )
        assert rep_ok.status_code == 200
        rep_id = rep_ok.json()["return_id"]
        assert client.patch(f"/orders/admin/returns/{rep_id}/status", json={"status": "Approved"}, headers=admin_headers).status_code == 200

        db.expire_all()
        inv_m = db.query(Inventory).filter(Inventory.variant_id == var_m.id).first()
        assert inv_m.available_stock == 2
    finally:
        db.close()
