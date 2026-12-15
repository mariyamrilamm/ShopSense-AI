import re
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.models.models import User, Customer
from app.services.auth_service import (
    hash_customer_password,
    verify_customer_password,
    create_customer_access_token,
    get_current_customer,
)

router = APIRouter(prefix="/customer-auth", tags=["Customer Authentication"])

INDIAN_MOBILE_REGEX = re.compile(r"^[6-9]\d{9}$")
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 10


class CustomerSignupRequest(BaseModel):
    name: str
    phone: str
    password: str
    confirm_password: str


class CustomerSigninRequest(BaseModel):
    phone: str
    password: str


def _normalize_indian_phone(raw_phone: str) -> str:
    clean = re.sub(r"\s+", "", (raw_phone or "").strip())
    if not INDIAN_MOBILE_REGEX.match(clean):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.",
        )
    return clean


def _customer_out(customer: Customer) -> dict:
    display_name = customer.name or (customer.user.full_name if customer.user else "Customer")
    return {
        "id": customer.id,
        "name": display_name,
        "phone": customer.phone,
    }


@router.post("/signup")
def customer_signup(body: CustomerSignupRequest, db: Session = Depends(get_db)):
    name = (body.name or "").strip()
    if len(name) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter your full name.",
        )

    clean_phone = _normalize_indian_phone(body.phone)

    if not body.password or len(body.password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long.",
        )

    if body.password != body.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password and confirm password do not match.",
        )

    existing = (
        db.query(Customer)
        .filter(Customer.phone == clean_phone, Customer.password_hash.isnot(None))
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this phone number already exists. Please sign in.",
        )

    pwd_hash = hash_customer_password(body.password)

    # Create companion user record to satisfy foreign key constraints safely
    companion_email = f"cust_{clean_phone}@shopsense.local"
    existing_user = db.query(User).filter(User.email == companion_email).first()
    if existing_user:
        companion_email = f"cust_{clean_phone}_{int(datetime.utcnow().timestamp())}@shopsense.local"

    user = User(
        email=companion_email,
        hashed_password=pwd_hash,
        full_name=name,
        role="customer",
        is_active=True,
    )
    db.add(user)
    db.flush()

    customer = Customer(
        user_id=user.id,
        name=name,
        phone=clean_phone,
        password_hash=pwd_hash,
        failed_login_attempts=0,
        locked_until=None,
    )
    db.add(customer)
    db.commit()
    db.refresh(customer)

    access_token = create_customer_access_token(customer)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "customer": _customer_out(customer),
    }


@router.post("/signin")
def customer_signin(body: CustomerSigninRequest, db: Session = Depends(get_db)):
    clean_phone = _normalize_indian_phone(body.phone)

    if not body.password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter your password.",
        )

    customer = (
        db.query(Customer)
        .filter(Customer.phone == clean_phone, Customer.password_hash.isnot(None))
        .first()
    )
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No account found with this phone number. Please sign up first.",
        )

    now = datetime.utcnow()
    if customer.locked_until and now < customer.locked_until:
        remaining_seconds = int((customer.locked_until - now).total_seconds())
        remaining_mins = max(1, (remaining_seconds + 59) // 60)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many wrong password attempts. This number is blocked for 10 minutes. Try again in {remaining_mins} minute(s).",
        )

    # Reset expired lockout before checking password
    if customer.locked_until and now >= customer.locked_until:
        customer.failed_login_attempts = 0
        customer.locked_until = None

    if not verify_customer_password(body.password, customer.password_hash):
        attempts = (customer.failed_login_attempts or 0) + 1
        customer.failed_login_attempts = attempts
        if attempts >= MAX_FAILED_ATTEMPTS:
            customer.locked_until = now + timedelta(minutes=LOCKOUT_MINUTES)
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many wrong password attempts. This number is blocked for 10 minutes.",
            )
        db.commit()
        remaining = MAX_FAILED_ATTEMPTS - attempts
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Incorrect password. {remaining} attempt(s) left before a 10-minute block.",
        )

    customer.failed_login_attempts = 0
    customer.locked_until = None
    db.commit()
    db.refresh(customer)

    access_token = create_customer_access_token(customer)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "customer": _customer_out(customer),
    }


@router.get("/me")
def get_customer_me(current_customer: Customer = Depends(get_current_customer)):
    return _customer_out(current_customer)


@router.post("/logout")
def customer_logout():
    return {"success": True, "message": "Logged out successfully"}
