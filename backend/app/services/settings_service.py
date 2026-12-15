import datetime
from typing import Optional
from sqlalchemy.orm import Session
from app.models.models import AppSetting

DEFAULT_SETTINGS = {
    "owner_contact_email": "kudshiyakathooon@gmail.com",
    "delivery_min_days": "1",
    "delivery_max_days": "2",
    "delivery_estimate": "1 to 2 days",
    "return_window_days": "7",
    "pickup_days": "2",
    "shop_name": "ShopSense AI Boutique",
    "shop_address": "12 MG Road, Indiranagar, Bengaluru, Karnataka 560038",
    "shop_phone": "+91 98765 43210",
    "gst_number": "",
    "delivery_charge": "0",
}


def format_delivery_estimate(min_days: int, max_days: int) -> str:
    """Format delivery days range into a human-readable string."""
    if min_days == max_days:
        return "1 day" if min_days == 1 else f"{min_days} days"
    return f"{min_days} to {max_days} days"


def _parse_days(raw: Optional[str], fallback: int) -> int:
    try:
        val = int(str(raw).strip())
        return val if val >= 1 else fallback
    except Exception:
        return fallback


def get_delivery_settings(db: Session) -> dict:
    """Return configured delivery min/max days and formatted estimate."""
    min_days = _parse_days(get_setting(db, "delivery_min_days", "1"), 1)
    max_days = _parse_days(get_setting(db, "delivery_max_days", "2"), 2)
    if max_days < min_days:
        max_days = min_days
    return {
        "delivery_min_days": min_days,
        "delivery_max_days": max_days,
        "delivery_estimate": format_delivery_estimate(min_days, max_days),
    }


def set_delivery_settings(db: Session, min_days: int, max_days: int) -> dict:
    """Persist delivery min/max days and formatted estimate in app_settings."""
    estimate = format_delivery_estimate(min_days, max_days)
    set_setting(db, "delivery_min_days", str(min_days))
    set_setting(db, "delivery_max_days", str(max_days))
    set_setting(db, "delivery_estimate", estimate)
    return {
        "delivery_min_days": min_days,
        "delivery_max_days": max_days,
        "delivery_estimate": estimate,
    }


def get_return_settings(db: Session) -> dict:
    """Return configured return window days and pickup days."""
    return {
        "return_window_days": _parse_days(get_setting(db, "return_window_days", "7"), 7),
        "pickup_days": _parse_days(get_setting(db, "pickup_days", "2"), 2),
    }


def set_return_settings(db: Session, return_window_days: int, pickup_days: int) -> dict:
    """Persist return window days and pickup days in app_settings."""
    set_setting(db, "return_window_days", str(return_window_days))
    set_setting(db, "pickup_days", str(pickup_days))
    return {
        "return_window_days": return_window_days,
        "pickup_days": pickup_days,
    }


def _parse_nonneg_float(raw: Optional[str], fallback: float = 0.0) -> float:
    try:
        val = float(str(raw).strip())
        return round(val, 2) if val >= 0 else fallback
    except Exception:
        return fallback


def get_shop_settings(db: Session) -> dict:
    """Return shop profile and delivery charge settings."""
    return {
        "shop_name": get_setting(db, "shop_name", DEFAULT_SETTINGS["shop_name"]),
        "shop_address": get_setting(db, "shop_address", DEFAULT_SETTINGS["shop_address"]),
        "shop_phone": get_setting(db, "shop_phone", DEFAULT_SETTINGS["shop_phone"]),
        "gst_number": get_setting(db, "gst_number", ""),
        "delivery_charge": _parse_nonneg_float(get_setting(db, "delivery_charge", "0"), 0.0),
    }


def set_shop_settings(
    db: Session,
    shop_name: Optional[str] = None,
    shop_address: Optional[str] = None,
    shop_phone: Optional[str] = None,
    gst_number: Optional[str] = None,
    delivery_charge: Optional[float] = None,
) -> dict:
    """Persist shop profile and delivery charge settings in app_settings."""
    if shop_name is not None:
        set_setting(db, "shop_name", shop_name.strip() or DEFAULT_SETTINGS["shop_name"])
    if shop_address is not None:
        set_setting(db, "shop_address", shop_address.strip())
    if shop_phone is not None:
        set_setting(db, "shop_phone", shop_phone.strip())
    if gst_number is not None:
        set_setting(db, "gst_number", gst_number.strip())
    if delivery_charge is not None:
        set_setting(db, "delivery_charge", str(round(max(0.0, float(delivery_charge)), 2)))
    return get_shop_settings(db)

def get_setting(db: Session, key: str, default: Optional[str] = None) -> str:
    try:
        setting = db.query(AppSetting).filter(AppSetting.key == key).first()
        if setting and setting.value:
            return setting.value
    except Exception:
        pass
    return DEFAULT_SETTINGS.get(key, default or "")

def set_setting(db: Session, key: str, value: str) -> str:
    setting = db.query(AppSetting).filter(AppSetting.key == key).first()
    if setting:
        setting.value = value
        setting.updated_at = datetime.datetime.utcnow()
    else:
        setting = AppSetting(key=key, value=value)
        db.add(setting)
    db.commit()
    db.refresh(setting)
    return setting.value
