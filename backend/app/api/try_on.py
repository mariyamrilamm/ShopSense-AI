from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.models.models import TryOnSession, User
from app.schemas.schemas import TryOnResponse
from app.services.auth_service import get_optional_current_user, get_current_user
from app.services.try_on_service import VirtualTryOnService

router = APIRouter(prefix="/try-on", tags=["Virtual Try-On"])

@router.post("", response_model=TryOnResponse)
async def create_try_on(
    product_id: int = Form(...),
    consent_given: bool = Form(...),
    color_preference: Optional[str] = Form(None),
    photo: UploadFile = File(...),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    """
    Part 4: Virtual Try-On
    Workflow:
    1. Select product
    2. Upload photograph
    3. User consent verification
    4. Validation of format/size
    5. Virtual try-on processing
    6. Return preview and styling advice
    """
    if not consent_given:
        raise HTTPException(
            status_code=400,
            detail="User consent is required before processing personal photographs."
        )

    user_id = current_user.id if current_user else None
    result = await VirtualTryOnService.process_try_on(
        db=db,
        user_id=user_id,
        product_id=product_id,
        photo_file=photo,
        consent_given=consent_given,
        color_preference=color_preference
    )
    return result

@router.get("/{id}", response_model=TryOnResponse)
def get_try_on_session(id: int, db: Session = Depends(get_db)):
    session = db.query(TryOnSession).filter(TryOnSession.id == id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Try-on session not found")

    prod = session.product
    return {
        "session_id": session.id,
        "product_id": session.product_id,
        "product_name": prod.name if prod else "Fashion Item",
        "user_image_url": session.user_image_url,
        "result_image_url": session.result_image_url,
        "status": session.status,
        "is_simulated": True,
        "notice": "Visual approximation generated for silhouette and styling guidance.",
        "styling_tips": [
            f"The '{prod.name if prod else 'outfit'}' provides balanced proportion.",
            "Visual Approximation Notice: Rendered output provides a realistic styling reference."
        ]
    }

@router.delete("/{id}")
def delete_try_on_session(
    id: int,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    """
    Part 4 & Part 13: Privacy control — customers can permanently delete uploaded photos.
    """
    user_id = current_user.id if current_user else None
    success = VirtualTryOnService.delete_session(db, session_id=id, user_id=user_id)
    if not success:
        raise HTTPException(status_code=404, detail="Session not found or already deleted")
    return {"message": "Try-on session and uploaded photograph permanently deleted."}
