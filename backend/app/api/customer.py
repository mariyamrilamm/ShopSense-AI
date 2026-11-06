from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.models.models import CustomerPreference, WardrobeItem, User
from app.schemas.schemas import StyleDnaIn, StyleDnaOut, WardrobeItemCreate, WardrobeItemOut
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/customer", tags=["Customer Personalization"])

# ==================== STYLE DNA ====================
@router.get("/preferences", response_model=StyleDnaOut)
def get_preferences(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pref = db.query(CustomerPreference).filter(CustomerPreference.user_id == current_user.id).first()
    if not pref:
        # Create default empty preference record
        pref = CustomerPreference(
            user_id=current_user.id,
            preferred_colors=["Baby Pink", "Blush Pink", "Cream"],
            preferred_categories=["Dresses", "Ethnic Wear"],
            budget_min=500.0,
            budget_max=4000.0,
            favorite_occasions=["Birthdays", "Casual", "College"],
            style_tags=["Romantic", "Chic"],
            consent_granted=True
        )
        db.add(pref)
        db.commit()
        db.refresh(pref)
    return pref

@router.post("/preferences", response_model=StyleDnaOut)
def update_preferences(
    pref_in: StyleDnaIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    pref = db.query(CustomerPreference).filter(CustomerPreference.user_id == current_user.id).first()
    if not pref:
        pref = CustomerPreference(user_id=current_user.id)
        db.add(pref)

    pref.preferred_colors = pref_in.preferred_colors
    pref.preferred_categories = pref_in.preferred_categories
    pref.budget_min = pref_in.budget_min
    pref.budget_max = pref_in.budget_max
    pref.favorite_occasions = pref_in.favorite_occasions
    pref.style_tags = pref_in.style_tags
    pref.consent_granted = pref_in.consent_granted

    db.commit()
    db.refresh(pref)
    return pref

@router.delete("/preferences")
def delete_preferences(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Part 7 A & Part 13: Customers can view and delete their saved Style DNA preferences.
    """
    pref = db.query(CustomerPreference).filter(CustomerPreference.user_id == current_user.id).first()
    if pref:
        db.delete(pref)
        db.commit()
    return {"message": "Style DNA preferences successfully deleted."}

# ==================== DIGITAL WARDROBE ====================
@router.get("/wardrobe", response_model=List[WardrobeItemOut])
def get_wardrobe(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(WardrobeItem).filter(WardrobeItem.user_id == current_user.id).order_by(WardrobeItem.created_at.desc()).all()

@router.post("/wardrobe", response_model=WardrobeItemOut)
def add_wardrobe_item(
    item_in: WardrobeItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    item = WardrobeItem(
        user_id=current_user.id,
        item_name=item_in.item_name,
        category=item_in.category,
        color=item_in.color,
        image_url=item_in.image_url,
        tags=item_in.tags or [],
        notes=item_in.notes
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item

@router.delete("/wardrobe/{id}")
def delete_wardrobe_item(
    id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    item = db.query(WardrobeItem).filter(WardrobeItem.id == id, WardrobeItem.user_id == current_user.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Wardrobe item not found")
    db.delete(item)
    db.commit()
    return {"message": "Wardrobe item deleted"}
