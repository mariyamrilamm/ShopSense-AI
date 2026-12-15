# ShopSense AI

An AI-powered WhatsApp-style dress shopping assistant and retail intelligence platform built with Next.js, FastAPI, SQLite/PostgreSQL, and Google Gemini.

## Features

- **WhatsApp-Style Customer Chat (`/`)**: Conversational shopkeeper assistant powered by Google Gemini with full live shop inventory awareness, strict colour matching, multi-dress recommendations, and real-time order verification/rejection updates.
- **Dress Details Full-Screen View**: Tapping any dress photo opens an uncropped full-screen view with live database details (price, stock status, available colours, available sizes, fabric, description) and a **Buy Now** button.
- **Visual Image Search & Customised Styling**: Customers can upload a dress photo to find exact or visually similar dresses in stock, or use the **Customised for me** styling form by occasion, dress type, budget, and colours.
- **In-Chat Ordering (COD & UPI QR)**: Complete interactive checkout inside chat (size, quantity, delivery details, COD or UPI QR with payment screenshot upload, and order status lookup by phone).
- **Admin Retail Intelligence Portal (`/admin`)**:
  - **Orders (`/admin/orders`)**: Review orders, inspect UPI screenshots, and Verify or Reject payments (automatically pushes **Order Update** messages into the customer's chat).
  - **Products & Stock (`/admin/products`)**: Add, edit, and safely delete or archive products, manage variants, and track restocking recommendations.
  - **Pricing & Demand (`/admin/pricing`)**: View demand scores ($D = 0.15S + 0.20C + 0.10W + 0.15A + 0.30P + 0.10U$), approve/reject dynamic pricing suggestions, and inspect the regional demand radar.
  - **Owner Assistant (`/admin/buyer-advisor`) & Customer Chats (`/admin/chats`)**: Procurement Q&A and full customer conversation transcript inspection.

## Technology Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Lucide Icons
- **Backend**: Python 3.10+, FastAPI, SQLAlchemy, Pydantic v2, Uvicorn
- **Database**: SQLite (local development, auto-created and seeded on first startup) / PostgreSQL supported
- **AI**: Google Gemini API (conversational shopping + multimodal image search)
- **Public Demo Tunneling**: Cloudflare Tunnel (`cloudflared`) with Next.js `/api-proxy` rewrite to the backend

## Project Folder Structure

```text
ShopSense-AI/
├── backend/                  # FastAPI backend & AI orchestrator
│   ├── app/
│   │   ├── agents/           # Gemini shopkeeper & visual search orchestrator
│   │   ├── api/              # REST endpoints (auth, products, shopping, orders, admin)
│   │   ├── database/         # SQLAlchemy engine & session setup
│   │   ├── models/           # ORM database models
│   │   ├── schemas/          # Pydantic request/response schemas
│   │   ├── services/         # Seeding, demand intelligence, settings, auth
│   │   ├── config.py         # Environment settings
│   │   └── main.py           # FastAPI entry point & startup seeding
│   ├── scripts/              # Utility and setup scripts
│   ├── uploads/              # Local product & payment images
│   ├── .env.example          # Example backend environment variables
│   └── requirements.txt      # Python dependencies
├── frontend/                 # Next.js 14 frontend application
│   ├── app/                  # Customer chat (/) and Admin dashboard (/admin/*)
│   ├── components/           # Shared UI and admin layout components
│   ├── lib/                  # API proxy client & IST formatting utilities
│   ├── public/               # Static assets, UPI demo QR, and public uploads
│   ├── next.config.mjs       # Rewrites /api-proxy/* to http://127.0.0.1:8000/*
│   └── package.json          # Node.js dependencies
├── docs/                     # Project documentation
├── .gitignore
└── README.md
```

## Setup & Running Locally

### 1. Backend Setup

```bash
cd backend
python -m venv venv

# Activate virtual environment:
# Windows (PowerShell):
venv\Scripts\activate
# macOS / Linux:
source venv/bin/activate

pip install -r requirements.txt

# Copy environment template and add strong, unique credentials and your Gemini API key:
# Windows:
copy .env.example .env
# macOS / Linux:
cp .env.example .env
# Generate credentials (keep the output private):
python3 -c 'import secrets; print("ADMIN_PASSWORD=" + secrets.token_urlsafe(24)); print("SECRET_KEY=" + secrets.token_hex(32))'
# Put both generated values in backend/.env, then set GEMINI_API_KEY if needed.
# Rotating SECRET_KEY invalidates existing login tokens; the seeded admin password
# is synchronized from ADMIN_PASSWORD at backend startup.

python -m uvicorn app.main:app --port 8000
```

Wait until you see `Application startup complete.` On first run, the backend automatically creates `backend/shopsense.db` and seeds categories, festivals, demo products, demand data, and admin login credentials. Interactive API docs are available at `http://localhost:8000/docs`.

### 2. Frontend Setup

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Wait until you see `Ready`.

### 3. Open the App

- **Customer Storefront & Chat**: http://localhost:3000
- **Admin Dashboard**: http://localhost:3000/admin

## Public Demo Link with Cloudflare Tunnel

To share a live public demo URL from your local machine:

1. Ensure both the backend (port `8000`) and frontend (port `3000`) are running.
2. Start a Cloudflare Tunnel pointing to the frontend:
   ```bash
   cloudflared tunnel --url http://localhost:3000
   ```
3. Open the printed `https://*.trycloudflare.com` URL. All frontend API calls and uploaded product photos route through the Next.js `/api-proxy` rewrite (`next.config.mjs`) to `http://127.0.0.1:8000`, so chat, image search, ordering, and admin login all work seamlessly over the single public URL.

## Team

- **Khudshiya Khathoon** (4PA24CS039)
- **Mariyam Rila M M** (4PA24CS044)
- **Mohammed Ishan** (4PA24CS050)
- **Mohammed Rizwan** (4PA24CS058)
- **Guided by**: Prof. Thameeza, Department of CSE, P. A. College of Engineering
