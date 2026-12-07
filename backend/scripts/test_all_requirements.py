import json
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:8000"

def test_api():
    print("=" * 70)
    print("PART 1: ADMIN PASSWORD TESTS")
    print("=" * 70)

    # 1. Test wrong password
    try:
        req = urllib.request.Request(
            f"{BASE_URL}/auth/admin-verify",
            data=json.dumps({"password": "wrongpass"}).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        urllib.request.urlopen(req)
        print("FAIL: Expected 401 for wrong password, but got 200")
    except urllib.error.HTTPError as e:
        err_body = json.loads(e.read().decode("utf-8"))
        print(f"PASS: Wrong password returned HTTP {e.code}: {err_body.get('detail')}")

    # 2. Test right password 'admin123'
    token = None
    try:
        req = urllib.request.Request(
            f"{BASE_URL}/auth/admin-verify",
            data=json.dumps({"password": "admin123"}).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        with urllib.request.urlopen(req) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            token = data.get("access_token")
            print(f"PASS: Right password 'admin123' returned HTTP {resp.status}, token: {token[:20]}...")
    except Exception as e:
        print(f"FAIL: Right password failed: {e}")

    # 3. Test protected admin route with X-Admin-Password header
    try:
        req = urllib.request.Request(
            f"{BASE_URL}/admin/analytics",
            headers={"X-Admin-Password": "admin123"}
        )
        with urllib.request.urlopen(req) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            print(f"PASS: Protected /admin/analytics accessible with X-Admin-Password: Total sales = Rs.{data.get('total_sales')}")
    except Exception as e:
        print(f"FAIL: Admin route access with X-Admin-Password failed: {e}")

    # 4. Test protected admin route with wrong password
    try:
        req = urllib.request.Request(
            f"{BASE_URL}/admin/analytics",
            headers={"X-Admin-Password": "wrongpassword"}
        )
        urllib.request.urlopen(req)
        print("FAIL: Expected 401 for /admin/analytics with wrong password")
    except urllib.error.HTTPError as e:
        err_body = json.loads(e.read().decode("utf-8"))
        print(f"PASS: /admin/analytics rejected wrong password with HTTP {e.code}: {err_body.get('detail')}")

    print("\n" + "=" * 70)
    print("PARTS 4 & 5: CHATBOT QUESTIONS & FALLBACK TESTS")
    print("=" * 70)

    # Use a unique session ID to test context tracking in sequence
    session_id = "test_eval_session_2026"

    test_queries = [
        "do you have denim dress",
        "what is its material",
        "how long is it",
        "does the kurta come with dupatta",
        "does the party set come with pant",
        "do you have red saree",
        "hello"
    ]

    for idx, q in enumerate(test_queries, 1):
        try:
            req = urllib.request.Request(
                f"{BASE_URL}/chat/message",
                data=json.dumps({"message": q, "session_id": session_id}).encode("utf-8"),
                headers={"Content-Type": "application/json"}
            )
            with urllib.request.urlopen(req) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                reply = data.get("content", "")
                prods = data.get("suggested_products", [])
                buttons = data.get("follow_up_suggestions", [])
                prod_names = [p.get("name") for p in prods]

                safe_reply = reply.encode("ascii", "replace").decode("ascii")
                print(f"\n[Test {idx}] User: \"{q}\"")
                print(f"  Assistant Reply: \"{safe_reply}\"")
                if prod_names:
                    print(f"  Product Attached: {prod_names}")
                if buttons:
                    safe_buttons = [b.encode("ascii", "replace").decode("ascii") for b in buttons]
                    print(f"  Buttons: {safe_buttons}")
        except Exception as e:
            print(f"\n[Test {idx}] User: \"{q}\" -> ERROR: {e}")

if __name__ == "__main__":
    test_api()
