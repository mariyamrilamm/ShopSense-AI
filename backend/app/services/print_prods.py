import urllib.request
import json

with urllib.request.urlopen('http://127.0.0.1:8000/products') as resp:
    data = json.loads(resp.read().decode())
    for p in data:
        print(f"ID {p['id']}: {p['name']} | Primary Image: {p.get('primary_image')}")
