import re
from datetime import datetime
from typing import Optional, Tuple
from fastapi import HTTPException
from sqlalchemy import update, or_
from sqlalchemy.orm import Session
from app.models.models import Inventory, Offer

UPI_REGEX = re.compile(r"^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$")


def atomic_reserve_stock(db: Session, variant_id: int, qty: int) -> bool:
    """
    Atomically decrement available_stock and total_stock only if sufficient stock exists.
    Never allows negative stock.
    """
    if qty <= 0:
        return False
    stmt = (
        update(Inventory)
        .where(
            Inventory.variant_id == variant_id,
            Inventory.available_stock >= qty,
            Inventory.total_stock >= qty,
        )
        .values(
            available_stock=Inventory.available_stock - qty,
            total_stock=Inventory.total_stock - qty,
        )
    )
    res = db.execute(stmt)
    return res.rowcount == 1


def atomic_restore_stock(db: Session, variant_id: int, qty: int) -> None:
    """Atomically restore stock on order cancellation or non-damaged return pickup."""
    if qty <= 0 or not variant_id:
        return
    stmt = (
        update(Inventory)
        .where(Inventory.variant_id == variant_id)
        .values(
            available_stock=Inventory.available_stock + qty,
            total_stock=Inventory.total_stock + qty,
        )
    )
    db.execute(stmt)


def sanitize_refund_destination(raw_dest: Optional[str]) -> str:
    """
    Accepts a UPI ID (user@bank) or masks any bank account number to 'Bank ****1234'.
    Never stores full bank account numbers.
    """
    clean = (raw_dest or "").strip()
    if not clean:
        raise HTTPException(
            status_code=400,
            detail="Please provide a UPI ID (e.g. name@upi) or last 4 digits of your bank account for COD refund.",
        )
    if "@" in clean:
        if not UPI_REGEX.match(clean):
            raise HTTPException(status_code=400, detail="Invalid UPI ID format (expected e.g. name@okaxis).")
        return clean[:120]

    digits = re.sub(r"\D", "", clean)
    if len(digits) < 4:
        raise HTTPException(
            status_code=400,
            detail="Please provide a valid UPI ID or at least the last 4 digits of your bank account.",
        )
    return f"Bank ****{digits[-4:]}"


def validate_and_compute_coupon(db: Session, code: str, subtotal: float) -> Tuple[Offer, float]:
    """Validate an offer/coupon code on the server and return (Offer, discount_amount)."""
    clean_code = (code or "").strip().upper()
    if not clean_code:
        raise HTTPException(status_code=400, detail="Coupon code cannot be empty.")

    offer = db.query(Offer).filter(Offer.code == clean_code).first()
    if not offer or not offer.is_active:
        raise HTTPException(status_code=400, detail=f"Coupon '{clean_code}' is invalid or inactive.")

    now = datetime.utcnow()
    if offer.valid_from and now < offer.valid_from:
        raise HTTPException(status_code=400, detail=f"Coupon '{clean_code}' is not active yet.")
    if offer.valid_until and now > offer.valid_until:
        raise HTTPException(status_code=400, detail=f"Coupon '{clean_code}' has expired.")
    if offer.usage_limit is not None and offer.used_count >= offer.usage_limit:
        raise HTTPException(status_code=400, detail=f"Coupon '{clean_code}' usage limit has been reached.")
    if subtotal < (offer.min_order_amount or 0.0):
        raise HTTPException(
            status_code=400,
            detail=f"Minimum order of ₹{int(offer.min_order_amount)} required for '{clean_code}'.",
        )

    if (offer.discount_type or "percent").lower() == "flat":
        discount = float(offer.discount_value or 0.0)
    else:
        discount = float(subtotal) * (float(offer.discount_value or 0.0) / 100.0)
        if offer.max_discount is not None and offer.max_discount > 0:
            discount = min(discount, float(offer.max_discount))

    discount = round(min(max(0.0, discount), float(subtotal)), 2)
    return offer, discount


def atomic_increment_coupon_usage(db: Session, offer_id: int) -> bool:
    """Increment used_count atomically inside the order transaction."""
    stmt = (
        update(Offer)
        .where(
            Offer.id == offer_id,
            or_(Offer.usage_limit.is_(None), Offer.used_count < Offer.usage_limit),
        )
        .values(used_count=Offer.used_count + 1)
    )
    res = db.execute(stmt)
    if res.rowcount == 1:
        from app.models.models import NegotiationLog
        offer_obj = db.query(Offer).filter(Offer.id == offer_id).first()
        if offer_obj:
            db.query(NegotiationLog).filter(NegotiationLog.coupon_code == offer_obj.code).update(
                {"status": "accepted"}, synchronize_session=False
            )
        return True
    return False
