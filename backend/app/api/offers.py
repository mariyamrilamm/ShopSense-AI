from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.models.models import Offer, User
from app.services.auth_service import get_current_admin_user
from app.services.commerce_service import validate_and_compute_coupon

router = APIRouter(tags=["Offers & Coupons"])


class OfferCreateIn(BaseModel):
    code: str
    title: str
    description: Optional[str] = None
    discount_type: str = "percent"  # percent | flat
    discount_value: float
    min_order_amount: float = 0.0
    max_discount: Optional[float] = None
    valid_from: Optional[str] = None
    valid_until: Optional[str] = None
    usage_limit: Optional[int] = None
    is_active: bool = True
    product_id: Optional[int] = None
    category_id: Optional[int] = None
    festival_tag: Optional[str] = None


class OfferUpdateIn(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    discount_type: Optional[str] = None
    discount_value: Optional[float] = None
    min_order_amount: Optional[float] = None
    max_discount: Optional[float] = None
    valid_from: Optional[str] = None
    valid_until: Optional[str] = None
    usage_limit: Optional[int] = None
    is_active: Optional[bool] = None
    product_id: Optional[int] = None
    category_id: Optional[int] = None
    festival_tag: Optional[str] = None


class CouponValidateIn(BaseModel):
    code: str
    subtotal: float


def _parse_dt(raw: Optional[str], end_of_day: bool = False) -> Optional[datetime]:
    if not raw or not raw.strip():
        return None
    s = raw.strip()
    try:
        if len(s) == 10:
            dt = datetime.strptime(s, "%Y-%m-%d")
            return dt.replace(hour=23, minute=59, second=59) if end_of_day else dt
        return datetime.fromisoformat(s.replace("Z", "+00:00")).replace(tzinfo=None)
    except Exception:
        raise HTTPException(status_code=400, detail=f"Invalid date format '{raw}'. Expected YYYY-MM-DD.")


def _offer_out(o: Offer) -> dict:
    return {
        "id": o.id,
        "code": o.code,
        "title": o.title,
        "description": o.description,
        "discount_type": o.discount_type,
        "discount_value": o.discount_value,
        "min_order_amount": o.min_order_amount,
        "max_discount": o.max_discount,
        "valid_from": o.valid_from.strftime("%Y-%m-%d") if o.valid_from else None,
        "valid_until": o.valid_until.strftime("%Y-%m-%d") if o.valid_until else None,
        "usage_limit": o.usage_limit,
        "used_count": o.used_count,
        "is_active": o.is_active,
        "product_id": o.product_id,
        "product_name": o.product.name if o.product else None,
        "category_id": o.category_id,
        "category_name": o.category.name if o.category else None,
        "festival_tag": o.festival_tag,
        "created_at": o.created_at.strftime("%Y-%m-%dT%H:%M:%SZ") if o.created_at else None,
    }


def _validate_offer_rules(
    discount_type: str,
    discount_value: float,
    min_order_amount: float,
    max_discount: Optional[float],
):
    if discount_type not in ("percent", "flat"):
        raise HTTPException(status_code=400, detail="discount_type must be 'percent' or 'flat'.")
    if discount_value <= 0:
        raise HTTPException(status_code=400, detail="Discount value must be greater than 0.")
    if discount_type == "flat":
        if min_order_amount <= 0 or discount_value > (min_order_amount * 0.10) + 1e-9:
            raise HTTPException(
                status_code=400,
                detail="Flat discount cannot exceed 10% of the minimum order amount (e.g. ₹200 max for ₹2,000 min order).",
            )
    else:
        if discount_value > 90:
            raise HTTPException(status_code=400, detail="Percentage discount cannot exceed 90%.")
        if max_discount is None or max_discount <= 0:
            raise HTTPException(
                status_code=400,
                detail="Percentage discount must have max_discount greater than 0.",
            )


def get_active_offers_list(db: Session, limit: int = 3) -> list:
    """Return active, in-window, under-limit offers from DB: festival offers first, then best remaining (max 3)."""
    now = datetime.utcnow()
    offers = (
        db.query(Offer)
        .filter(
            Offer.is_active == True,
            ~Offer.code.like("BARGAIN%"),
            or_(Offer.valid_from.is_(None), Offer.valid_from <= now),
            or_(Offer.valid_until.is_(None), Offer.valid_until >= now),
        )
        .order_by(Offer.id.desc())
        .all()
    )
    active = [
        _offer_out(o)
        for o in offers
        if o.usage_limit is None or o.used_count < o.usage_limit
    ]
    # Festival offers first, then percentage offers (highest % first), then at most one flat offer
    active.sort(
        key=lambda item: (
            0 if item.get("festival_tag") else 1,
            0 if item.get("discount_type") == "percent" else 1,
            -(float(item.get("discount_value") or 0.0)),
            -item["id"],
        )
    )
    return active[:limit] if limit and limit > 0 else active


@router.get("/offers/active")
def get_active_offers(db: Session = Depends(get_db)):
    """Public: return currently active offers within their validity window (max 3)."""
    return {"offers": get_active_offers_list(db, limit=3)}


@router.post("/offers/validate")
def validate_coupon(body: CouponValidateIn, db: Session = Depends(get_db)):
    """Validate a coupon code on the server and return the computed discount."""
    if body.subtotal < 0:
        raise HTTPException(status_code=400, detail="Subtotal cannot be negative.")
    offer, discount = validate_and_compute_coupon(db, body.code, body.subtotal)
    return {
        "valid": True,
        "code": offer.code,
        "title": offer.title,
        "discount_type": offer.discount_type,
        "discount_value": offer.discount_value,
        "discount_amount": discount,
        "final_subtotal": round(max(0.0, body.subtotal - discount), 2),
    }


@router.get("/admin/offers")
def admin_list_offers(
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db),
):
    offers = db.query(Offer).order_by(Offer.created_at.desc()).all()
    return {"offers": [_offer_out(o) for o in offers]}


