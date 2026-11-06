from typing import List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.models.models import Festival, Product, User, AdminAction
from app.schemas.schemas import FestivalOut
from app.services.auth_service import get_current_admin_user
from app.agents.tools import search_products
from app.api.products import format_product_out

router = APIRouter(prefix="/festivals", tags=["Festivals"])

@router.get("", response_model=List[FestivalOut])
@router.get("/upcoming", response_model=List[FestivalOut])
def get_upcoming_festivals(db: Session = Depends(get_db)):
    festivals = db.query(Festival).filter(Festival.is_active == True).order_by(Festival.start_date.asc()).all()
    results = []

    for f in festivals:
        # Match featured products based on festival suggested styles and colors
        featured = []
        for style in (f.suggested_styles or []):
            cat_slug = "ethnic-wear" if "ethnic" in style.lower() or "lehenga" in style.lower() or "saree" in style.lower() else "kurtas"
            matched = search_products(db, category=cat_slug, in_stock_only=True)
            for m in matched:
                if m not in featured:
                    featured.append(m)

        if not featured:
            featured = search_products(db, in_stock_only=True)[:3]

        results.append(FestivalOut(
            id=f.id,
            name=f.name,
            slug=f.slug,
            description=f.description,
            start_date=f.start_date,
            end_date=f.end_date,
            region=f.region,
            suggested_colors=f.suggested_colors or [],
            suggested_styles=f.suggested_styles or [],
            image_url=f.image_url,
            is_active=f.is_active,
            featured_products=[format_product_out(p) for p in featured[:4]]
        ))

    return results

@router.put("/{id}")
def update_festival(
    id: int,
    start_date: datetime,
    end_date: datetime,
    region: str,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db)
):
    fest = db.query(Festival).filter(Festival.id == id).first()
    if not fest:
        raise HTTPException(status_code=404, detail="Festival not found")

    fest.start_date = start_date
    fest.end_date = end_date
    fest.region = region

    db.add(AdminAction(
        admin_id=current_admin.id,
        action_type="FESTIVAL_UPDATED",
        target_entity="festival",
        target_id=fest.id,
        details={"name": fest.name, "start_date": str(start_date), "end_date": str(end_date)}
    ))

    db.commit()
    return {"message": f"Festival '{fest.name}' updated successfully"}
