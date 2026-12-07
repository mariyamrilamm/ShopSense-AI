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

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="ShopSense AI - Complete AI-Powered Fashion Shopping and Retail Intelligence Platform"
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins for local dev flexibility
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

@app.on_event("startup")
def startup_event():
    # 1. Create all 28 tables in database
    Base.metadata.create_all(bind=engine)
    # 2. Seed initial catalogue, festivals, analytics & admin user
    db = SessionLocal()
    try:
        seed_database(db)
        auto_sync_garment_files(db)
    finally:
        db.close()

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
