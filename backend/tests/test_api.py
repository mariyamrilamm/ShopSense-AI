import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.config import settings

client = TestClient(app)

@pytest.fixture(scope="module", autouse=True)
def start_application():
    with TestClient(app):
        yield

def test_root():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["platform"] == "ShopSense AI"

def test_get_products():
    response = client.get("/products")
    assert response.status_code == 200
    products = response.json()
    assert len(products) > 0
    assert "price" in products[0]
    assert "name" in products[0]

def test_categories():
    response = client.get("/products/categories")
    assert response.status_code == 200
    cats = response.json()
    assert len(cats) >= 9

def test_chat_message():
    response = client.post("/chat/message", json={
        "message": "I need a birthday dress under 2000",
        "session_id": "test-session-1"
    })
    assert response.status_code == 200
    data = response.json()
    assert data["role"] == "assistant"
    assert len(data["suggested_products"]) > 0
    assert any("dress" in p["name"].lower() for p in data["suggested_products"])

def test_admin_login():
    response = client.post("/auth/login", json={
        "email": "admin@shopsense.ai",
        "password": settings.ADMIN_PASSWORD
    })
    assert response.status_code == 200
    token = response.json()["access_token"]

    # Test admin analytics endpoint
    headers = {"Authorization": f"Bearer {token}"}
    res_analytics = client.get("/admin/analytics", headers=headers)
    assert res_analytics.status_code == 200
    assert "total_sales" in res_analytics.json()

    # Test admin demand predictions
    res_demand = client.get("/admin/demand", headers=headers)
    assert res_demand.status_code == 200
    assert isinstance(res_demand.json(), list)

    # Test admin pricing recommendations
    res_pricing = client.get("/admin/pricing/suggestions", headers=headers)
    assert res_pricing.status_code == 200
    assert isinstance(res_pricing.json(), list)

def test_admin_endpoints_require_authentication():
    response = client.get("/admin/analytics")
    assert response.status_code == 401

def test_cors_rejects_untrusted_origin():
    response = client.options("/health", headers={
        "Origin": "https://untrusted.example",
        "Access-Control-Request-Method": "GET",
    })
    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers

def test_admin_verify_does_not_return_password():
    response = client.post("/auth/admin-verify", json={"password": settings.ADMIN_PASSWORD})
    assert response.status_code == 200
    assert "admin_password" not in response.json()

def test_registration_cannot_assign_admin_role():
    response = client.post("/auth/register", json={
        "email": "role-escalation@example.com",
        "password": "temporary-test-password",
        "full_name": "Role Escalation Test",
        "role": "admin",
    })
    assert response.status_code == 422

def test_festivals_api():
    response = client.get("/festivals")
    assert response.status_code == 200
    fests = response.json()
    assert len(fests) >= 4
    assert any(f["slug"] == "diwali-festive-gala" for f in fests)

def test_virtual_try_on_is_disabled():
    assert settings.TRY_ON_ENABLED is False

    response = client.post(
        "/try-on",
        data={"product_id": 1, "consent_given": "true"},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "Virtual try-on feature is currently disabled."

def test_customer_preferences_flow():
    # Login customer
    res_cust_login = client.post("/auth/login", json={
        "email": "sophia@shopsense.ai",
        "password": "Sophia@2026"
    })
    assert res_cust_login.status_code == 200
    token = res_cust_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Get style DNA
    res_pref = client.get("/customer/preferences", headers=headers)
    assert res_pref.status_code == 200
    dna = res_pref.json()
    assert "Baby Pink" in dna["preferred_colors"]
