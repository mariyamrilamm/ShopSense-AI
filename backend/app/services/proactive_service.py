import math
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from typing import Any, Dict, List
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.models import (
    Product, ProductVariant, Inventory, Order, OrderItem,
    AdminNotification, ProductReview, Return
)

THEME_KEYWORDS = {
    "size/fit": ["size", "fit", "tight", "loose", "small", "large", "length", "short", "long", "sleeve", "waist", "bust"],
    "quality": ["quality", "fabric", "torn", "damage", "damaged", "stitch", "stitching", "cloth", "material", "zip", "fade", "defective"],
    "colour": ["colour", "color", "shade", "photo", "picture", "shown", "bright", "dull", "dark", "light"],
    "delivery": ["delivery", "late", "delay", "slow", "ship", "shipping", "courier", "packaging", "packed", "time"],
    "price": ["price", "cost", "costly", "expensive", "cheap", "value", "worth", "money", "overpriced"],
}

POSITIVE_WORDS = {"love", "loved", "great", "good", "amazing", "perfect", "beautiful", "comfortable", "nice", "excellent", "happy", "awesome", "soft"}
NEGATIVE_WORDS = {"bad", "poor", "torn", "damaged", "tight", "loose", "late", "slow", "wrong", "expensive", "costly", "worst", "disappointed", "not good", "defective", "fade"}


def run_stockout_check(
    db: Session,
    lookback_days: int = 21,
    target_cover_days: int = 21,
    days_threshold: float = 7.0,
) -> Dict[str, Any]:
    """
    Scan all active product variants per size, compute recent average daily sales,
    days until stock-out, and suggested restock quantities from DB records only.
    Creates AdminNotification rows without duplicating existing unread alerts.
    """
    cutoff = datetime.utcnow() - timedelta(days=lookback_days)

    sales_rows = (
        db.query(
            OrderItem.variant_id,
            func.coalesce(func.sum(OrderItem.quantity), 0).label("units_sold"),
        )
        .join(Order, Order.id == OrderItem.order_id)
        .filter(
            Order.created_at >= cutoff,
            OrderItem.variant_id.isnot(None),
            ~func.lower(Order.status).in_(["cancelled", "payment rejected"]),
        )
        .group_by(OrderItem.variant_id)
        .all()
    )
    sales_by_variant = {int(r.variant_id): int(r.units_sold or 0) for r in sales_rows}

    variants = (
        db.query(ProductVariant)
        .join(Product, Product.id == ProductVariant.product_id)
        .filter(Product.is_active == True)
        .all()
    )

    existing_unread_keys = {
        n.dedupe_key
        for n in db.query(AdminNotification.dedupe_key)
        .filter(AdminNotification.is_read == False)
        .all()
    }

    created_count = 0
    checked_count = 0
    for var in variants:
        inv = var.inventory
        if not inv:
            continue
        checked_count += 1
        current_stock = int(inv.available_stock or 0)
        reorder_pt = int(inv.reorder_point or 5)
        units_sold = sales_by_variant.get(var.id, 0)
        avg_daily = round(units_sold / float(lookback_days), 2)
        days_left = round(current_stock / avg_daily, 1) if avg_daily > 0 else None

        if avg_daily > 0:
            suggested_qty = max(0, math.ceil(avg_daily * target_cover_days) - current_stock)
        else:
            suggested_qty = max(0, max(5, reorder_pt * 2) - current_stock)

        is_low = current_stock <= reorder_pt
        is_soon_stockout = days_left is not None and days_left <= days_threshold
        if not (is_low or is_soon_stockout):
            continue

        dedupe_key = f"stockout:variant:{var.id}"
        if dedupe_key in existing_unread_keys:
            continue

        notif = AdminNotification(
            dedupe_key=dedupe_key,
            product_id=var.product_id,
            variant_id=var.id,
            size=var.size,
            current_stock=current_stock,
            avg_daily_sales=avg_daily,
            days_to_stockout=days_left,
            suggested_restock_qty=suggested_qty,
            is_read=False,
        )
        db.add(notif)
        existing_unread_keys.add(dedupe_key)
        created_count += 1

    if created_count > 0:
        db.commit()

    unread_total = db.query(AdminNotification).filter(AdminNotification.is_read == False).count()
    return {
        "checked_variants": checked_count,
        "new_alerts_created": created_count,
        "unread_total": unread_total,
    }


def _classify_themes(text: str) -> List[str]:
    lower = (text or "").lower()
    matched = [
        theme
        for theme, kws in THEME_KEYWORDS.items()
        if any(kw in lower for kw in kws)
    ]
    return matched or ["other"]


def _classify_sentiment(text: str, rating: int | None = None, is_return: bool = False) -> str:
    if is_return:
        return "negative"
    if rating is not None:
        if rating >= 4:
            return "positive"
        if rating <= 2:
            return "negative"
    lower = (text or "").lower()
    pos_hits = sum(1 for w in POSITIVE_WORDS if w in lower)
    neg_hits = sum(1 for w in NEGATIVE_WORDS if w in lower)
    if neg_hits > pos_hits:
        return "negative"
    if pos_hits > neg_hits:
        return "positive"
    return "neutral"


