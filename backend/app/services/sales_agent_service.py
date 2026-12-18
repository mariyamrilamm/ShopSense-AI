import re
import uuid
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple
from sqlalchemy.orm import Session

from app.api.offers import get_active_offers_list
from app.models.models import (
    Cart,
    Customer,
    NegotiationLog,
    Offer,
    OrderItem,
    Product,
    ProductReview,
    Return,
)
from app.services.settings_service import get_negotiation_settings


_STOP_PUSHING_RE = re.compile(
    r"^(?:"
    r"no|nope|nah|no thanks|no thank you|not interested|not now|maybe later|"
    r"just looking|just browsing|stop|stop it|stop pushing|stop recommending|"
    r"don'?t want|dont want|leave it|never mind|nevermind|"
    r"nahi|nahin|nhi|bas dekh raha|bas dekh rahi|mat dikhao|band karo|"
    r"नहीं|नही|अभी नहीं|बस देख रहा हूँ|बस देख रही हूँ|मत दिखाओ|बंद करो|"
    r"beda|illa|ಸುಮ್ಮನೆ ನೋಡುತ್ತಿದ್ದೇನೆ|ಬೇಡ|ಇಲ್ಲ|ನಿಲ್ಲಿಸಿ"
    r")[!.\s]*$",
    re.IGNORECASE,
)

_BARGAIN_RE = re.compile(
    r"(?:\blast price\b|\bfinal price\b|\bbest price\b|\bgive (?:more )?discount\b|\bany discount\b|\bdiscount please\b|"
    r"\breduce(?: it| the price| price)?\b|\bbargain\b|\bnegotiate\b|\bkam karo\b|\bdiscount do\b|"
    r"too costly,?\s*reduce|make it \d+|give (?:it )?for \d+|"
    r"कम करो|डिस्काउंट|कम कीजिये|कमी करा|"
    r"ಕಡಿಮೆ ಮಾಡಿ|ಬೆಲೆ ಕಡಿಮೆ|ಆಫರ್ ಕೊಡಿ)",
    re.IGNORECASE,
)

_PRICE_OBJECTION_RE = re.compile(
    r"(?:too costly|too expensive|very costly|very expensive|costly|expensive|pricey|overpriced|"
    r"cheaper|less price|lower price|budget friendly|high price|too much|can'?t afford|"
    r"महंगा|महँगा|सस्ता|कम दाम|कम कीमत|ದರ ಜಾಸ್ತಿ|ದುಬಾರಿ|ಕಡಿಮೆ ಬೆಲೆ|ಸಸ್ತಾ)",
    re.IGNORECASE,
)

_QUALITY_FIT_OBJECTION_RE = re.compile(
    r"(?:quality|fabric|material|fit|fitting|tight|loose|shrink|worth it|reviews?|complaint|"
    r"क्वालिटी|कपड़ा|फिटिंग|रिव्यू|ಗುಣಮಟ್ಟ|ಬಟ್ಟೆ|ಫಿಟ್ಟಿಂಗ್|ರಿವ್ಯೂ)",
    re.IGNORECASE,
)

_BROAD_BUY_INTENT_RE = re.compile(
    r"^(?:i want to buy(?: a| some)? (?:dress|dresses|outfit|kurta)|"
    r"looking for (?:a |an )?(?:dress|outfit|kurta)|"
    r"help me (?:choose|find|pick)(?: a| an)? (?:dress|outfit)?|"
    r"suggest (?:me )?(?:a |some )?(?:dress|dresses|outfit)|"
    r"recommend (?:me )?(?:a |some )?(?:dress|dresses|outfit)|"
    r"need (?:a |an )?(?:dress|outfit)|"
    r"ड्रेस (?:चाहिए|खरीदना है|दिखाओ)|मुझे ड्रेस चाहिए|"
    r"ಡ್ರೆಸ್ (?:ಬೇಕು|ತೋರಿಸಿ|ಕೊಳ್ಳಬೇಕು)|ನನಗೆ ಡ್ರೆಸ್ ಬೇಕು)[?!.\s]*$",
    re.IGNORECASE,
)

_EXPLICIT_RESUME_RE = re.compile(
    r"(?:dress|kurta|saree|gown|abaya|salwar|outfit|show|suggest|recommend|cheaper|costly|"
    r"wedding|party|festive|casual|office|offer|discount|coupon|trending|size\s*[smlx]|"
    r"ड्रेस|कुर्ता|ऑफर|दिखाओ|सस्ता|ಡ್ರೆಸ್|ಕುರ್ತಾ|ಆಫರ್|ತೋರಿಸಿ)",
    re.IGNORECASE,
)

