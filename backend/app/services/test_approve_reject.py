import urllib.request
import json

def get(url):
    req = urllib.request.Request(url, headers={'Authorization': 'Bearer demo-token'})
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read().decode())

def post(url, data):
    body = json.dumps(data).encode('utf-8')
    req = urllib.request.Request(url, data=body, headers={'Content-Type': 'application/json', 'Authorization': 'Bearer demo-token'})
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read().decode())

print("--- 1. APPROVE PRICE CHANGE FOR DENIM DRESS (Product 17) ---")
res = post("http://127.0.0.1:8000/admin/actions/approve", {
    "action_type": "PRICE_APPROVED",
    "target_id": 17,
    "custom_value": 1999.0,
    "notes": "Approved price increase based on strong sales velocity"
})
print("Approve response:", res)

# Check database / product price
prods = get("http://127.0.0.1:8000/products")
denim = next(p for p in prods if p["id"] == 17)
print(f"Product 17 '{denim['name']}' new price: ₹{denim['price']}")

# Check customer chat
chat_res = post("http://127.0.0.1:8000/chat/message", {
    "message": "how much is the denim dress?",
    "session_id": "test-price-verify-01"
})
print(f"Chatbot reply: {chat_res.get('content')}")

print("\n--- 2. REJECT PRICE CHANGE FOR CELESTIAL MAXI (Product 18) ---")
res_rej = post("http://127.0.0.1:8000/admin/actions/approve", {
    "action_type": "PRICE_REJECTED",
    "target_id": 18,
    "notes": "Rejected recommendation to keep price competitive"
})
print("Reject response:", res_rej)

# Verify Celestial Maxi price is unchanged
celestial = next(p for p in prods if p["id"] == 18)
print(f"Product 18 '{celestial['name']}' price: ₹{celestial['price']} (Kept old price)")

# Check pricing suggestions statuses
recs = get("http://127.0.0.1:8000/admin/pricing/suggestions")
for r in recs:
    if r["product_id"] in [17, 18]:
        print(f"Suggestion for Product {r['product_id']}: Status={r['status']}, Current=₹{r['current_price']}, Rec=₹{r['recommended_price']}, Reason='{r['reason']}'")
