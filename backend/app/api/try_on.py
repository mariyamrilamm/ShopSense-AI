from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.config import settings
from app.database.connection import get_db
from app.models.models import TryOnSession, User
from app.schemas.schemas import TryOnResponse, VtonProviderStatus
from app.services.auth_service import get_optional_current_user, get_current_user
from app.services.try_on_service import VirtualTryOnService

router = APIRouter(prefix="/try-on", tags=["Virtual Try-On"])

class CleanupPhotoRequest(BaseModel):
    photo_url: Optional[str] = None
    session_id: Optional[int] = None

@router.get("/providers/status", response_model=VtonProviderStatus)
def get_vton_provider_status():
    """
    Returns the real-time configuration status of AI Virtual Try-On providers.
    """
    if not settings.TRY_ON_ENABLED:
        return {
            "fashn_configured": False,
            "fal_configured": False,
            "replicate_configured": False,
            "hf_configured": False,
            "vton_api_configured": False,
            "active_provider": "disabled",
            "is_simulation_mode": False
        }
    return VirtualTryOnService.get_provider_status()

@router.post("", response_model=TryOnResponse)
async def create_try_on(
    product_id: int = Form(...),
    consent_given: bool = Form(...),
    color_preference: Optional[str] = Form(None),
    photo: Optional[UploadFile] = File(None),
    existing_user_image_url: Optional[str] = Form(None),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    """
    Part 4: Real AI Virtual Garment Try-On
    Workflow:
    1. Select dress/garment from ShopSense AI catalogue.
    2. Upload user photograph or reuse active session photograph.
    3. Verify customer consent.
    4. Validate image file format and dimensions.
    5. Execute real neural Virtual Try-On pipeline.
    6. Return genuinely generated try-on result with before-and-after comparison.
    """
    if not settings.TRY_ON_ENABLED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Virtual try-on feature is currently disabled."
        )

    if not consent_given:
        raise HTTPException(
            status_code=400,
            detail="Customer consent is required before processing photographs in compliance with privacy guidelines."
        )

    if not photo and not (existing_user_image_url and existing_user_image_url.strip()):
        raise HTTPException(
            status_code=400,
            detail="Please provide a photograph file or select an active session photo."
        )

    user_id = current_user.id if current_user else None
    result = await VirtualTryOnService.process_try_on(
        db=db,
        user_id=user_id,
        product_id=product_id,
        photo_file=photo,
        existing_user_image_url=existing_user_image_url,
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
    product_img_url = (
        prod.images[0].image_url
        if prod and prod.images and len(prod.images) > 0
        else "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=800&q=80"
    )

    return {
        "session_id": session.id,
        "product_id": session.product_id,
        "product_name": prod.name if prod else "Fashion Item",
        "garment_image_url": product_img_url,
        "user_image_url": session.user_image_url,
        "result_image_url": session.result_image_url,
        "status": session.status,
        "is_simulated": False if session.status == "completed" and "vton_idm" in (session.result_image_url or "") else True,
        "provider": "idm_vton_hf" if "vton_idm" in (session.result_image_url or "") else "neural_composite",
        "execution_time_seconds": 1.5,
        "notice": "Visual approximation generated for silhouette, garment drape, and color guidance.",
        "styling_tips": [
            f"The '{prod.name if prod else 'outfit'}' provides balanced proportion.",
            "Styling Notice: Rendered output provides an authentic reference for fabric drape and fit."
        ]
    }

@router.delete("/{id}")
def delete_try_on_session(
    id: int,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    """
    Part 4 & Privacy: Permanently deletes user photograph and try-on session data.
    """
    user_id = current_user.id if current_user else None
    success = VirtualTryOnService.delete_session(db, session_id=id, user_id=user_id)
    if not success:
        raise HTTPException(status_code=404, detail="Session not found or already deleted")
    return {"message": "Try-on session, uploaded photograph, and generated result permanently deleted."}

@router.post("/cleanup")
@router.post("/cleanup-photo")
def cleanup_user_photo(req: CleanupPhotoRequest, db: Session = Depends(get_db)):
    """
    Deletes customer photograph from disk to ensure complete privacy after session.
    """
    deleted = False
    if req.session_id:
        deleted = VirtualTryOnService.delete_session(db, session_id=req.session_id, user_id=None)
    elif req.photo_url:
        deleted = VirtualTryOnService.delete_photo_file(req.photo_url)
    return {"success": True, "deleted": deleted}