@router.post("/admin/offers")
def admin_create_offer(
    body: OfferCreateIn,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db),
):
    clean_code = (body.code or "").strip().upper()
    if len(clean_code) < 3:
        raise HTTPException(status_code=400, detail="Coupon code must be at least 3 characters.")
    if db.query(Offer).filter(Offer.code == clean_code).first():
        raise HTTPException(status_code=400, detail=f"Coupon code '{clean_code}' already exists.")
    min_amt = max(0.0, float(body.min_order_amount or 0.0))
    max_disc = float(body.max_discount) if body.max_discount and body.max_discount > 0 else None
    _validate_offer_rules(body.discount_type, float(body.discount_value), min_amt, max_disc)

    vf = _parse_dt(body.valid_from, end_of_day=False)
    vu = _parse_dt(body.valid_until, end_of_day=True)
    if vf and vu and vu < vf:
        raise HTTPException(status_code=400, detail="valid_until must be on or after valid_from.")

    offer = Offer(
        code=clean_code,
        title=(body.title or clean_code).strip(),
        description=(body.description or "").strip() or None,
        discount_type=body.discount_type,
        discount_value=float(body.discount_value),
        min_order_amount=min_amt,
        max_discount=max_disc,
        valid_from=vf,
        valid_until=vu,
        usage_limit=body.usage_limit if body.usage_limit and body.usage_limit > 0 else None,
        used_count=0,
        is_active=bool(body.is_active),
        product_id=body.product_id,
        category_id=body.category_id,
        festival_tag=(body.festival_tag or "").strip() or None,
    )
    db.add(offer)
    db.commit()
    db.refresh(offer)
    return {"success": True, "offer": _offer_out(offer)}


@router.put("/admin/offers/{offer_id}")
def admin_update_offer(
    offer_id: int,
    body: OfferUpdateIn,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db),
):
    offer = db.query(Offer).filter(Offer.id == offer_id).first()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found.")

    if body.title is not None:
        offer.title = body.title.strip() or offer.title
    if body.description is not None:
        offer.description = body.description.strip() or None
    if body.discount_type is not None:
        if body.discount_type not in ("percent", "flat"):
            raise HTTPException(status_code=400, detail="discount_type must be 'percent' or 'flat'.")
        offer.discount_type = body.discount_type
    if body.discount_value is not None:
        if body.discount_value <= 0:
            raise HTTPException(status_code=400, detail="Discount value must be greater than 0.")
        offer.discount_value = float(body.discount_value)
    if body.min_order_amount is not None:
        offer.min_order_amount = max(0.0, float(body.min_order_amount))
    if body.max_discount is not None:
        offer.max_discount = float(body.max_discount) if body.max_discount > 0 else None
    if body.valid_from is not None:
        offer.valid_from = _parse_dt(body.valid_from, end_of_day=False)
    if body.valid_until is not None:
        offer.valid_until = _parse_dt(body.valid_until, end_of_day=True)
    if body.usage_limit is not None:
        offer.usage_limit = body.usage_limit if body.usage_limit > 0 else None
    if body.is_active is not None:
        offer.is_active = bool(body.is_active)
    if body.product_id is not None:
        offer.product_id = body.product_id or None
    if body.category_id is not None:
        offer.category_id = body.category_id or None
    if body.festival_tag is not None:
        offer.festival_tag = body.festival_tag.strip() or None

    # Enforce 10% flat rule and percent max_discount rule when active or editing discount fields
    editing_discount = any(
        v is not None
        for v in (body.discount_type, body.discount_value, body.min_order_amount, body.max_discount)
    )
    if offer.is_active or editing_discount:
        _validate_offer_rules(
            offer.discount_type,
            float(offer.discount_value),
            float(offer.min_order_amount or 0.0),
            offer.max_discount,
        )

    db.commit()
    db.refresh(offer)
    return {"success": True, "offer": _offer_out(offer)}


@router.delete("/admin/offers/{offer_id}")
def admin_delete_offer(
    offer_id: int,
    current_admin: User = Depends(get_current_admin_user),
    db: Session = Depends(get_db),
):
    offer = db.query(Offer).filter(Offer.id == offer_id).first()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found.")
    db.delete(offer)
    db.commit()
    return {"success": True}
