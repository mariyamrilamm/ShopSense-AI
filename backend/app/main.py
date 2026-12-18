import asyncio
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.config import settings
from app.database.connection import engine, Base, SessionLocal
from app.services.seed_data import seed_database
from app.api.products import auto_sync_garment_files

# Routers
from app.api.auth import router as auth_router
from app.api.products import router as products_router
from app.api.shopping import router as shopping_router
from app.api.try_on import router as try_on_router
from app.api.festivals import router as festivals_router
from app.api.customer import router as customer_router
from app.api.admin import router as admin_router
from app.api.chat_orders import router as chat_orders_router
from app.api.customer_auth import router as customer_auth_router
from app.api.offers import router as offers_router

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="ShopSense AI - Complete AI-Powered Fashion Shopping and Retail Intelligence Platform"
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static Uploads directory for images
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Static Garments directory for clean try-on garment images
_proj_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
_garments_dir = os.path.join(_proj_root, "frontend", "public", "garments")
if not os.path.exists(_garments_dir):
    _garments_dir = os.path.join(_proj_root, "public", "garments")
os.makedirs(_garments_dir, exist_ok=True)
app.mount("/garments", StaticFiles(directory=_garments_dir), name="garments")

# Include Routers
app.include_router(auth_router)
app.include_router(products_router)
app.include_router(shopping_router)
app.include_router(try_on_router)
app.include_router(festivals_router)
app.include_router(customer_router)
app.include_router(admin_router)
app.include_router(chat_orders_router)
app.include_router(customer_auth_router)
app.include_router(offers_router)

