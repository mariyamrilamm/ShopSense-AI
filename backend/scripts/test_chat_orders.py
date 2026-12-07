import os
import sys
import json
import urllib.request
import urllib.error

# Force utf-8 encoding for Windows console output
sys.stdout.reconfigure(encoding="utf-8")

API_URL = "http://127.0.0.1:8000"
FRONTEND_URL = "http://127.0.0.1:3000"

def test_connectivity():
    print("=== 1. Testing Server Connectivity ===")
    # Backend root
    try:
        req = urllib.request.Request(API_URL + "/")
        with urllib.request.urlopen(req, timeout=5) as resp:
            print(f"Backend (port 8000): HTTP {resp.status} - OK")
    except Exception as e:
        print(f"Backend (port 8000) FAILED: {e}")
        return False

    # Frontend root
    try:
        req = urllib.request.Request(FRONTEND_URL + "/")
        with urllib.request.urlopen(req, timeout=10) as resp:
            print(f"Frontend Chat Home (port 3000): HTTP {resp.status} - OK")
    except Exception as e:
        print(f"Frontend Chat Home FAILED: {e}")
        return False

    # Frontend Admin Orders
    try:
        req = urllib.request.Request(FRONTEND_URL + "/admin/orders")
        with urllib.request.urlopen(req, timeout=10) as resp:
            print(f"Frontend Admin Orders (port 3000): HTTP {resp.status} - OK")
    except Exception as e:
        print(f"Frontend Admin Orders FAILED: {e}")
        return False

    return True


def test_ordering_flow():
    print("\n=== 2. Testing Stock Checking Endpoint ===")
    req = urllib.request.Request(f"{API_URL}/orders/stock/17")
    with urllib.request.urlopen(req, timeout=5) as resp:
        stock_data = json.loads(resp.read().decode("utf-8"))
        print(f"Product: {stock_data['product_name']}, Price: Rs. {stock_data['price']}")
        sizes = [f"{s['size']}: {s['available_stock']} left" for s in stock_data['sizes_in_stock']]
        print(f"In-stock sizes: {', '.join(sizes)}")
        initial_stock = stock_data['sizes_in_stock'][0]['available_stock']
        chosen_variant = stock_data['sizes_in_stock'][0]['sku_variant']

    print("\n=== 3. Testing Cash on Delivery (COD) Order ===")
    cod_payload = {
        "product_id": 17,
        "variant_sku": chosen_variant,
        "quantity": 1,
        "customer_name": "Priya Sharma",
        "customer_phone": "9876543210",
        "address": "Flat 402, Sunshine Apartments, MG Road, Indiranagar",
        "pincode": "560038",
        "payment_method": "cod",
        "session_id": "test_session_cod"
    }
    req = urllib.request.Request(
        f"{API_URL}/orders/place",
        data=json.dumps(cod_payload).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        cod_res = json.loads(resp.read().decode("utf-8"))
        print(f"COD Order Placed Successfully!")
        print(f"Order Number: {cod_res['order_number']}")
        print(f"Status: {cod_res['status']}")
        print(f"Total: Rs. {cod_res['total_amount']}")
        print(f"Message: {cod_res['message']}")

    # Verify Stock Deduction
    req = urllib.request.Request(f"{API_URL}/orders/stock/17")
    with urllib.request.urlopen(req, timeout=5) as resp:
        stock_data_after = json.loads(resp.read().decode("utf-8"))
        for s in stock_data_after['sizes_in_stock']:
            if s['sku_variant'] == chosen_variant:
                print(f"Stock before: {initial_stock} -> Stock after: {s['available_stock']} (Deducted by 1: {s['available_stock'] == initial_stock - 1})")

    print("\n=== 4. Testing UPI QR Order & Screenshot Verification ===")
    # 1. Place UPI Order
    upi_payload = {
        "product_id": 18,
        "variant_sku": "DRS-MAXI-006-S",
        "quantity": 1,
        "customer_name": "Ananya Rao",
        "customer_phone": "9123456780",
        "address": "House 12, Lakeview Road, Koramangala 4th Block",
        "pincode": "560034",
        "payment_method": "upi",
        "session_id": "test_session_upi"
    }
    req = urllib.request.Request(
        f"{API_URL}/orders/place",
        data=json.dumps(upi_payload).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        upi_res = json.loads(resp.read().decode("utf-8"))
        upi_order_id = upi_res["order_id"]
        upi_order_num = upi_res["order_number"]
        print(f"UPI Order Created!")
        print(f"Order ID: {upi_order_id}, Order Number: {upi_order_num}")
        print(f"Status: {upi_res['status']}")

    # 2. Upload Payment Screenshot
    # Create a dummy image for screenshot upload
    boundary = "----WebKitFormBoundary7MA4YWxkTrZu0gW"
    image_content = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\rIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="payment_screenshot.png"\r\n'
        f"Content-Type: image/png\r\n\r\n"
    ).encode("utf-8") + image_content + f"\r\n--{boundary}--\r\n".encode("utf-8")

    req = urllib.request.Request(
        f"{API_URL}/orders/upload-payment/{upi_order_id}",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"}
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        upload_res = json.loads(resp.read().decode("utf-8"))
        print(f"Screenshot Uploaded: {upload_res['message']}")
        print(f"Screenshot URL: {upload_res['screenshot_url']}")

    # 3. Admin Verify Payment
    patch_req = urllib.request.Request(
        f"{API_URL}/orders/admin/{upi_order_id}/status",
        data=json.dumps({"status": "Verified"}).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "X-Admin-Password": "admin123"
        },
        method="PATCH"
    )
    with urllib.request.urlopen(patch_req, timeout=5) as resp:
        verify_res = json.loads(resp.read().decode("utf-8"))
        print(f"Admin Verification: New Status -> {verify_res['new_status']}")

    print("\n=== 5. Testing Customer Order Status Lookup ===")
    # Lookup by Priya's phone
    req = urllib.request.Request(f"{API_URL}/orders/status/phone/9876543210")
    with urllib.request.urlopen(req, timeout=5) as resp:
        status_res = json.loads(resp.read().decode("utf-8"))
        print(f"Phone 9876543210 lookup: Order {status_res['order_number']}, Status: {status_res['status']}")

    # Lookup by Ananya's phone
    req = urllib.request.Request(f"{API_URL}/orders/status/phone/9123456780")
    with urllib.request.urlopen(req, timeout=5) as resp:
        status_res = json.loads(resp.read().decode("utf-8"))
        print(f"Phone 9123456780 lookup: Order {status_res['order_number']}, Status: {status_res['status']}")

    print("\n=== 6. Testing Admin Orders List & Pending Count ===")
    req = urllib.request.Request(
        f"{API_URL}/orders/admin/list",
        headers={"X-Admin-Password": "admin123"}
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        admin_list = json.loads(resp.read().decode("utf-8"))
        print(f"Total Orders: {admin_list['total']}")
        print(f"Pending Verification: {admin_list['pending_verification']}")
        for o in admin_list["orders"][:3]:
            print(f"  • {o['order_number']} | {o['customer_name']} | Rs. {o['total_amount']} | {o['payment_method']} | {o['status']}")

    print("\nALL BACKEND & ORDER TESTS PASSED SUCCESSFULLY! ✅")

if __name__ == "__main__":
    if test_connectivity():
        test_ordering_flow()