def generate_feedback_report(db: Session) -> Dict[str, Any]:
    """
    Group ProductReview rows and Return reasons into themes & sentiment,
    rank top complaints by product and size, and output prioritised actions
    using database records only.
    """
    reviews = db.query(ProductReview).order_by(ProductReview.created_at.desc()).all()
    returns = db.query(Return).order_by(Return.created_at.desc()).all()

    theme_counts: Counter = Counter()
    theme_negative_counts: Counter = Counter()
    sentiment_counts: Counter = Counter({"positive": 0, "neutral": 0, "negative": 0})
    complaints_by_product: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {"product_id": None, "product_name": "", "complaint_count": 0, "themes": Counter()}
    )
    complaints_by_size: Counter = Counter()

    sample_reviews_count = 0
    real_reviews_count = 0

    for rev in reviews:
        if rev.is_sample:
            sample_reviews_count += 1
        else:
            real_reviews_count += 1

        themes = _classify_themes(rev.text)
        sentiment = _classify_sentiment(rev.text, rating=rev.rating, is_return=False)
        sentiment_counts[sentiment] += 1
        for th in themes:
            theme_counts[th] += 1
            if sentiment == "negative":
                theme_negative_counts[th] += 1

        if sentiment == "negative":
            prod_name = rev.product.name if rev.product else f"Product #{rev.product_id}"
            entry = complaints_by_product[prod_name]
            entry["product_id"] = rev.product_id
            entry["product_name"] = prod_name
            entry["complaint_count"] += 1
            for th in themes:
                entry["themes"][th] += 1
            if rev.size:
                complaints_by_size[rev.size] += 1

    for ret in returns:
        themes = _classify_themes(ret.reason)
        sentiment = _classify_sentiment(ret.reason, is_return=True)
        sentiment_counts[sentiment] += 1
        for th in themes:
            theme_counts[th] += 1
            theme_negative_counts[th] += 1

        orig_item = ret.order_item
        prod_id = orig_item.product_id if orig_item else None
        prod_name = (
            orig_item.product.name
            if (orig_item and orig_item.product)
            else f"Product #{prod_id or ret.order_id}"
        )
        size_val = (
            orig_item.variant.size
            if (orig_item and orig_item.variant)
            else None
        )
        entry = complaints_by_product[prod_name]
        entry["product_id"] = prod_id
        entry["product_name"] = prod_name
        entry["complaint_count"] += 1
        for th in themes:
            entry["themes"][th] += 1
        if size_val:
            complaints_by_size[size_val] += 1

    top_products = sorted(
        [
            {
                "product_id": v["product_id"],
                "product_name": v["product_name"],
                "complaint_count": v["complaint_count"],
                "top_themes": [t for t, _ in v["themes"].most_common(3)],
            }
            for v in complaints_by_product.values()
        ],
        key=lambda x: x["complaint_count"],
        reverse=True,
    )[:10]

    top_sizes = [
        {"size": sz, "complaint_count": cnt}
        for sz, cnt in complaints_by_size.most_common()
    ]

    action_templates = {
        "size/fit": "Add exact garment measurements & fit notes (bust/waist/length) on product cards and highlight exchanges for top-complained sizes.",
        "quality": "Run pre-dispatch fabric & stitching QC checks on top-complained dresses to reduce quality returns.",
        "colour": "Update product photos with natural-light shots so colours match customer expectations.",
        "delivery": "Review courier SLA and tighten dispatch times in Shop Settings to reduce delivery complaints.",
        "price": "Introduce targeted coupons on price-sensitive categories or highlight value/fabric details.",
        "other": "Review open customer comments and follow up on recurring feedback.",
    }

    prioritised_actions = []
    for idx, (theme, neg_cnt) in enumerate(theme_negative_counts.most_common(), start=1):
        prioritised_actions.append({
            "priority": idx,
            "theme": theme,
            "negative_mentions": neg_cnt,
            "action": action_templates.get(theme, action_templates["other"]),
        })

    return {
        "generated_at": datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"),
        "total_reviews": len(reviews),
        "sample_reviews_count": sample_reviews_count,
        "real_reviews_count": real_reviews_count,
        "includes_sample_data": sample_reviews_count > 0,
        "sample_data_note": (
            f"Includes {sample_reviews_count} seeded sample review(s) and {real_reviews_count} real customer review(s)."
            if sample_reviews_count > 0
            else f"Based on {real_reviews_count} real customer review(s) and {len(returns)} return/exchange reason(s)."
        ),
        "total_returns": len(returns),
        "themes": [
            {"theme": th, "total_mentions": cnt, "negative_mentions": theme_negative_counts.get(th, 0)}
            for th, cnt in theme_counts.most_common()
        ],
        "sentiment": dict(sentiment_counts),
        "top_complaints_by_product": top_products,
        "top_complaints_by_size": top_sizes,
        "prioritised_actions": prioritised_actions,
    }
