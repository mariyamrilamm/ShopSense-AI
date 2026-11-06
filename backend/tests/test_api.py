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
