# ShopSense AI 🌸

### Complete AI-Powered Fashion Shopping & Retail Intelligence Platform

ShopSense AI is a full-stack, enterprise-grade fashion e-commerce and retail intelligence platform built with **Next.js**, **React**, **TypeScript**, **Tailwind CSS**, **FastAPI**, **SQLAlchemy**, and **PostgreSQL**.

The platform provides two connected interfaces:
1. **Customer-Facing Luxury Fashion Storefront (`/`)**: Designed in a baby pink, blush, white, and cream palette featuring **Design A Layout** (store on the left, integrated AI Chatbot on the right on desktop, floating responsive assistant on mobile), Virtual Try-On, AI Outfit Creator, Festival Fashion Engine, and Style DNA Personalization.
2. **Admin Retail Intelligence Dashboard (`/admin`)**: Professional retail management platform featuring live analytics, product management with direct **Cloudinary image uploads**, live inventory tracking, **Demand Prediction Engine ($D = 0.15S + 0.20C + 0.10W + 0.15A + 0.30P + 0.10U$)**, Dynamic Pricing, and an interactive **AI Buyer Advisor**.

---

## 🎨 Design System & Aesthetic

Inspired by luxury boutique fashion brands:
- **Palette**: Baby Pink (`#ffe4ea`), Blush Pink (`#ffdbe4`, `#ffccd8`), Warm Cream (`#faf6f0`), Soft Ivory, and Crisp White.
- **Typography**: Playfair Display (editorial serif) paired with Inter (modern UI sans).
- **Architecture**: Rounded 3XL cards, soft shadows (`box-shadow: 0 10px 30px -4px rgba(235, 70, 119, 0.12)`), smooth micro-interactions.

---

## 🏗️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Lucide Icons |
| **Backend** | Python 3.10+, FastAPI, REST APIs, SQLAlchemy, Uvicorn, Pydantic v2 |
| **Database** | PostgreSQL (supported in production) / SQLite (zero-config local dev) with 28 normalized tables |
| **AI Architecture** | Central Agent Orchestrator with 10 specialized agent capabilities, Scikit-learn demand analytics |
| **Image Storage** | Cloudinary integration + local static upload fallback |
| **Authentication** | JWT tokens, PBKDF2/bcrypt hashing, Role-Based Access Control (`customer` vs `admin`) |

---

## 🤖 AI Agent Architecture (10 Capabilities)

The platform does not rely on a monolithic chat prompt. Instead, it utilizes a modular **Central Agent Orchestrator** managing 10 specialized capabilities:

1. **Shopping Agent**: Natural language intent extraction (budget, color, occasion, silhouette) and live database filtering.
2. **Recommendation Agent**: Multi-signal personal matching utilizing customer Style DNA and recent browsing.
3. **Fashion Styling Agent**: Holistic outfit coordination, color matching, and accessory suggestions with explanations.
4. **Virtual Try-On Agent**: Image validation, consent verification, and neural garment fitting preview.
5. **Demand Intelligence Agent**: Real-time demand score calculation with experimental weights ($D = 0.15S + 0.20C + 0.10W + 0.15A + 0.30P + 0.10U$).
6. **Inventory Agent**: Evaluates weekly sales velocity, lead times, and safety stock; suggests reorder quantities.
7. **Pricing Intelligence Agent**: Recommends promotional markdowns and clearances with minimum 20% margin guardrails.
8. **Trend Detection Agent**: Differentiates search interest from checkout popularity across categories and hues.
9. **Festival Intelligence Agent**: Maps upcoming regional and pan-India festivals to auspicious colors and collections.
10. **Buyer Advisory Agent**: Interactive Q&A for merchandising directors ("What should I purchase for next month?", "How much stock for Diwali?").

---

## 🗄️ Database Architecture (28 Tables)

