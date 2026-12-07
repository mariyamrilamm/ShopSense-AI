import datetime
from typing import Optional
from sqlalchemy.orm import Session
from app.models.models import AppSetting

DEFAULT_SETTINGS = {
    "owner_contact_email": "kudshiyakathooon@gmail.com",
    "delivery_estimate": "3 to 5 days",
}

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
