import urllib.request
import json
import base64
import os

def test_kurta():
    img_path = "c:/Users/kashi/OneDrive/Pictures/Documents/ShopSense-AI/frontend/public/uploads/kurta.jpg"
    with open(img_path, "rb") as f:
        img_b64 = base64.b64encode(f.read()).decode("utf-8")
        data_url = f"data:image/jpeg;base64,{img_b64}"
    
    payload = {
        "image_data": data_url,
        "session_id": "test-session-kurta"
    }
    
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        "http://127.0.0.1:8000/chat/image-search",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    
    with urllib.request.urlopen(req, timeout=25) as resp:
        res = json.loads(resp.read().decode("utf-8"))
        print(f"Content: {res.get('content')}")
        print(f"Products: {[p['name'] for p in res.get('suggested_products', [])]}")

if __name__ == "__main__":
    test_kurta()
