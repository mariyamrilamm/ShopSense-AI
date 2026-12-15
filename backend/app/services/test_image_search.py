import urllib.request
import json
import base64
import os

def test_image(img_path, description):
    print(f"\n========================================================")
    print(f"TEST: {description}")
    print(f"File: {img_path} ({os.path.getsize(img_path)} bytes)")
    
    with open(img_path, "rb") as f:
        img_b64 = base64.b64encode(f.read()).decode("utf-8")
        data_url = f"data:image/jpeg;base64,{img_b64}"
    
    payload = {
        "image_data": data_url,
        "session_id": "test-session-image-search"
    }
    
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        "http://127.0.0.1:8000/chat/image-search",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            res = json.loads(resp.read().decode("utf-8"))
            print(f"Assistant Message: '{res.get('content')}'")
            prods = res.get("suggested_products", [])
            print(f"Suggested Products ({len(prods)}):")
            for p in prods:
                stock_str = f"{p.get('total_available_stock', 0)} in stock" if p.get('total_available_stock', 0) > 0 else "Out of stock"
                print(f"  • {p['name']} | Price: ₹{p['price']:,} | Stock: {stock_str} | Image: {p.get('primary_image')}")
            return res
    except Exception as e:
        print(f"Request failed: {e}")
        return None

if __name__ == "__main__":
    base_dir = "c:/Users/kashi/OneDrive/Pictures/Documents/ShopSense-AI"
    
    # 1. Existing Kurta Photo
    test_image(
        os.path.join(base_dir, "frontend/public/uploads/kurta.jpg"),
        "1. Existing photo of Sage Green Kurta"
    )
    
    # 2. Existing Denim Dress Photo
    test_image(
        os.path.join(base_dir, "frontend/public/uploads/denim_dress.jpg"),
        "2. Existing photo of Denim Dress"
    )
    
    # 3. Random Different Dress Photo
    test_image(
        os.path.join(base_dir, "backend/app/services/random_different_dress.jpg"),
        "3. Random photo of a different dress (Floral Sundress)"
    )
    
    # 4. Non-clothing Photo
    test_image(
        os.path.join(base_dir, "backend/app/services/non_clothing_coffee_cup.jpg"),
        "4. Photo that is NOT clothing (Coffee Cup on a desk)"
    )
