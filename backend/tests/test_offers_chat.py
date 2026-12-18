import uuid
from datetime import datetime, timedelta
from fastapi.testclient import TestClient

from app.main import app, startup_event
from app.database.connection import SessionLocal
from app.models.models import Offer

client = TestClient(app)


def test_active_offers_filtering_and_festival_priority():
    startup_event()
    db = SessionLocal()
    uid = uuid.uuid4().hex[:5].upper()
    future_code = f"FUTURE{uid}"
    limit_code = f"LIMIT{uid}"
    try:
        now = datetime.utcnow()
        db.add_all([
            Offer(
                code=future_code,
                title="Not Yet Started",
                discount_type="percent",
                discount_value=10.0,
                valid_from=now + timedelta(days=5),
                valid_until=now + timedelta(days=20),
                is_active=True,
            ),
            Offer(
                code=limit_code,
                title="Over Limit",
                discount_type="flat",
                discount_value=100.0,
                usage_limit=2,
                used_count=2,
                is_active=True,
            ),
        ])
        db.commit()

        res = client.get("/offers/active")
        assert res.status_code == 200
        offers = res.json()["offers"]
        codes = [o["code"] for o in offers]

        # Active & festival offers appear; expired, future, over-limit are hidden
        assert "XMAS15" in codes
        assert "WELCOME10" in codes
        assert "FESTIVE200" in codes
        assert "EXPIRED20" not in codes
        assert future_code not in codes
        assert limit_code not in codes

        # Festival offer appears first
        assert offers[0]["festival_tag"] == "Christmas"
        assert offers[0]["code"] == "XMAS15"
    finally:
        db.query(Offer).filter(Offer.code.in_([future_code, limit_code])).delete(synchronize_session=False)
        db.commit()
        db.close()


def test_offers_chat_intent_rules_and_empty_state():
    startup_event()
    # 1. English, Hindi, Kannada offer queries hit Rules path
    for query in ["offers", "christmas offer", "ऑफर दिखाओ", "ಆಫರ್ ತೋರಿಸಿ"]:
        r = client.post("/chat/message", json={"message": query, "session_id": f"offers-test-{uuid.uuid4().hex[:6]}"})
        assert r.status_code == 200
        data = r.json()
        assert data["path"] == "rules"
        assert data["metadata"]["intent"] == "offers"
        assert len(data["metadata"]["offers"]) >= 1

    # 2. Empty active offers gives honest message without pushing anything
    db = SessionLocal()
    active_ids = [o.id for o in db.query(Offer).filter(Offer.is_active == True).all()]
    try:
        db.query(Offer).filter(Offer.id.in_(active_ids)).update({"is_active": False}, synchronize_session=False)
        db.commit()

        empty_api = client.get("/offers/active")
        assert empty_api.status_code == 200
        assert empty_api.json()["offers"] == []

        r_empty = client.post("/chat/message", json={"message": "offers", "session_id": f"offers-empty-{uuid.uuid4().hex[:6]}"})
        assert r_empty.status_code == 200
        d_empty = r_empty.json()
        assert d_empty["path"] == "rules"
        assert d_empty["content"] == "No offers running right now. Check back soon."
        assert d_empty["metadata"]["offers"] == []
    finally:
        if active_ids:
            db.query(Offer).filter(Offer.id.in_(active_ids)).update({"is_active": True}, synchronize_session=False)
            db.commit()
        db.close()


def test_offer_10_percent_rule_and_3_offer_limit():
    from app.models.models import User
    from app.services.auth_service import create_access_token

    startup_event()
    db = SessionLocal()
    created_codes = []
    try:
        admin = db.query(User).filter(User.role == "admin").first()
        admin_headers = {"Authorization": f"Bearer {create_access_token(data={'sub': admin.email, 'role': 'admin'})}"}

        # 1. Flat discount > 10% of min_order_amount is rejected
        bad_flat = client.post(
            "/admin/offers",
            json={
                "code": f"BADFLAT{uuid.uuid4().hex[:4].upper()}",
                "title": "Too Generous",
                "discount_type": "flat",
                "discount_value": 250,
                "min_order_amount": 1500,
            },
            headers=admin_headers,
        )
        assert bad_flat.status_code == 400
        assert "10%" in bad_flat.json()["detail"]

        # 2. Percentage discount without max_discount is rejected
        bad_pct = client.post(
            "/admin/offers",
            json={
                "code": f"BADPCT{uuid.uuid4().hex[:4].upper()}",
                "title": "No Max",
                "discount_type": "percent",
                "discount_value": 15,
                "min_order_amount": 1000,
            },
            headers=admin_headers,
        )
        assert bad_pct.status_code == 400
        assert "max_discount" in bad_pct.json()["detail"]

        # 3. Valid flat offer (200 on 2000 = 10%) succeeds, and editing it to violate 10% fails
        good_code = f"GOODFLAT{uuid.uuid4().hex[:4].upper()}"
        created_codes.append(good_code)
        ok_flat = client.post(
            "/admin/offers",
            json={
                "code": good_code,
                "title": "Flat 200",
                "discount_type": "flat",
                "discount_value": 200,
                "min_order_amount": 2000,
            },
            headers=admin_headers,
        )
        assert ok_flat.status_code == 200
        offer_id = ok_flat.json()["offer"]["id"]

        bad_edit = client.put(
            f"/admin/offers/{offer_id}",
            json={"discount_value": 300},
            headers=admin_headers,
        )
        assert bad_edit.status_code == 400
        assert "10%" in bad_edit.json()["detail"]

        # 4. At most 3 offers are shown in GET /offers/active and chat Offers
        res_active = client.get("/offers/active")
        assert res_active.status_code == 200
        active_list = res_active.json()["offers"]
        assert len(active_list) <= 3
        assert active_list[0]["festival_tag"] == "Christmas"

        r_chat = client.post("/chat/message", json={"message": "offers", "session_id": f"limit-test-{uuid.uuid4().hex[:6]}"})
        assert r_chat.status_code == 200
        assert len(r_chat.json()["metadata"]["offers"]) <= 3
    finally:
        if created_codes:
            db.query(Offer).filter(Offer.code.in_(created_codes)).delete(synchronize_session=False)
            db.commit()
        db.close()
