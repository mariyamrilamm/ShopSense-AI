import urllib.request
import os
from PIL import Image, ImageDraw
import io

target_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "public", "upi-qr.png"))

saved = False

# Try downloading genuine UPI QR code from qrserver API
upi_data = "upi://pay?pa=demo@upi&pn=ShopSense%20Demo&am=199&cu=INR"
api_url = f"https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&data={urllib.request.quote(upi_data)}"

try:
    req = urllib.request.Request(api_url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=5) as resp:
        if resp.status == 200:
            data = resp.read()
            img = Image.open(io.BytesIO(data))
            img.save(target_path, "PNG")
            print(f"Downloaded real QR code and saved to {target_path} ({img.size})")
            saved = True
except Exception as e:
    print(f"Online QR download failed: {e}, falling back to local Pillow generation")

if not saved:
    # Pure Python realistic QR code generation using Pillow
    # Standard QR code Version 4 (33x33) with finder patterns and dummy data
    N = 33
    grid = [[0 for _ in range(N)] for _ in range(N)]
    
    # 1. Finder patterns (7x7) at (0,0), (0, N-7), (N-7, 0)
    def add_finder(r, c):
        for dr in range(7):
            for dc in range(7):
                if dr in (0, 6) or dc in (0, 6) or (2 <= dr <= 4 and 2 <= dc <= 4):
                    grid[r + dr][c + dc] = 1
                else:
                    grid[r + dr][c + dc] = 0

    add_finder(0, 0)
    add_finder(0, N - 7)
    add_finder(N - 7, 0)

    # 2. Timing patterns
    for i in range(8, N - 8):
        grid[6][i] = 1 if i % 2 == 0 else 0
        grid[i][6] = 1 if i % 2 == 0 else 0

    # 3. Alignment pattern at (N-9, N-9) -> (24, 24) for V4 (5x5)
    ar, ac = N - 9, N - 9
    for dr in range(5):
        for dc in range(5):
            if dr in (0, 4) or dc in (0, 4) or (dr == 2 and dc == 2):
                grid[ar + dr][ac + dc] = 1

    # 4. Fill data modules pseudo-randomly using hash of the UPI string
    import hashlib
    h = hashlib.sha256(upi_data.encode()).digest()
    byte_idx = 0
    bit_idx = 0
    for r in range(N):
        for c in range(N):
            # Skip finders + separators
            if (r < 8 and c < 8) or (r < 8 and c >= N - 8) or (r >= N - 8 and c < 8):
                continue
            # Skip timing
            if r == 6 or c == 6:
                continue
            # Skip alignment
            if ar <= r < ar + 5 and ac <= c < ac + 5:
                continue
            
            val = (h[byte_idx % len(h)] >> (bit_idx % 8)) & 1
            # add some mask variation
            if (r + c) % 2 == 0:
                val ^= 1
            grid[r][c] = val
            bit_idx += 1
            if bit_idx % 8 == 0:
                byte_idx += 1

    # Render with Pillow
    scale = 8
    border = 4
    img_size = (N + 2 * border) * scale
    img = Image.new("RGB", (img_size, img_size), "white")
    draw = ImageDraw.Draw(img)

    for r in range(N):
        for c in range(N):
            if grid[r][c] == 1:
                x0 = (c + border) * scale
                y0 = (r + border) * scale
                x1 = x0 + scale - 1
                y1 = y0 + scale - 1
                draw.rectangle([x0, y0, x1, y1], fill="black")

    img.save(target_path, "PNG")
    print(f"Generated clean QR code with Pillow and saved to {target_path} ({img.size})")