@app.on_event("startup")
def startup_event():
    # 1. Create all tables in database & run idempotent Phase 1 + Phase 2 migrations
    from scripts.migrate_phase1 import run_phase1_migration
    from scripts.migrate_phase2 import run_phase2_migration
    run_phase1_migration()
    run_phase2_migration()
    Base.metadata.create_all(bind=engine)
    # 2. Safely add new columns to existing tables if missing (preserves all existing data)
    from sqlalchemy import inspect, text
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    with engine.begin() as conn:
        if "products" in tables:
            prod_cols = {col["name"] for col in inspector.get_columns("products")}
            if "floor_price" not in prod_cols:
                conn.execute(text("ALTER TABLE products ADD COLUMN floor_price FLOAT"))
        if "orders" in tables:
            order_cols = {col["name"] for col in inspector.get_columns("orders")}
            if "invoice_number" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN invoice_number VARCHAR(100)"))
            if "delivery_charge" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN delivery_charge FLOAT DEFAULT 0.0"))
            if "delivery_min_days" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN delivery_min_days INTEGER"))
            if "delivery_max_days" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN delivery_max_days INTEGER"))
            if "delivery_estimate" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN delivery_estimate VARCHAR(100)"))
            if "courier_name" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN courier_name VARCHAR(100)"))
            if "tracking_id" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN tracking_id VARCHAR(100)"))
            if "confirmed_at" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN confirmed_at DATETIME"))
            if "packed_at" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN packed_at DATETIME"))
            if "shipped_at" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN shipped_at DATETIME"))
            if "delivered_at" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN delivered_at DATETIME"))
            if "cancelled_at" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN cancelled_at DATETIME"))
        if "returns" in tables:
            ret_cols = {col["name"] for col in inspector.get_columns("returns")}
            if "customer_id" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN customer_id INTEGER"))
            if "request_type" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN request_type VARCHAR(20) DEFAULT 'return'"))
            if "photo_url" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN photo_url VARCHAR(500)"))
            if "replacement_product_id" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN replacement_product_id INTEGER"))
            if "replacement_variant_id" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN replacement_variant_id INTEGER"))
            if "replacement_order_id" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN replacement_order_id INTEGER"))
            if "delivery_person" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN delivery_person VARCHAR(150)"))
            if "rejection_reason" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN rejection_reason VARCHAR(255)"))
            if "updated_at" not in ret_cols:
                conn.execute(text("ALTER TABLE returns ADD COLUMN updated_at DATETIME"))
        if "customers" in tables:
            cust_cols = {col["name"] for col in inspector.get_columns("customers")}
            if "name" not in cust_cols:
                conn.execute(text("ALTER TABLE customers ADD COLUMN name VARCHAR(255)"))
            if "password_hash" not in cust_cols:
                conn.execute(text("ALTER TABLE customers ADD COLUMN password_hash VARCHAR(255)"))
            if "failed_login_attempts" not in cust_cols:
                conn.execute(text("ALTER TABLE customers ADD COLUMN failed_login_attempts INTEGER DEFAULT 0"))
            if "locked_until" not in cust_cols:
                conn.execute(text("ALTER TABLE customers ADD COLUMN locked_until DATETIME"))
            if "updated_at" not in cust_cols:
                conn.execute(text("ALTER TABLE customers ADD COLUMN updated_at DATETIME"))
        if "wishlists" in tables:
            wishlist_cols = {col["name"] for col in inspector.get_columns("wishlists")}
            if "guest_id" not in wishlist_cols:
                conn.execute(text("ALTER TABLE wishlists ADD COLUMN guest_id VARCHAR(100)"))
        if "carts" in tables:
            cart_cols = {col["name"] for col in inspector.get_columns("carts")}
            if "guest_id" not in cart_cols:
                conn.execute(text("ALTER TABLE carts ADD COLUMN guest_id VARCHAR(100)"))
        if "conversations" in tables:
            conv_cols = {col["name"] for col in inspector.get_columns("conversations")}
            if "customer_id" not in conv_cols:
                conn.execute(text("ALTER TABLE conversations ADD COLUMN customer_id INTEGER"))
    # 3. Seed initial catalogue, festivals, analytics & admin user
    db = SessionLocal()
    try:
        seed_database(db)
        auto_sync_garment_files(db)
        # Ensure default delivery and return settings rows exist without overwriting saved values
        from app.models.models import AppSetting
        from app.services.settings_service import set_delivery_settings, set_return_settings
        has_min = db.query(AppSetting).filter(AppSetting.key == "delivery_min_days").first()
        has_max = db.query(AppSetting).filter(AppSetting.key == "delivery_max_days").first()
        if not has_min or not has_max:
            set_delivery_settings(db, 1, 2)
        has_ret_win = db.query(AppSetting).filter(AppSetting.key == "return_window_days").first()
        has_pickup = db.query(AppSetting).filter(AppSetting.key == "pickup_days").first()
        if not has_ret_win or not has_pickup:
            set_return_settings(db, 7, 2)
        # Backfill permanent invoice numbers for any existing orders without modifying other data
        from app.models.models import Order
        orders_missing_inv = db.query(Order).filter(Order.invoice_number == None).all()
        if orders_missing_inv:
            for ord_row in orders_missing_inv:
                ord_row.invoice_number = f"SSAI-INV-{ord_row.id:06d}"
            db.commit()
    finally:
        db.close()

    # 4. Start proactive stock-out background scheduler when running in an async loop
    global _stockout_task
    try:
        loop = asyncio.get_running_loop()
        if _stockout_task is None or _stockout_task.done():
            _stockout_task = loop.create_task(_stockout_scheduler_loop())
    except RuntimeError:
        pass


_stockout_task = None


async def _stockout_scheduler_loop():
    from app.services.proactive_service import run_stockout_check
    interval = max(30, int(getattr(settings, "STOCKOUT_CHECK_INTERVAL_SECONDS", 300) or 300))
    while True:
        try:
            db_bg = SessionLocal()
            try:
                run_stockout_check(db_bg)
            finally:
                db_bg.close()
        except Exception as exc:
            print(f"[Stockout Scheduler Warning]: {exc}")
        await asyncio.sleep(interval)

@app.get("/")
def root():
    return {
        "status": "online",
        "platform": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "docs_url": "/docs",
        "description": "Retail Intelligence & AI-Powered Fashion E-Commerce"
    }

@app.get("/health")
def get_health():
    return {
        "backend": "online",
        "gemini_ready": bool(settings.GEMINI_API_KEY),
        "model": settings.GEMINI_MODEL
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