_OCCASIONS = {
    "wedding": ["wedding", "bridal", "shaadi", "sangeet", "mehndi", "शादी", "ಮದುವೆ"],
    "party": ["party", "cocktail", "evening", "birthday", "date", "पार्टी", "ಪಾರ್ಟಿ"],
    "festive": ["festive", "festival", "diwali", "eid", "christmas", "xmas", "puja", "त्योहार", "दिवाली", "ಹಬ್ಬ", "ದೀಪಾವಳಿ"],
    "casual": ["casual", "daily", "everyday", "brunch", "summer", "office", "work", "कॉलेज", "ऑफिस", "ಕ್ಯಾಶುಯಲ್"],
}

_LOW_STOCK_THRESHOLD = 3


def extract_sales_preferences(message: str) -> Dict[str, Any]:
    text = (message or "").strip()
    low = text.lower()
    prefs: Dict[str, Any] = {}

    for occ, kws in _OCCASIONS.items():
        if any(k in low for k in kws):
            prefs["occasion"] = occ
            break

    m_size = re.search(r"\b(?:size\s*(xs|s|m|l|xl|xxl)|(xs|s|m|l|xl|xxl)\s*size)\b", low, re.I)
    if not m_size and re.fullmatch(r"\s*(xs|s|m|l|xl|xxl)\s*", low, re.I):
        m_size = re.search(r"(xs|s|m|l|xl|xxl)", low, re.I)
    if m_size:
        sz = next((g for g in m_size.groups() if g), None)
        if sz:
            prefs["size"] = sz.upper()

    m_budget = re.search(r"(?:under|below|within|upto|up to|budget|around|rs\.?|₹)\s*(\d{3,5})", low, re.I)
    if not m_budget and re.fullmatch(r"\s*(\d{3,5})\s*", low):
        m_budget = re.search(r"(\d{3,5})", low)
    if m_budget:
        try:
            b = float(m_budget.group(1))
            if 200 <= b <= 50000:
                prefs["budget"] = b
        except ValueError:
            pass

    return prefs


def _extract_asked_price(text: str) -> Optional[float]:
    m = re.search(r"(?:for|at|to|rs\.?|₹)?\s*(\d{3,5})\b", text or "", re.I)
    if m:
        try:
            val = float(m.group(1))
            if 200 <= val <= 50000:
                return val
        except ValueError:
            pass
    return None


def _product_total_stock(product: Product, size: Optional[str] = None) -> int:
    total = 0
    for v in (product.variants or []):
        if size and (v.size or "").upper() != size.upper():
            continue
        if v.inventory and (v.inventory.available_stock or 0) > 0:
            total += int(v.inventory.available_stock)
    return total


def _low_stock_note(product: Product, preferred_size: Optional[str] = None) -> Optional[str]:
    """Return an honest scarcity note ONLY when DB stock is genuinely 1..3 units."""
    for v in (product.variants or []):
        if preferred_size and (v.size or "").upper() != preferred_size.upper():
            continue
        st = int(v.inventory.available_stock or 0) if v.inventory else 0
        if 1 <= st <= _LOW_STOCK_THRESHOLD:
            return f"Only {st} left in size {v.size}"
    return None


def _applicable_offer_note(db: Session, product: Product) -> Optional[str]:
    """Return an offer note ONLY if an active DB offer applies to this product's price/category."""
    active_offers = get_active_offers_list(db, limit=3)
    for off in active_offers:
        if off.get("product_id") and off["product_id"] != product.id:
            continue
        if off.get("category_id") and off["category_id"] != product.category_id:
            continue
        if float(off.get("min_order_amount") or 0.0) <= float(product.price or 0.0):
            val = (
                f"{int(off['discount_value'])}% off"
                if off["discount_type"] == "percent"
                else f"₹{int(off['discount_value'])} off"
            )
            return f"Use code {off['code']} ({val})"
    return None


def _format_product_bullet(db: Session, p: Product, preferred_size: Optional[str] = None) -> str:
    parts = [f"• **{p.name}** — ₹{float(p.price or 0):,.0f}"]
    scarcity = _low_stock_note(p, preferred_size)
    if scarcity:
        parts.append(f"({scarcity})")
    offer_txt = _applicable_offer_note(db, p)
    if offer_txt:
        parts.append(f"[{offer_txt}]")
    return " ".join(parts)


