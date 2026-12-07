import os
import base64
import json
import urllib.request

BASE_URL = "http://127.0.0.1:8000/chat/image-search"

def test_image(image_path: str, label: str):
    print(f"\n==========================================")
    print(f"TESTING: {label}")
    print(f"Path: {image_path}")
    if not os.path.exists(image_path):
        print(f"ERROR: File not found: {image_path}")
        return None

    with open(image_path, "rb") as f:
        data = f.read()
    b64 = base64.b64encode(data).decode("utf-8")
    data_url = f"data:image/jpeg;base64,{b64}"

    payload = {
        "image_data": data_url,
        "session_id": f"test-session-{label.replace(' ', '-').lower()}"
    }

    req = urllib.request.Request(
        BASE_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            res = json.loads(resp.read().decode("utf-8"))
            print(f"Status Code: {resp.status}")
            print(f"Content: {res.get('content')}")
            print(f"Path used: {res.get('path')}")
            prods = res.get("suggested_products", [])
            print(f"Suggested Products ({len(prods)}):")
            for p in prods:
                print(f"  - ID: {p.get('id')}, Name: {p.get('name')}, Price: ₹{p.get('price')}, In-Stock: {p.get('in_stock')}, Stock: {p.get('total_available_stock')}")
            return res
    except Exception as e:
        print(f"Request Error: {e}")
        return None

if __name__ == "__main__":
    # 1. Exact matches from catalog
    catalog_tests = [
        ("C:/Users/saifu/OneDrive/Desktop/ShopSense-AI.zip/ShopSense-AI/backend/uploads/kurta.jpg", "Kurta (ID 19)"),
        ("C:/Users/saifu/OneDrive/Desktop/ShopSense-AI.zip/ShopSense-AI/backend/uploads/denim_dress.jpg", "Denim Dress (ID 17)"),
        ("C:/Users/saifu/OneDrive/Desktop/ShopSense-AI.zip/ShopSense-AI/backend/uploads/maxi_gown.jpg", "Maxi Gown (ID 18)"),
        ("C:/Users/saifu/OneDrive/Desktop/ShopSense-AI.zip/ShopSense-AI/backend/uploads/salwar.jpg", "Salwar Suit (ID 20)"),
        ("C:/Users/saifu/OneDrive/Desktop/ShopSense-AI.zip/ShopSense-AI/backend/uploads/wedding_gown.jpg", "Wedding Gown (ID 22)"),
    ]

    for path, lbl in catalog_tests:
        test_image(path, lbl)

    # 2. Black Gown (Clothing, but not in shop catalog -> SIMILAR)
    test_image(
        "C:/Users/saifu/OneDrive/Desktop/ShopSense-AI.zip/ShopSense-AI/backend/app/services/black_gown.jpg",
        "Black Gown (Non-catalog clothing - SIMILAR)"
    )

    # 3. Non-clothing (Coffee Cup -> NONE)
    test_image(
        "C:/Users/saifu/OneDrive/Desktop/ShopSense-AI.zip/ShopSense-AI/backend/app/services/non_clothing_coffee_cup.jpg",
        "Coffee Cup (Non-clothing - NONE)"
    )
