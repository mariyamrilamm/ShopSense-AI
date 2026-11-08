import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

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
        "password": "Admin@ShopSense2026"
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

def test_festivals_api():
    response = client.get("/festivals")
    assert response.status_code == 200
    fests = response.json()
    assert len(fests) >= 4
    assert any(f["slug"] == "diwali-festive-gala" for f in fests)

def test_virtual_try_on_flow():
    # Submit a virtual try-on session with valid multipart upload
    import io
    from PIL import Image
    valid_img = Image.new("RGB", (200, 300), color=(255, 219, 229))
    buf = io.BytesIO()
    valid_img.save(buf, format="JPEG")
    buf.seek(0)

    response = client.post(
        "/try-on",
        data={"product_id": 1, "consent_given": "true"},
        files={"photo": ("user_photo.jpg", buf, "image/jpeg")}
    )
    assert response.status_code == 200
    session_data = response.json()
    assert "session_id" in session_data
    assert "result_image_url" in session_data
    assert session_data["result_image_url"] != ""
    assert "visual approximation" in session_data["notice"].lower() or "rendered" in session_data["notice"].lower()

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