def find_matching_in_stock_products(
    db: Session,
    occasion: Optional[str] = None,
    size: Optional[str] = None,
    budget: Optional[float] = None,
    limit: int = 3,
) -> List[Product]:
    products = db.query(Product).filter(Product.is_active == True).all()
    scored: List[Tuple[int, Product]] = []
    for p in products:
        if _product_total_stock(p, size=size) <= 0:
            continue
        if budget is not None and float(p.price or 0.0) > budget:
            continue
        score = 1
        hay = " ".join([
            p.name or "", p.description or "", p.occasion or "",
            p.style_type or "", p.category.name if p.category else "",
        ]).lower()
        if occasion and occasion.lower() in hay:
            score += 5
        if getattr(p, "is_trending", False):
            score += 1
        scored.append((score, p))
    scored.sort(key=lambda x: (x[0], float(x[1].rating or 0.0)), reverse=True)
    return [p for _, p in scored[:limit]]


def find_cheaper_in_stock_alternatives(
    db: Session,
    max_price: float,
    category_id: Optional[int] = None,
    occasion: Optional[str] = None,
    exclude_id: Optional[int] = None,
    limit: int = 3,
) -> List[Product]:
    products = db.query(Product).filter(Product.is_active == True, Product.price < max_price).all()
    candidates: List[Tuple[int, float, Product]] = []
    for p in products:
        if exclude_id and p.id == exclude_id:
            continue
        if _product_total_stock(p) <= 0:
            continue
        cat_match = 2 if (category_id and p.category_id == category_id) else 0
        occ_match = 1 if (occasion and p.occasion and occasion.lower() in p.occasion.lower()) else 0
        candidates.append((cat_match + occ_match, float(p.price or 0.0), p))
    candidates.sort(key=lambda x: (-x[0], x[1]))
    return [p for _, _, p in candidates[:limit]]


def _localized(lang: str, en: str, hi: str, kn: str) -> str:
    if lang.startswith("Hindi"):
        return hi
    if lang == "Kannada":
        return kn
    return en


def _log_negotiation(
    db: Session,
    session_id: Optional[str],
    customer_id: Optional[int],
    product: Optional[Product],
    asked_price: Optional[float],
    offered_price: Optional[float],
    discount_pct: Optional[float],
    discount_amt: Optional[float],
    coupon_code: Optional[str],
    status: str,
) -> None:
    cust_name = None
    if customer_id:
        c = db.query(Customer).filter(Customer.id == customer_id).first()
        if c:
            cust_name = c.name
    db.add(
        NegotiationLog(
            session_id=session_id,
            customer_id=customer_id,
            customer_name=cust_name,
            product_id=product.id if product else None,
            product_name=product.name if product else None,
            asked_price=asked_price,
            offered_price=offered_price,
            discount_percent=discount_pct,
            discount_amount=discount_amt,
            coupon_code=coupon_code,
            status=status,
        )
    )
    db.commit()


