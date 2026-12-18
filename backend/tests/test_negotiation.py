import re
import uuid
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.database.connection import SessionLocal
from app.models.models import Category, Conversation, Customer, Inventory, NegotiationLog, Offer, Product, ProductVariant, User
from app.services.auth_service import create_access_token, create_customer_access_token, hash_customer_password, hash_password
from app.services.settings_service import set_negotiation_settings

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


def test_negotiation_respects_owner_limit_and_floor_price(admin_headers):
    # Admin settings reject > 10%
    bad_set = client.put("/admin/settings", json={"negotiation_max_discount_pct": 15}, headers=admin_headers)
    assert bad_set.status_code == 400

    ok_set = client.put(
        "/admin/settings",
        json={"negotiation_enabled": True, "negotiation_max_discount_pct": 5, "negotiation_min_order_amount": 1500},
        headers=admin_headers,
    )
    assert ok_set.status_code == 200

    db = SessionLocal()
    uid = uuid.uuid4().hex[:5].upper()
    prod_id = None
    try:
        cat = db.query(Category).first()
        # Product price = 2000, floor_price = 1950 (headroom = 50 < 5% of 2000 = 100)
        prod = Product(
            name=f"Luxe Party Dress {uid}",
            slug=f"luxe-party-{uid.lower()}",
            description="luxepartyunique",
            category_id=cat.id,
            price=2000.0,
            original_price=2400.0,
            floor_price=1950.0,
            sku=f"BRG-{uid}",
            occasion="party",
            rating=5.0,
            is_active=True,
        )
        db.add(prod)
        db.flush()
        prod_id = prod.id
        var = ProductVariant(product_id=prod.id, size="M", color="Red", sku_variant=f"BRG-{uid}-M")
        db.add(var)
        db.flush()
        db.add(Inventory(variant_id=var.id, available_stock=5, total_stock=5, reorder_point=2))
        db.commit()

        sid = f"neg-floor-{uid}"
        db.add(Conversation(
            session_id=sid,
            context_data={"last_product_id": prod.id, "last_product_sku": prod.sku, "recent_product_ids": [prod.id]},
        ))
        db.commit()

        # Step 1 (offers), Step 2 (cheaper if any), Step 3 (bargain coupon)
        code_found = None
        last_reply = ""
        for _ in range(4):
            rb = client.post("/chat/message", json={"message": "last price? reduce it please", "session_id": sid})
            assert rb.status_code == 200
            last_reply = rb.json()["content"]
            m = re.search(r"(BARGAIN[A-Z0-9]+)", last_reply)
            if m:
                code_found = m.group(1)
                break

        assert code_found is not None
        offer = db.query(Offer).filter(Offer.code == code_found).first()
        assert offer is not None
        assert offer.usage_limit == 1
        assert offer.discount_value <= 50.0  # Never below floor_price (2000 - 1950 = 50)
        assert (2000.0 - offer.discount_value) >= 1950.0
        assert "1,950" in last_reply or "1950" in last_reply

        # Step 4: pushing again holds price
        r_hold = client.post("/chat/message", json={"message": "give more discount", "session_id": sid})
        assert r_hold.status_code == 200
        assert "best i can do" in r_hold.json()["content"].lower()

        # Logged in admin negotiations
        neg_res = client.get("/admin/negotiations", headers=admin_headers)
        assert neg_res.status_code == 200
        assert any(n["coupon_code"] == code_found for n in neg_res.json()["negotiations"])
    finally:
        db.close()


