import uuid
from fastapi.testclient import TestClient

from app.main import app
from app.database.connection import SessionLocal
from app.models.models import Category, Inventory, Offer, Product, ProductVariant

client = TestClient(app)


def test_cheaper_alternatives_only_in_stock_and_lower_price():
    db = SessionLocal()
    uid = uuid.uuid4().hex[:5].upper()
    created_prods = []
    try:
        cat = db.query(Category).first()
        expensive = Product(
            name=f"Platinum Bridal Gown {uid}",
            slug=f"exp-gown-{uid.lower()}",
            description="platinumbridal gown",
            category_id=cat.id,
            price=8000.0,
            original_price=9000.0,
            sku=f"EXP-{uid}",
            occasion="party",
            rating=5.0,
            is_active=True,
        )
        cheaper_in_stock = Product(
            name=f"Affordable Dress {uid}",
            slug=f"aff-dress-{uid.lower()}",
            description="Affordable party dress",
            category_id=cat.id,
            price=1200.0,
            original_price=1500.0,
            sku=f"AFF-{uid}",
            occasion="party",
            is_active=True,
        )
        cheaper_oos = Product(
            name=f"OOS Cheap Dress {uid}",
            slug=f"oos-dress-{uid.lower()}",
            description="Out of stock",
            category_id=cat.id,
            price=900.0,
            original_price=1200.0,
            sku=f"OOS-{uid}",
            occasion="party",
            is_active=True,
        )
        db.add_all([expensive, cheaper_in_stock, cheaper_oos])
        db.flush()
        created_prods = [expensive.id, cheaper_in_stock.id, cheaper_oos.id]

        v_exp = ProductVariant(product_id=expensive.id, size="M", color="Red", sku_variant=f"EXP-{uid}-M")
        v_aff = ProductVariant(product_id=cheaper_in_stock.id, size="M", color="Blue", sku_variant=f"AFF-{uid}-M")
        v_oos = ProductVariant(product_id=cheaper_oos.id, size="M", color="Pink", sku_variant=f"OOS-{uid}-M")
        db.add_all([v_exp, v_aff, v_oos])
        db.flush()

        db.add_all([
            Inventory(variant_id=v_exp.id, available_stock=5, reorder_point=2),
            Inventory(variant_id=v_aff.id, available_stock=6, reorder_point=2),
            Inventory(variant_id=v_oos.id, available_stock=0, reorder_point=2),
        ])
        db.commit()

        sid = f"sales-cheap-{uid}"
        # Customer asks for the expensive dress, then says "too costly"
        r1 = client.post("/chat/message", json={"message": "Show me platinumbridal", "session_id": sid})
        assert r1.status_code == 200

        r2 = client.post("/chat/message", json={"message": "too costly", "session_id": sid})
        assert r2.status_code == 200
        d2 = r2.json()
        assert d2["path"] in ("rules", "ai")
        returned_names = [p["name"] for p in d2["suggested_products"]]
        assert cheaper_oos.name not in returned_names
        assert len(d2["suggested_products"]) > 0
        for p in d2["suggested_products"]:
            assert p["price"] < 8000.0
            db_prod = db.query(Product).filter(Product.id == p["id"]).first()
            db_stock = sum(v.inventory.available_stock for v in db_prod.variants if v.inventory and v.inventory.available_stock > 0)
            assert db_stock > 0
    finally:
        if created_prods:
            v_ids = [v.id for v in db.query(ProductVariant).filter(ProductVariant.product_id.in_(created_prods)).all()]
            if v_ids:
                db.query(Inventory).filter(Inventory.variant_id.in_(v_ids)).delete(synchronize_session=False)
                db.query(ProductVariant).filter(ProductVariant.id.in_(v_ids)).delete(synchronize_session=False)
            db.query(Product).filter(Product.id.in_(created_prods)).delete(synchronize_session=False)
            db.commit()
        db.close()


def test_offers_mentioned_only_when_active_offer_applies():
    db = SessionLocal()
    active_ids = [o.id for o in db.query(Offer).filter(Offer.is_active == True).all()]
    try:
        sid = f"sales-offer-{uuid.uuid4().hex[:5]}"
        # 1. With active offers, an item >= min_order mentions an offer code
        r1 = client.post("/chat/message", json={"message": "too costly, show under 2500", "session_id": sid})
        assert r1.status_code == 200
        content1 = r1.json()["content"]
        assert ("XMAS15" in content1) or ("WELCOME10" in content1) or ("FESTIVE200" in content1)

        # 2. Deactivate all offers -> no offer code is mentioned
        db.query(Offer).filter(Offer.id.in_(active_ids)).update({"is_active": False}, synchronize_session=False)
        db.commit()

        sid2 = f"sales-nooffer-{uuid.uuid4().hex[:5]}"
        r2 = client.post("/chat/message", json={"message": "too costly, show under 2500", "session_id": sid2})
        assert r2.status_code == 200
        content2 = r2.json()["content"]
        assert "XMAS15" not in content2
        assert "WELCOME10" not in content2
        assert "FESTIVE200" not in content2
    finally:
        if active_ids:
            db.query(Offer).filter(Offer.id.in_(active_ids)).update({"is_active": True}, synchronize_session=False)
            db.commit()
        db.close()