def _handle_negotiation_turn(
    db: Session,
    text: str,
    context: Dict[str, Any],
    customer_language: str,
    session_id: Optional[str],
    customer_id: Optional[int],
) -> Dict[str, Any]:
    neg_settings = get_negotiation_settings(db)
    enabled = neg_settings["negotiation_enabled"]
    max_pct = float(neg_settings["negotiation_max_discount_pct"] or 0.0)
    min_order = float(neg_settings["negotiation_min_order_amount"] or 0.0)

    ref_id = context.get("last_product_id") or (context.get("recent_product_ids") or [None])[0]
    ref_prod = db.query(Product).filter(Product.id == ref_id).first() if ref_id else None
    asked_price = _extract_asked_price(text)

    # Check active cart subtotal if customer is logged in
    cart_total = 0.0
    if customer_id:
        cust_row = db.query(Customer).filter(Customer.id == customer_id).first()
        if cust_row and cust_row.user_id:
            cart = db.query(Cart).filter(Cart.user_id == cust_row.user_id).first()
            if cart and cart.items:
                cart_total = sum(float(ci.product.price or 0.0) * int(ci.quantity or 0) for ci in cart.items if ci.product)

    base_price = float(ref_prod.price or 0.0) if ref_prod else cart_total
    order_subtotal = max(base_price, cart_total)

    # Applicable public offers from /offers/active
    active_offers = get_active_offers_list(db, limit=3)
    applicable_offers = [
        o for o in active_offers
        if float(o.get("min_order_amount") or 0.0) <= (order_subtotal if order_subtotal > 0 else 999999.0)
        and (not o.get("product_id") or (ref_prod and o["product_id"] == ref_prod.id))
        and (not o.get("category_id") or (ref_prod and o["category_id"] == ref_prod.category_id))
    ]

    # If negotiation is OFF -> politely say prices are fixed and show real active offers
    if not enabled:
        offer_lines = ""
        if applicable_offers:
            offer_lines = "\n" + "\n".join(
                f"• Code **{o['code']}** ({o['title']})" for o in applicable_offers
            )
        _log_negotiation(
            db, session_id, customer_id, ref_prod, asked_price,
            base_price if base_price > 0 else None, 0.0, 0.0, None, "disabled"
        )
        reply = _localized(
            customer_language,
            f"Our prices are fixed so everyone gets the best value upfront!{offer_lines if offer_lines else ' Check our Offers tab anytime for active coupons.'}",
            f"हमारे दाम फिक्स हैं ताकि सभी को सही कीमत मिले!{offer_lines if offer_lines else ' सक्रिय कूपन के लिए ऑफ़र देखें।'}",
            f"ನಮ್ಮ ಬೆಲೆಗಳು ನಿಗದಿತವಾಗಿವೆ!{offer_lines if offer_lines else ' ಸಕ್ರಿಯ ಕೂಪನ್‌ಗಳಿಗಾಗಿ ಆಫರ್‌ಗಳನ್ನು ನೋಡಿ.'}",
        )
        return {"reply_text": reply, "products": [], "follow_ups": ["🏷️ Offers", "🔥 Trending dresses"], "path": "rules"}

    step = int(context.get("neg_step") or 0)

    # Step 1: First mention real active offers/coupons that apply
    if step == 0 and applicable_offers:
        context["neg_step"] = 1
        offer_bullets = "\n".join(
            f"• **{o['code']}** — {o['title']} (Min order ₹{int(o.get('min_order_amount') or 0):,})"
            for o in applicable_offers
        )
        reply = _localized(
            customer_language,
            f"I love your choice! Before anything else, you can already use these active offers at checkout:\n{offer_bullets}",
            f"बहुत बढ़िया पसंद! चेकआउट पर आप ये सक्रिय ऑफ़र अभी इस्तेमाल कर सकते हैं:\n{offer_bullets}",
            f"ನಿಮ್ಮ ಆಯ್ಕೆ ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ! ಚೆಕ್‌ಔಟ್‌ನಲ್ಲಿ ನೀವು ಈ ಸಕ್ರಿಯ ಆಫರ್‌ಗಳನ್ನು ಬಳಸಬಹುದು:\n{offer_bullets}",
        )
        return {"reply_text": reply, "products": [], "follow_ups": ["🏷️ Offers", "🛒 Cart"], "path": "rules"}

    # Step 2: Suggest a cheaper similar in-stock dress (or bundle) before giving a custom bargain
    if step <= 1 and ref_prod:
        cheaper = find_cheaper_in_stock_alternatives(
            db,
            max_price=float(ref_prod.price or 0.0),
            category_id=ref_prod.category_id,
            occasion=ref_prod.occasion,
            exclude_id=ref_prod.id,
            limit=2,
        )
        if cheaper:
            context["neg_step"] = 2
            bullets = "\n".join(_format_product_bullet(db, p) for p in cheaper)
            reply = _localized(
                customer_language,
                f"If you'd like something lighter on your budget, we have these lovely in-stock options:\n{bullets}",
                f"अगर आप कम बजट में विकल्प देख रहे हैं, तो ये सुंदर इन-स्टॉक ड्रेस उपलब्ध हैं:\n{bullets}",
                f"ನಿಮ್ಮ ಬಜೆಟ್‌ಗೆ ಸರಿಹೊಂದುವ ಕಡಿಮೆ ಬೆಲೆಯ ಸುಂದರ ಡ್ರೆಸ್‌ಗಳು ಇಲ್ಲಿವೆ:\n{bullets}",
            )
            return {"reply_text": reply, "products": cheaper, "follow_ups": ["🏷️ Offers", "🛒 Cart"], "path": "rules"}

    # Step 3: Offer ONE small discount within owner limit & floor price (only if cart/item >= min_order)
    if step <= 2 and not context.get("neg_coupon_code"):
        if order_subtotal <= 0 or order_subtotal < min_order or max_pct <= 0:
            context["neg_step"] = 3
            _log_negotiation(
                db, session_id, customer_id, ref_prod, asked_price,
                base_price if base_price > 0 else None, 0.0, 0.0, None, "held"
            )
            reply = _localized(
                customer_language,
                f"That's the best I can do right now (bargaining is available on orders ₹{int(min_order):,} and above).",
                f"अभी मैं यही सबसे अच्छी कीमत दे सकता हूँ (₹{int(min_order):,} या उससे अधिक के ऑर्डर पर ही मोलभाव उपलब्ध है)।",
                f"ಸದ್ಯಕ್ಕೆ ಇದೇ ಅತ್ಯುತ್ತಮ ಬೆಲೆ (₹{int(min_order):,} ಮತ್ತು ಅದಕ್ಕಿಂತ ಹೆಚ್ಚಿನ ಆರ್ಡರ್‌ಗಳಿಗೆ ಮಾತ್ರ ಚೌಕಾಶಿ ಲಭ್ಯವಿದೆ).",
            )
            return {"reply_text": reply, "products": [], "follow_ups": ["🏷️ Offers", "🔥 Trending dresses"], "path": "rules"}

        max_disc_amt = round(base_price * (max_pct / 100.0), 2)
        floor_p = float(ref_prod.floor_price) if (ref_prod and ref_prod.floor_price is not None) else None
        if floor_p is not None:
            headroom = max(0.0, base_price - floor_p)
            allowed_disc = round(min(max_disc_amt, headroom), 2)
        else:
            allowed_disc = max_disc_amt

        if allowed_disc < 1.0:
            context["neg_step"] = 3
            _log_negotiation(
                db, session_id, customer_id, ref_prod, asked_price,
                base_price, 0.0, 0.0, None, "held"
            )
            reply = _localized(
                customer_language,
                f"This piece is already at our lowest possible price (₹{base_price:,.0f}). That's the best I can do!",
                f"यह ड्रेस पहले से ही हमारी सबसे कम कीमत (₹{base_price:,.0f}) पर है। इससे कम नहीं हो पाएगा!",
                f"ಈ ಡ್ರೆಸ್ ಈಗಾಗಲೇ ನಮ್ಮ ಕನಿಷ್ಠ ಬೆಲೆಯಲ್ಲಿದೆ (₹{base_price:,.0f}). ಇದೇ ಅತ್ಯುತ್ತಮ ಬೆಲೆ!",
            )
            return {"reply_text": reply, "products": [], "follow_ups": ["🏷️ Offers", "🛒 Cart"], "path": "rules"}

        # Create real single-use, 24h time-limited coupon in Offer table
        now = datetime.utcnow()
        code = f"BARGAIN{uuid.uuid4().hex[:5].upper()}"
        offered_price = round(base_price - allowed_disc, 2)
        actual_pct = round((allowed_disc / base_price) * 100.0, 2) if base_price > 0 else 0.0

        bargain_offer = Offer(
            code=code,
            title=f"Personal Bargain ₹{int(round(allowed_disc))} Off",
            description="Single-use time-limited shopkeeper bargain coupon.",
            discount_type="flat",
            discount_value=allowed_disc,
            min_order_amount=max(min_order, round(base_price, 2)) if ref_prod else min_order,
            max_discount=None,
            valid_from=now - timedelta(minutes=1),
            valid_until=now + timedelta(hours=24),
            usage_limit=1,
            used_count=0,
            is_active=True,
            product_id=ref_prod.id if ref_prod else None,
        )
        db.add(bargain_offer)
        db.commit()

        context["neg_coupon_code"] = code
        context["neg_step"] = 3
        _log_negotiation(
            db, session_id, customer_id, ref_prod, asked_price,
            offered_price, actual_pct, allowed_disc, code, "offered"
        )

        prod_label = f" for **{ref_prod.name}** (₹{base_price:,.0f})" if ref_prod else ""
        reply = _localized(
            customer_language,
            f"You have great taste! Since you're ordering today{prod_label}, I can offer a one-time ₹{allowed_disc:,.0f} discount (bringing it to ₹{offered_price:,.0f}).\n"
            f"Use single-use code **{code}** at checkout (valid for 24 hours).",
            f"आपकी पसंद बहुत अच्छी है! आज ऑर्डर करने पर{prod_label} मैं ₹{allowed_disc:,.0f} की विशेष छूट दे सकता हूँ (नई कीमत ₹{offered_price:,.0f})।\n"
            f"चेकआउट पर सिंगल-यूज़ कोड **{code}** लागू करें (24 घंटे के लिए मान्य)।",
            f"ನಿಮ್ಮ ಆಯ್ಕೆ ಅದ್ಭುತವಾಗಿದೆ! ಇಂದು ಆರ್ಡರ್ ಮಾಡುವುದರಿಂದ{prod_label} ನಾನು ₹{allowed_disc:,.0f} ರಿಯಾಯಿತಿ ನೀಡಬಲ್ಲೆ (ಹೊಸ ಬೆಲೆ ₹{offered_price:,.0f}).\n"
            f"ಚೆಕ್‌ಔಟ್‌ನಲ್ಲಿ ಸಿಂಗಲ್-ಯೂಸ್ ಕೋಡ್ **{code}** ಬಳಸಿ (24 ಗಂಟೆಗಳವರೆಗೆ ಮಾನ್ಯ).",
        )
        return {"reply_text": reply, "products": [ref_prod] if ref_prod else [], "follow_ups": ["🛒 Cart", "🏷️ Offers"], "path": "rules"}

    # Step 4: Hold the price politely
    context["neg_step"] = 4
    existing_code = context.get("neg_coupon_code")
    _log_negotiation(
        db, session_id, customer_id, ref_prod, asked_price,
        base_price if base_price > 0 else None, 0.0, 0.0, existing_code, "held"
    )
    code_note = f" (you can still use **{existing_code}** at checkout)" if existing_code else ""
    reply = _localized(
        customer_language,
        f"That's the best I can do{code_note}.",
        f"इससे ज़्यादा कम नहीं हो पाएगा, यही सबसे अच्छी कीमत है{code_note}।",
        f"ಇದಕ್ಕಿಂತ ಕಡಿಮೆ ಮಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ, ಇದೇ ಅತ್ಯುತ್ತಮ ಬೆಲೆ{code_note}.",
    )
    return {"reply_text": reply, "products": [], "follow_ups": ["🛒 Cart", "🏷️ Offers"], "path": "rules"}