1. `users` – Credentials, roles (`customer`, `admin`), active status
2. `customers` – Customer shipping addresses and contact details
3. `categories` – Hierarchical fashion categories (Dresses, Kurtas, Tops, etc.)
4. `suppliers` – Supplier ratings, addresses, and lead times in days
5. `products` – Prices, MRPs, discounts, SKUs, ratings, occasions
6. `product_images` – Cloudinary URLs, public IDs, primary flags
7. `product_variants` – Size, color name, hex code, variant SKU
8. `inventory` – Available stock, reserved stock, incoming stock, reorder points
9. `purchase_orders` – Supplier POs with status and approval tracking
10. `purchase_order_items` – PO line items, unit costs, and quantities
11. `conversations` – Session IDs and persistent contextual memory
12. `chat_messages` – Customer queries, AI replies, tool invocation logs
13. `searches` – Search query logs and result counts for demand scoring
14. `wishlists` – Customer saved items
15. `carts` – Persistent session and user shopping carts
16. `cart_items` – Cart products, selected variants, and quantities
17. `orders` – Checkout orders, order numbers, shipping details
18. `order_items` – Order line items, sold prices, and quantities
19. `returns` – Customer return requests and audit states
20. `festivals` – Festival schedules, regions, auspicious colors
21. `demand_scores` – Normalized S, C, W, A, P, U scores and composite D
22. `sales_forecasts` – 30-day predicted units, confidence intervals, growth rates
23. `price_recommendations` – Recommended markdowns and margin impacts
24. `try_on_sessions` – Uploaded photos, generated previews, consent audit
25. `trend_history` – Regional keyword and style trends
26. `customer_preferences` – Style DNA (colors, budget, occasions)
27. `wardrobe_items` – Customer digital wardrobe pieces
28. `admin_actions` – Comprehensive audit log for admin approvals

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js**: v18+ (v20+ recommended)
- **Python**: v3.10+ (v3.12 or v3.14 recommended)
- **Git**

---

### 2. Backend Setup

```bash
cd backend

# Create virtual environment (optional)
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
copy .env.example .env   # On Windows
cp .env.example .env     # On macOS/Linux

# Start FastAPI server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
The backend will automatically create all 28 tables and seed initial demo fashion items, categories, festivals, orders, and admin credentials!
Access interactive API docs at: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

---

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Build Next.js application
npm run build

# Start production server (or npm run dev for hot-reloading)
npm start
```
Open your browser and navigate to: [http://localhost:3000](http://localhost:3000)

---

## 🔑 Default Credentials

| Role | Email | Password | Access Area |
| :--- | :--- | :--- | :--- |
| **Retail Admin** | `admin@shopsense.ai` | `Admin@ShopSense2026` | Full Admin Dashboard (`/admin`) |
| **Customer (Demo)** | `sophia@shopsense.ai` | `Sophia@2026` | Customer Storefront & Wardrobe (`/`) |

*Tip: The Sign In modal features one-click "Instant Demo Access" buttons for Admin and Customer!*

---

## 📸 Product Image Upload Workflow

Administrators do **not** need to manually create local folders or edit code:
1. Navigate to **Admin Dashboard → Product Management** (`/admin/products`).
2. Click **Add New Product**.
3. Fill in product details (Name, SKU, Price, MRP, Category, Occasion).
4. Click **Choose images from device** to select multiple photographs.
5. Live previews appear instantly; the first photo is set as the primary catalog image.
6. Click **Save Product & Publish**.
7. The image is uploaded to **Cloudinary** (or local static storage fallback) and appears automatically across the storefront, chatbot cards, and virtual try-on!

---

## 🧪 Running Tests

The backend includes automated integration tests:

```bash
cd backend
python -m pytest tests/test_api.py
```

---

## 🛡️ Privacy & Security Safeguards

- **Consent Verification**: User consent is explicitly required prior to processing photographs.
- **Data Deletion Rights**: Customers can permanently delete their uploaded photos and Style DNA profile anytime.
- **Admin Price Protection**: The AI Agent suggests discounts but cannot alter database prices without explicit administrator approval.
- **Audit Logging**: Every restock approval, price change, and product creation is recorded in `admin_actions`.
