import urllib.request
import urllib.parse
import json
import base64

BASE_BACKEND = "http://127.0.0.1:8000"

def test_suite():
    print("=================== 1. NORMAL CHAT & PRODUCT CARDS ===================")
    chat_payload = {
        "message": "show me trending dresses",
        "session_id": "test-session-verify"
    }
    req = urllib.request.Request(
        f"{BASE_BACKEND}/chat/message",
        data=json.dumps(chat_payload).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        chat_data = json.loads(resp.read().decode("utf-8"))
        print("Chat Status:", resp.status)
        print("Chat Reply (first 100 chars):", chat_data.get("content")[:100], "...")
        suggested = chat_data.get("suggested_products", [])
        print(f"Returned {len(suggested)} products.")
        all_tryon_disabled = all(p.get("try_on_enabled") is False for p in suggested)
        print(f"Product cards try_on_enabled all False: {all_tryon_disabled}")
        for p in suggested[:3]:
            print(f"  - Product ID {p.get('id')}: {p.get('name')} | try_on_enabled: {p.get('try_on_enabled')}")

    print("\n=================== 2. IMAGE SEARCH WITH DRESS PHOTO ===================")
    with open("uploads/kurta.jpg", "rb") as f:
        img_bytes = f.read()
    b64 = base64.b64encode(img_bytes).decode("utf-8")
    img_payload = {
        "image_data": f"data:image/jpeg;base64,{b64}",
        "session_id": "test-session-img"
    }
    req = urllib.request.Request(
        f"{BASE_BACKEND}/chat/image-search",
        data=json.dumps(img_payload).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        img_data = json.loads(resp.read().decode("utf-8"))
        print("Image Search Status:", resp.status)
        print("Image Search Reply:", img_data.get("content"))
        prods = img_data.get("suggested_products", [])
        print(f"Suggested Products ({len(prods)}):")
        for p in prods:
            print(f"  - ID: {p.get('id')}, Name: {p.get('name')}, try_on_enabled: {p.get('try_on_enabled')}")

    print("\n=================== 3. BUY NOW ORDER WITH COD ===================")
    order_payload = {
        "product_id": 19,
        "variant_sku": "KRT-SAGE-007-M",
        "quantity": 1,
        "customer_name": "Priya Sharma",
        "customer_phone": "9876543210",
        "address": "Flat 4B, Palm Grove Apartments, Indiranagar, Bengaluru",
        "pincode": "560038",
        "payment_method": "cod",
        "session_id": "test-order-session"
    }
    req = urllib.request.Request(
        f"{BASE_BACKEND}/orders/place",
        data=json.dumps(order_payload).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        order_data = json.loads(resp.read().decode("utf-8"))
        print("Order Placement Status:", resp.status)
        print("Order Success:", order_data.get("success"))
        print("Order Number:", order_data.get("order_number"))
        print("Total Amount: ₹", order_data.get("total_amount"))
        print("Payment Method:", order_data.get("payment_method"))
        print("Message:", order_data.get("message"))

    print("\n=================== 4. ADMIN LOGIN & ADMIN ORDERS PAGE ===================")
    login_data = json.dumps({
        "password": "admin123"
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{BASE_BACKEND}/auth/admin-verify",
        data=login_data,
        headers={"Content-Type": "application/json"}
    )
    token = None
    with urllib.request.urlopen(req) as resp:
        auth_data = json.loads(resp.read().decode("utf-8"))
        print("Admin Login Status:", resp.status)
        token = auth_data.get("access_token")
        print("Token Received:", bool(token))

    if token:
        req = urllib.request.Request(
            f"{BASE_BACKEND}/orders/admin/list",
            headers={"Authorization": f"Bearer {token}"}
        )
        with urllib.request.urlopen(req) as resp:
            orders_resp = json.loads(resp.read().decode("utf-8"))
            print("Admin Orders List Status:", resp.status)
            orders_list = orders_resp if isinstance(orders_resp, list) else orders_resp.get("orders", [])
            print(f"Total Orders Retrieved: {len(orders_list)}")
            if orders_list:
                latest = orders_list[0]
                print(f"Latest Order: #{latest.get('order_number')} | Customer: {latest.get('customer_name')} | Status: {latest.get('status')} | Payment: {latest.get('payment_method')}")

    print("\n=================== 5. BACKEND TRY-ON ENDPOINT DISABLED CHECK ===================")
    try_on_data = urllib.parse.urlencode({
        "product_id": 19,
        "consent_given": "true"
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{BASE_BACKEND}/try-on",
        data=try_on_data,
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    try:
        with urllib.request.urlopen(req) as resp:
            print("Unexpected success status:", resp.status)
    except urllib.error.HTTPError as e:
        print("Expected HTTP Error Status:", e.code)
        print("Response Body:", e.read().decode("utf-8"))

if __name__ == "__main__":
    test_suite()