def test_scarcity_only_when_real_stock_is_low():
    from app.services.sales_agent_service import _low_stock_note

    db = SessionLocal()
    uid = uuid.uuid4().hex[:5].upper()
    prod_ids = []
    try:
        cat = db.query(Category).first()
        p_low = Product(name=f"LowStock Dress {uid}", slug=f"low-{uid.lower()}", description="Low stock test", price=1500.0, original_price=1999.0, sku=f"LOW-{uid}", category_id=cat.id, is_active=True)
        p_high = Product(name=f"HighStock Dress {uid}", slug=f"high-{uid.lower()}", description="High stock test", price=1500.0, original_price=1999.0, sku=f"HI-{uid}", category_id=cat.id, is_active=True)
        db.add_all([p_low, p_high])
        db.flush()
        prod_ids = [p_low.id, p_high.id]

        v_low = ProductVariant(product_id=p_low.id, size="M", color="Red", sku_variant=f"LOW-{uid}-M")
        v_high = ProductVariant(product_id=p_high.id, size="M", color="Red", sku_variant=f"HI-{uid}-M")
        db.add_all([v_low, v_high])
        db.flush()

        db.add_all([
            Inventory(variant_id=v_low.id, available_stock=2, reorder_point=3),
            Inventory(variant_id=v_high.id, available_stock=15, reorder_point=3),
        ])
        db.commit()
        db.refresh(p_low)
        db.refresh(p_high)

        assert _low_stock_note(p_low, "M") == "Only 2 left in size M"
        assert _low_stock_note(p_high, "M") is None
    finally:
        if prod_ids:
            v_ids = [v.id for v in db.query(ProductVariant).filter(ProductVariant.product_id.in_(prod_ids)).all()]
            if v_ids:
                db.query(Inventory).filter(Inventory.variant_id.in_(v_ids)).delete(synchronize_session=False)
                db.query(ProductVariant).filter(ProductVariant.id.in_(v_ids)).delete(synchronize_session=False)
            db.query(Product).filter(Product.id.in_(prod_ids)).delete(synchronize_session=False)
            db.commit()
        db.close()


def test_stop_pushing_after_no_and_consultative_flow():
    sid = f"sales-stop-{uuid.uuid4().hex[:5]}"

    # Consultative flow asks occasion -> size -> budget one at a time
    r1 = client.post("/chat/message", json={"message": "I want to buy a dress", "session_id": sid})
    assert r1.status_code == 200
    assert "occasion" in r1.json()["content"].lower()
    assert r1.json()["suggested_products"] == []

    # Customer says "no" / "not interested" -> polite reply, no products pushed
    r2 = client.post("/chat/message", json={"message": "no", "session_id": sid})
    assert r2.status_code == 200
    assert r2.json()["suggested_products"] == []

    # Follow-up neutral message does NOT resume pushing products
    r3 = client.post("/chat/message", json={"message": "okay", "session_id": sid})
    assert r3.status_code == 200
    assert r3.json()["suggested_products"] == []

    # Multilingual stop pushing (Hindi & Kannada)
    for msg in ["नहीं", "ಬೇಡ"]:
        r = client.post("/chat/message", json={"message": msg, "session_id": f"stop-{uuid.uuid4().hex[:4]}"})
        assert r.status_code == 200
        assert r.json()["suggested_products"] == []


def test_prices_and_stock_in_replies_match_db():
    db = SessionLocal()
    try:
        sid = f"sales-dbmatch-{uuid.uuid4().hex[:5]}"
        r = client.post("/chat/message", json={"message": "too costly, show under 3000", "session_id": sid})
        assert r.status_code == 200
        data = r.json()
        for p in data["suggested_products"]:
            db_prod = db.query(Product).filter(Product.id == p["id"]).first()
            assert db_prod is not None
            assert float(p["price"]) == float(db_prod.price)
            db_stock = sum(v.inventory.available_stock for v in db_prod.variants if v.inventory and v.inventory.available_stock > 0)
            assert db_stock > 0
            if "total_stock" in p:
                assert int(p["total_stock"]) == int(db_stock)
    finally:
        db.close()
