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

print('=== 1. PRICING & DEMAND SUGGESTIONS ===')
recs = get('http://127.0.0.1:8000/admin/pricing/suggestions')
for r in recs:
    print(f"- {r['product_name']}: Current ₹{r['current_price']:,.0f} -> Recommended ₹{r['recommended_price']:,.0f} [{r['action_type']}] - '{r['reason']}' (Status: {r['status']})")

print('\n=== 2. OWNER ASSISTANT TYPED & CHIP QUERIES ===')
test_queries = [
    'sales this week',
    'sales this month',
    'sales this year',
    'best-selling dress',
    'slow-selling dress',
    'products to restock',
    'orders waiting for payment verification',
    'today\'s orders',
    'What should I purchase for next month\'s collection?',
    'Which dresses should I restock?',
    'hi',
    'tell me a random joke'
]
for q in test_queries:
    res = post('http://127.0.0.1:8000/admin/buyer-advisor', {'question': q})
    print(f"Q: '{q}'\nAnswer: {res['answer']}\n")

print('=== 3. OVERVIEW SALES BY PERIOD ===')
analytics = get('http://127.0.0.1:8000/admin/analytics')
periods = analytics.get('sales_by_period', {})
for k, v in periods.items():
    print(f"{v['label']}: ₹{v['sales']:,.2f} across {v['orders']} orders")

print('\n=== 4. SLOW MOVING & CLEARANCE SUGGESTIONS ===')
unsold = get('http://127.0.0.1:8000/admin/unsold-rescue')
for u in unsold:
    print(f"- {u['product_name']}: {u['stock_on_hand']} in stock, {u['units_sold_30d']} sold. Action: {u['recommended_action']}")

print('\n=== 5. RESTOCK RECOMMENDATIONS ===')
restocks = get('http://127.0.0.1:8000/admin/restock/suggestions')
for r in restocks:
    print(f"- {r['product_name']} ({r['sku']}): {r['current_available']} available, suggest {r['suggested_restock_units']} units ({r['urgency']})")