def test_bargain_coupon_is_single_use_and_checkout_rejects_reuse(admin_headers):
    db = SessionLocal()
    uid = uuid.uuid4().hex[:5].upper()
    try:
        set_negotiation_settings(db, negotiation_enabled=True, negotiation_max_discount_pct=5.0, negotiation_min_order_amount=1500.0)
        cat = db.query(Category).first()
        prod = Product(
            name=f"SingleUse Dress {uid}",
            slug=f"su-dress-{uid.lower()}",
            description="singleusedress",
            category_id=cat.id,
            price=2000.0,
            original_price=2200.0,
            sku=f"SU-{uid}",
            occasion="party",
            rating=5.0,
            is_active=True,
        )
        db.add(prod)
        db.flush()
        var = ProductVariant(product_id=prod.id, size="M", color="Blue", sku_variant=f"SU-{uid}-M")
        db.add(var)
        db.flush()
        db.add(Inventory(variant_id=var.id, available_stock=10, total_stock=10, reorder_point=2))

        phone = f"7{uuid.uuid4().int % 10**9:09d}"
        u = User(email=f"neg_{phone}@shopsense.local", hashed_password=hash_password("TestPass123"), full_name="Neg User", role="customer", is_active=True)
        db.add(u)
        db.flush()
        cust = Customer(user_id=u.id, name="Neg User", phone=phone, password_hash=hash_customer_password("TestPass123"))
        db.add(cust)
        db.commit()
        cust_headers = {"X-Customer-Token": create_customer_access_token(cust)}

        sid = f"neg-single-{uid}"
        db.add(Conversation(
            session_id=sid,
            customer_id=cust.id,
            context_data={"last_product_id": prod.id, "last_product_sku": prod.sku, "recent_product_ids": [prod.id]},
        ))
        db.commit()
        code_found = None
        for _ in range(4):
            rb = client.post("/chat/message", json={"message": "last price? give discount", "session_id": sid})
            m = re.search(r"(BARGAIN[A-Z0-9]+)", rb.json()["content"])
            if m:
                code_found = m.group(1)
                break
        assert code_found is not None

        # First order succeeds with coupon
        o1 = client.post(
            "/orders/place",
            json={
                "product_id": prod.id,
                "variant_sku": var.sku_variant,
                "quantity": 1,
                "customer_name": cust.name,
                "customer_phone": cust.phone,
                "address": "12 MG Road",
                "pincode": "560001",
                "payment_method": "cod",
                "coupon_code": code_found,
            },
            headers=cust_headers,
        )
        assert o1.status_code == 200
        assert o1.json()["discount_amount"] == 100.0  # 5% of 2000

        # Second order with same coupon is rejected
        o2 = client.post(
            "/orders/place",
            json={
                "product_id": prod.id,
                "variant_sku": var.sku_variant,
                "quantity": 1,
                "customer_name": cust.name,
                "customer_phone": cust.phone,
                "address": "12 MG Road",
                "pincode": "560001",
                "payment_method": "cod",
                "coupon_code": code_found,
            },
            headers=cust_headers,
        )
        assert o2.status_code == 400
    finally:
        db.close()


def test_negotiation_off_gives_no_discount_and_no_thanks_stops(admin_headers):
    db = SessionLocal()
    try:
        client.put("/admin/settings", json={"negotiation_enabled": False}, headers=admin_headers)
        sid = f"neg-off-{uuid.uuid4().hex[:5]}"
        r_off = client.post("/chat/message", json={"message": "last price? reduce it", "session_id": sid})
        assert r_off.status_code == 200
        assert "BARGAIN" not in r_off.json()["content"]
        assert "fixed" in r_off.json()["content"].lower()

        # Re-enable negotiation and verify "no thanks" stops pushing/negotiating
        client.put("/admin/settings", json={"negotiation_enabled": True}, headers=admin_headers)
        sid2 = f"neg-nothx-{uuid.uuid4().hex[:5]}"
        r_stop = client.post("/chat/message", json={"message": "no thanks", "session_id": sid2})
        assert r_stop.status_code == 200
        assert r_stop.json()["suggested_products"] == []
        assert "BARGAIN" not in r_stop.json()["content"]
    finally:
        set_negotiation_settings(db, negotiation_enabled=True, negotiation_max_discount_pct=5.0, negotiation_min_order_amount=1500.0)
        db.close()