def handle_sales_agent_turn(
    db: Session,
    message: str,
    context: Dict[str, Any],
    customer_language: str,
    session_id: Optional[str] = None,
    customer_id: Optional[int] = None,
) -> Optional[Dict[str, Any]]:
    """
    Intercepts consultative sales turns, price/fit objections, negotiation, and stop-pushing signals.
    Returns dict(reply_text, products, follow_ups, path) or None to let normal search/Gemini proceed.
    """
    text = (message or "").strip()
    if not text:
        return None

    # 1. STOP PUSHING ("no" / "no thanks" / "not interested" / "just looking" / "stop")
    if _STOP_PUSHING_RE.match(text):
        context["sales_stopped"] = True
        if context.get("neg_coupon_code"):
            db.query(NegotiationLog).filter(
                NegotiationLog.coupon_code == context["neg_coupon_code"],
                NegotiationLog.status == "offered",
            ).update({"status": "declined"}, synchronize_session=False)
            db.commit()
        reply = _localized(
            customer_language,
            "No problem at all! Take your time browsing. Just let me know if you ever want help finding something.",
            "कोई बात नहीं! आराम से देखिए। जब भी मदद चाहिए, बस बताइएगा।",
            "ಪರವಾಗಿಲ್ಲ! ನಿಧಾನವಾಗಿ ನೋಡಿ. ನಿಮಗೆ ಸಹಾಯ ಬೇಕಾದಾಗ ಕೇಳಿ.",
        )
        return {
            "reply_text": reply,
            "products": [],
            "follow_ups": ["🏷️ Offers", "🔥 Trending dresses"],
            "path": "rules",
        }

    # If customer previously asked us to stop pushing, stay quiet unless they explicitly ask to shop again
    if context.get("sales_stopped"):
        if not _EXPLICIT_RESUME_RE.search(text):
            reply = _localized(
                customer_language,
                "Of course — I'm here whenever you'd like help!",
                "बिल्कुल — जब भी मदद चाहिए, मैं यहीं हूँ!",
                "ಖಂಡಿತ — ನಿಮಗೆ ಸಹಾಯ ಬೇಕಾದಾಗ ನಾನು ಇಲ್ಲಿದ್ದೇನೆ!",
            )
            return {
                "reply_text": reply,
                "products": [],
                "follow_ups": ["🔥 Trending dresses", "🏷️ Offers"],
                "path": "rules",
            }
        context["sales_stopped"] = False

    # Update known preferences from message
    prefs = dict(context.get("sales_prefs") or {})
    new_prefs = extract_sales_preferences(text)
    prefs.update(new_prefs)
    if new_prefs:
        context["sales_prefs"] = prefs

    # 2. BARGAIN / NEGOTIATION REQUEST
    if _BARGAIN_RE.search(text):
        return _handle_negotiation_turn(
            db, text, context, customer_language, session_id=session_id, customer_id=customer_id
        )

    # 3. PRICE OBJECTION ("too costly", "cheaper", etc.)
    if _PRICE_OBJECTION_RE.search(text):
        ref_prod = None
        ref_id = context.get("last_product_id") or (context.get("recent_product_ids") or [None])[0]
        if ref_id:
            ref_prod = db.query(Product).filter(Product.id == ref_id).first()

        if ref_prod:
            max_price = float(ref_prod.price or 0.0)
            cheaper = find_cheaper_in_stock_alternatives(
                db,
                max_price=max_price,
                category_id=ref_prod.category_id,
                occasion=ref_prod.occasion,
                exclude_id=ref_prod.id,
                limit=3,
            )
        else:
            budget = prefs.get("budget") or 1800.0
            cheaper = find_cheaper_in_stock_alternatives(db, max_price=budget, limit=3)

        if not cheaper:
            reply = _localized(
                customer_language,
                "We don't have a lower-priced in-stock alternative right now, sorry about that! You can tap Offers to check any active coupons.",
                "माफ़ कीजिए, अभी इससे कम कीमत में कोई ड्रेस स्टॉक में नहीं है। आप सक्रिय कूपन के लिए ऑफ़र देख सकते हैं।",
                "ಕ್ಷಮಿಸಿ, ಸದ್ಯಕ್ಕೆ ಇದಕ್ಕಿಂತ ಕಡಿಮೆ ಬೆಲೆಯಲ್ಲಿ ಸ್ಟಾಕ್ ಇಲ್ಲ. ಸಕ್ರಿಯ ಕೂಪನ್‌ಗಳಿಗಾಗಿ ಆಫರ್‌ಗಳನ್ನು ನೋಡಿ.",
            )
            return {"reply_text": reply, "products": [], "follow_ups": ["🏷️ Offers", "🔥 Trending dresses"], "path": "rules"}

        bullets = "\n".join(_format_product_bullet(db, p, prefs.get("size")) for p in cheaper)
        reply = _localized(
            customer_language,
            f"Here are more affordable in-stock options from our collection:\n{bullets}",
            f"यहाँ आपके बजट के लिए कम कीमत वाले इन-स्टॉक विकल्प हैं:\n{bullets}",
            f"ನಿಮ್ಮ ಬಜೆಟ್‌ಗೆ ಸರಿಹೊಂದುವ ಕಡಿಮೆ ಬೆಲೆಯ ಸ್ಟಾಕ್ ಆಯ್ಕೆಗಳು ಇಲ್ಲಿವೆ:\n{bullets}",
        )
        context["recent_product_ids"] = [p.id for p in cheaper]
        context["last_product_id"] = cheaper[0].id
        context["last_product_sku"] = cheaper[0].sku
        return {"reply_text": reply, "products": cheaper, "follow_ups": ["🏷️ Offers", "🛒 Cart"], "path": "rules"}

    # 4. FIT / QUALITY OBJECTION (DB facts + real review/return themes only)
    if _QUALITY_FIT_OBJECTION_RE.search(text):
        ref_id = context.get("last_product_id") or (context.get("recent_product_ids") or [None])[0]
        ref_prod = db.query(Product).filter(Product.id == ref_id).first() if ref_id else None
        if not ref_prod:
            return None

        reviews = db.query(ProductReview).filter(ProductReview.product_id == ref_prod.id).all()
        returns = (
            db.query(Return)
            .join(OrderItem, OrderItem.id == Return.order_item_id)
            .filter(OrderItem.product_id == ref_prod.id)
            .all()
        )
        facts = [f"**{ref_prod.name}** (₹{float(ref_prod.price or 0):,.0f})"]
        if ref_prod.fabric:
            facts.append(f"• Fabric: {ref_prod.fabric}")
        if reviews:
            avg_r = sum(r.rating for r in reviews) / len(reviews)
            facts.append(f"• Customer Rating: {avg_r:.1f}/5 across {len(reviews)} review(s)")
        else:
            facts.append("• No customer reviews recorded yet for this dress.")
        if returns:
            reasons = list(dict.fromkeys(r.reason for r in returns if r.reason))[:3]
            if reasons:
                facts.append(f"• Past return feedback: {', '.join(reasons)}")
        reply = "\n".join(facts)
        return {"reply_text": reply, "products": [ref_prod], "follow_ups": ["🔥 Trending dresses", "🏷️ Offers"], "path": "rules"}

    # 5. CONSULTATIVE FLOW (ask occasion -> size -> budget, one at a time, skip known)
    in_consult = bool(context.get("in_consultative_flow"))
    if _BROAD_BUY_INTENT_RE.match(text) or (in_consult and new_prefs and len(prefs) < 3):
        context["in_consultative_flow"] = True
        if not prefs.get("occasion"):
            reply = _localized(
                customer_language,
                "I'd love to help! What occasion are you shopping for (e.g. wedding, party, festive, or casual)?",
                "मैं मदद करने के लिए तैयार हूँ! आप किस अवसर के लिए ड्रेस ढूँढ रहे हैं (शादी, पार्टी, त्योहार या कैज़ुअल)?",
                "ನಾನು ಸಹಾಯ ಮಾಡಲು ಸಂತೋಷಪಡುತ್ತೇನೆ! ಯಾವ ಸಂದರ್ಭಕ್ಕಾಗಿ ಡ್ರೆಸ್ ಬೇಕು (ಮದುವೆ, ಪಾರ್ಟಿ, ಹಬ್ಬ ಅಥವಾ ಕ್ಯಾಶುಯಲ್)?",
            )
            return {"reply_text": reply, "products": [], "follow_ups": ["Wedding", "Party", "Festive", "Casual"], "path": "rules"}

        if not prefs.get("size"):
            reply = _localized(
                customer_language,
                "Got it! Which size do you prefer (S, M, L, or XL)?",
                "बढ़िया! आपको कौन सा साइज़ चाहिए (S, M, L या XL)?",
                "ಸರಿ! ನಿಮಗೆ ಯಾವ ಸೈಜ್ ಬೇಕು (S, M, L ಅಥವಾ XL)?",
            )
            return {"reply_text": reply, "products": [], "follow_ups": ["Size S", "Size M", "Size L", "Size XL"], "path": "rules"}

        if prefs.get("budget") is None:
            reply = _localized(
                customer_language,
                "Thanks! What budget range works best for you (for example, under ₹1,500, ₹2,000, or ₹3,000)?",
                "बहुत अच्छा! आपका बजट कितना है (जैसे ₹1,500, ₹2,000 या ₹3,000 के अंदर)?",
                "ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ಬಜೆಟ್ ಎಷ್ಟು (ಉದಾಹರಣೆಗೆ ₹1,500, ₹2,000 ಅಥವಾ ₹3,000 ಒಳಗೆ)?",
            )
            return {"reply_text": reply, "products": [], "follow_ups": ["Under 1500", "Under 2000", "Under 3000"], "path": "rules"}

        context["in_consultative_flow"] = False
        matches = find_matching_in_stock_products(
            db,
            occasion=prefs.get("occasion"),
            size=prefs.get("size"),
            budget=prefs.get("budget"),
            limit=3,
        )
        if not matches:
            reply = _localized(
                customer_language,
                f"We don't have an in-stock {prefs.get('occasion', '')} dress in size {prefs.get('size', '')} under ₹{int(prefs.get('budget') or 0):,} right now.",
                "माफ़ कीजिए, अभी इस साइज़ और बजट में कोई ड्रेस स्टॉक में नहीं है।",
                "ಕ್ಷಮಿಸಿ, ಸದ್ಯಕ್ಕೆ ಈ ಸೈಜ್ ಮತ್ತು ಬಜೆಟ್‌ನಲ್ಲಿ ಸ್ಟಾಕ್ ಲಭ್ಯವಿಲ್ಲ.",
            )
            return {"reply_text": reply, "products": [], "follow_ups": ["🔥 Trending dresses", "🏷️ Offers"], "path": "rules"}

        bullets = "\n".join(_format_product_bullet(db, p, prefs.get("size")) for p in matches)
        reply = _localized(
            customer_language,
            f"Here are {len(matches)} in-stock options matching your preferences:\n{bullets}",
            f"आपकी पसंद के अनुसार ये {len(matches)} इन-स्टॉक ड्रेस उपलब्ध हैं:\n{bullets}",
            f"ನಿಮ್ಮ ಆಯ್ಕೆಗೆ ಸರಿಹೊಂದುವ {len(matches)} ಸ್ಟಾಕ್ ಡ್ರೆಸ್‌ಗಳು ಇಲ್ಲಿವೆ:\n{bullets}",
        )
        context["recent_product_ids"] = [p.id for p in matches]
        context["last_product_id"] = matches[0].id
        context["last_product_sku"] = matches[0].sku
        return {"reply_text": reply, "products": matches, "follow_ups": ["🏷️ Offers", "🛒 Cart"], "path": "rules"}

    return None
