import difflib
import re
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.models import (
    AdminNotification,
    Inventory,
    Offer,
    Order,
    OrderItem,
    Product,
    ProductVariant,
    Return,
)
from app.services.daily_report_service import _canonical_status, _today_ist_str, build_daily_sales_report


_GREETING_EXACT = {
    "hi", "hii", "hiii", "hey", "heyy", "heyyy", "hello", "helo", "helloo",
    "good morning", "good afternoon", "good evening", "gm", "namaste", "hola",
    "नमस्ते", "नमस्कार", "हैलो", "हाय", "सुप्रभात",
    "ನಮಸ್ಕಾರ", "ನಮಸ್ತೆ", "ಹಲೋ", "ಹಾಯ್", "ಶುಭೋದಯ",
}

_EXAMPLE_QUESTIONS = [
    "Sales today",
    "Sales yesterday",
    "Sales on 2026-12-17",
    "Sales this week",
    "Sales this month",
    "Top-selling products",
    "Low stock by size",
    "Pending orders",
    "Pending returns and refunds",
    "Coupons used",
    "Active offers",
    "Latest stock-out alerts",
]


def _normalize_text(text: str) -> tuple[str, List[str]]:
    # Strip punctuation only, preserving Unicode combining marks for Hindi/Kannada
    cleaned = re.sub(r"[?!.,;:\"'()\[\]{}/\\]+", " ", (text or "").lower())
    cleaned = " ".join(cleaned.split())
    tokens = re.findall(r"[^\s-]+", cleaned)
    return cleaned, tokens


def _has_match(
    cleaned: str,
    tokens: List[str],
    phrases: List[str],
    fuzzy_words: Optional[List[str]] = None,
) -> bool:
    for p in phrases:
        if p in cleaned:
            return True
    if fuzzy_words:
        for tok in tokens:
            if len(tok) >= 4 and tok.isascii():
                if difflib.get_close_matches(tok, fuzzy_words, n=1, cutoff=0.78):
                    return True
    return False


def _extract_date_ist(cleaned: str, tokens: List[str]) -> Optional[str]:
    # 1. Explicit YYYY-MM-DD
    m_iso = re.search(r"\b(20\d{2}-\d{2}-\d{2})\b", cleaned)
    if m_iso:
        try:
            datetime.strptime(m_iso.group(1), "%Y-%m-%d")
            return m_iso.group(1)
        except ValueError:
            pass

    # 2. Explicit DD-MM-YYYY
    m_dmy = re.search(r"\b(\d{2}-\d{2}-20\d{2})\b", cleaned)
    if m_dmy:
        try:
            dt = datetime.strptime(m_dmy.group(1), "%d-%m-%Y")
            return dt.strftime("%Y-%m-%d")
        except ValueError:
            pass

    # 3. Yesterday (EN / HI / KN)
    if _has_match(cleaned, tokens, ["yesterday", "कल", "ನಿನ್ನೆ"], ["yesterday", "yestrday"]):
        today_dt = datetime.strptime(_today_ist_str(), "%Y-%m-%d")
        return (today_dt - timedelta(days=1)).strftime("%Y-%m-%d")

    # 4. Today (EN / HI / KN)
    if _has_match(cleaned, tokens, ["today", "आज", "ಇಂದು", "ಇವತ್ತು"], ["today", "todays"]):
        return _today_ist_str()

    return None


def _resp(
    answer: str,
    budget: float = 0.0,
    risk: str = "Database-verified.",
    opportunities: Optional[List[str]] = None,
) -> Dict[str, Any]:
    return {
        "answer": answer,
        "recommended_investments": [],
        "total_estimated_budget": round(float(budget or 0.0), 2),
        "inventory_risk_assessment": risk,
        "growth_opportunities": opportunities or [],
    }


def _period_sales_summary(db: Session, days: int, label: str) -> Dict[str, Any]:
    today_ist = datetime.strptime(_today_ist_str(), "%Y-%m-%d")
    if label == "this month":
        ist_start = today_ist.replace(day=1)
    elif label == "this year":
        ist_start = today_ist.replace(month=1, day=1)
    else:
        ist_start = today_ist - timedelta(days=days - 1)

    utc_start = ist_start - timedelta(hours=5, minutes=30)
    utc_end = (today_ist + timedelta(days=1)) - timedelta(hours=5, minutes=30)

    orders = (
        db.query(Order)
        .filter(Order.created_at >= utc_start, Order.created_at < utc_end)
        .all()
    )
    active_orders = [o for o in orders if _canonical_status(o.status) != "Cancelled"]
    cancelled_count = len(orders) - len(active_orders)

    gross_sales = 0.0
    discounts = 0.0
    cod_total = 0.0
    online_total = 0.0
    cod_count = 0
    online_count = 0

    for o in active_orders:
        tot = float(o.total_amount or 0.0)
        disc = float(getattr(o, "discount_amount", 0.0) or 0.0)
        sub = getattr(o, "subtotal_amount", None)
        deliv = float(getattr(o, "delivery_charge", 0.0) or 0.0)
        gross = (float(sub) + deliv) if sub is not None else (tot + disc)
        gross_sales += gross
        discounts += disc
        if (o.payment_method or "cod").strip().lower() in ("upi", "online"):
            online_count += 1
            online_total += tot
        else:
            cod_count += 1
            cod_total += tot

    refunds = 0.0
    completed_returns = db.query(Return).filter(Return.refund_status == "completed").all()
    for r in completed_returns:
        ref_dt = r.updated_at or r.created_at
        if ref_dt and utc_start <= ref_dt < utc_end:
            refunds += float(r.refund_amount if r.refund_amount is not None else (r.order.total_amount if r.order else 0.0))

    net_revenue = round(gross_sales - discounts - refunds, 2)
    period_str = f"{ist_start.strftime('%Y-%m-%d')} to {today_ist.strftime('%Y-%m-%d')}"

    if not active_orders:
        return _resp(
            f"No sales recorded for {label} ({period_str} IST).",
            budget=0.0,
            risk="No active orders in this period.",
            opportunities=[f"Cancelled orders in period: {cancelled_count}." if cancelled_count else "Ask about another date or active offers."],
        )

    answer = (
        f"Sales for {label} ({period_str} IST):\n"
        f"• Orders: {len(active_orders)} active ({cancelled_count} cancelled)\n"
        f"• Net Revenue: ₹{net_revenue:,.2f} (Gross: ₹{gross_sales:,.2f}, Discounts: ₹{discounts:,.2f}, Refunds: ₹{refunds:,.2f})\n"
        f"• COD: {cod_count} orders (₹{cod_total:,.2f}) | Online: {online_count} orders (₹{online_total:,.2f})"
    )
    return _resp(
        answer,
        budget=net_revenue,
        risk="Calculated directly from database orders and refunds.",
        opportunities=["Open /admin/reports for day-by-day breakdowns and invoices."],
    )


def handle_owner_assistant(db: Session, question: str) -> Dict[str, Any]:
    cleaned, tokens = _normalize_text(question)

    if not cleaned:
        return _resp(
            "Please type a question, or try one of these examples:\n" + "\n".join(f"• {q}" for q in _EXAMPLE_QUESTIONS[:6]),
            risk="Waiting for question.",
            opportunities=_EXAMPLE_QUESTIONS[:4],
        )

    # 1. GREETINGS (EN / HI / KN)
    if cleaned in _GREETING_EXACT or (len(tokens) <= 2 and any(t in _GREETING_EXACT for t in tokens)):
        answer = (
            "Hello! I am your ShopSense AI Owner Assistant. Everything I report comes live from your store database.\n"
            "You can ask me in English, Hindi, or Kannada about:\n"
            "• Sales, revenue & orders (today, yesterday, a date like 2026-12-17, this week, this month)\n"
            "• Top-selling products & low stock by size\n"
            "• Pending orders, pending returns & refunds\n"
            "• Coupons used, active offers & latest stock-out alerts"
        )
        return _resp(
            answer,
            risk="Owner Assistant ready.",
            opportunities=["Sales today", "Low stock by size", "Pending returns and refunds", "Latest stock-out alerts"],
        )

    # 2. DATE-SPECIFIC OR PERIOD SALES / REVENUE / ORDERS
    target_date = _extract_date_ist(cleaned, tokens)
    asks_sales_or_orders = _has_match(
        cleaned,
        tokens,
        [
            "sale", "sales", "revenue", "order", "orders", "income", "earning", "earnings",
            "बिक्री", "सेल", "ऑर्डर", "कमाई", "ಮಾರಾಟ", "ಆರ್ಡರ್", "ಆದಾಯ",
        ],
        ["sales", "revenue", "orders", "order", "income"],
    )
    asks_pending = _has_match(
        cleaned,
        tokens,
        ["pending", "unverified", "verification", "waiting", "पेंडिंग", "बकाया", "ಪೆಂಡಿಂಗ್", "ಬಾಕಿ"],
        ["pending", "verification", "unverified"],
    )

    if target_date and (asks_sales_or_orders or not asks_pending):
        rep = build_daily_sales_report(db, target_date)
        if rep["orders_count"] == 0:
            return _resp(
                f"No sales on that date ({rep['date']} IST).",
                budget=0.0,
                risk="Zero orders recorded on this date.",
                opportunities=["Try another date or ask for 'Sales this week'."],
            )
        rev = rep["revenue"]
        cod = rep["payment_breakdown"]["cod"]
        online = rep["payment_breakdown"]["online"]
        top_prods = rep["top_products"][:3]
        top_str = ", ".join(f"{p['product_name']} ({p['units_sold']} units)" for p in top_prods) if top_prods else "None"
        answer = (
            f"Sales report for {rep['date']} (IST):\n"
            f"• Orders placed: {rep['orders_count']}\n"
            f"• Net Revenue: ₹{rev['net_revenue']:,.2f} (Gross: ₹{rev['gross_sales']:,.2f}, Discounts: ₹{rev['coupon_discounts']:,.2f}, Refunds: ₹{rev['refunds_issued']:,.2f})\n"
            f"• COD: {cod['orders_count']} orders (₹{cod['revenue']:,.2f}) | Online: {online['orders_count']} orders (₹{online['revenue']:,.2f})\n"
            f"• Top products: {top_str}"
        )
        return _resp(
            answer,
            budget=rev["net_revenue"],
            risk="Matched directly to Daily Sales Report.",
            opportunities=[f"View full breakdown & invoices on /admin/reports for {rep['date']}."],
        )

    if asks_sales_or_orders and _has_match(cleaned, tokens, ["week", "हफ्ते", "सप्ताह", "ವಾರ"], ["week", "weekly"]):
        return _period_sales_summary(db, 7, "this week")

    if asks_sales_or_orders and _has_match(cleaned, tokens, ["month", "महीने", "माह", "ತಿಂಗಳು"], ["month", "monthly"]):
        return _period_sales_summary(db, 30, "this month")

    if asks_sales_or_orders and _has_match(cleaned, tokens, ["year", "साल", "ವರ್ಷ"], ["year", "yearly"]):
        return _period_sales_summary(db, 365, "this year")

    # 3. LATEST STOCK-OUT ALERTS
    if _has_match(
        cleaned,
        tokens,
        ["alert", "alerts", "stockout", "stock out", "notification", "अलर्ट", "चेतावनी", "ಅಲರ್ಟ್", "ಸೂಚನೆ"],
        ["alert", "alerts", "stockout", "notification", "notifications"],
    ):
        alerts = (
            db.query(AdminNotification)
            .order_by(AdminNotification.is_read.asc(), AdminNotification.created_at.desc(), AdminNotification.id.desc())
            .limit(5)
            .all()
        )
        unread = db.query(AdminNotification).filter(AdminNotification.is_read == False).count()
        if not alerts:
            return _resp("There are no stock-out alerts in the database right now.", risk="No alerts.")
        lines = [
            f"• {a.product.name if a.product else f'Product #{a.product_id}'} ({a.size}): "
            f"{a.current_stock} left, ~{a.days_to_stockout}d to stock-out, restock +{a.suggested_restock_qty}"
            for a in alerts
        ]
        return _resp(
            f"Latest stock-out alerts ({unread} unread):\n" + "\n".join(lines),
            risk=f"{unread} unread stock-out alert(s).",
            opportunities=["Review alerts from the bell icon or run a fresh check."],
        )

    # 4. LOW STOCK BY SIZE / RESTOCK
    if _has_match(
        cleaned,
        tokens,
        ["low stock", "out of stock", "restock", "reorder", "inventory", "stock", "कम स्टॉक", "स्टॉक", "ಕಡಿಮೆ ಸ್ಟಾಕ್", "ಸ್ಟಾಕ್"],
        ["restock", "reorder", "inventory", "stock"],
    ):
        rows = (
            db.query(Inventory, ProductVariant, Product)
            .join(ProductVariant, ProductVariant.id == Inventory.variant_id)
            .join(Product, Product.id == ProductVariant.product_id)
            .filter(Product.is_active == True, Inventory.available_stock <= Inventory.reorder_point)
            .order_by(Inventory.available_stock.asc())
            .limit(10)
            .all()
        )
        if not rows:
            return _resp("All active product sizes are currently above their reorder points.", risk="Healthy stock levels.")
        lines = [
            f"• {p.name} (Size {v.size}): {int(inv.available_stock or 0)} left (reorder at {int(inv.reorder_point or 5)})"
            for inv, v, p in rows
        ]
        return _resp(
            f"Low-stock sizes ({len(rows)} shown):\n" + "\n".join(lines),
            risk=f"{len(rows)} size(s) at or below reorder point.",
            opportunities=["Restock sizes with 0–2 units remaining first."],
        )

    # 5. PENDING RETURNS AND REFUNDS
    if _has_match(
        cleaned,
        tokens,
        ["return", "returns", "refund", "refunds", "exchange", "रिटर्न", "रिफंड", "ರಿಟರ್ನ್", "ರಿಫಂಡ್"],
        ["return", "returns", "refund", "refunds", "exchange"],
    ):
        all_returns = db.query(Return).order_by(Return.created_at.desc()).all()
        pending_returns = [r for r in all_returns if (r.status or "") not in ("Refunded", "Rejected", "Replaced")]
        pending_refunds = [r for r in all_returns if (r.refund_status or "").lower() == "pending" and (r.status or "") != "Rejected"]
        refund_total = sum(float(r.refund_amount or (r.order.total_amount if r.order else 0.0) or 0.0) for r in pending_refunds)

        if not pending_returns and not pending_refunds:
            return _resp("There are no pending returns or pending refunds right now.", risk="Returns queue clear.")

        sample = [
            f"• Order #{r.order.order_number if r.order else r.order_id} ({r.request_type}): {r.status} — {r.reason}"
            for r in pending_returns[:5]
        ]
        answer = (
            f"Returns & Refunds summary:\n"
            f"• Open return/exchange requests: {len(pending_returns)}\n"
            f"• Pending refunds: {len(pending_refunds)} (₹{refund_total:,.2f})\n"
            + ("\n".join(sample) if sample else "")
        )
        return _resp(
            answer.strip(),
            budget=refund_total,
            risk=f"{len(pending_returns)} open return/exchange request(s).",
            opportunities=["Process pending approvals in /admin/returns."],
        )

    # 6. PENDING ORDERS / PAYMENT VERIFICATION
    if asks_pending or _has_match(
        cleaned,
        tokens,
        ["waiting for payment", "payment verification", "unverified", "pending order", "पेंडिंग ऑर्डर", "ಪೆಂಡಿಂಗ್ ಆರ್ಡರ್"],
        ["verification", "unverified", "pending"],
    ):
        orders = db.query(Order).order_by(Order.created_at.desc()).all()
        open_orders = [o for o in orders if _canonical_status(o.status) not in ("Delivered", "Cancelled", "Returned")]
        unverified = [o for o in open_orders if (o.payment_status or "").lower() == "pending" and (o.payment_method or "").lower() in ("upi", "online")]
        total_open = sum(float(o.total_amount or 0.0) for o in open_orders)

        if not open_orders:
            return _resp("There are no pending orders right now.", risk="No open orders.")

        sample = [
            f"• #{o.order_number} ({o.customer_name or 'Customer'}): ₹{float(o.total_amount or 0):,.2f} — {o.status} ({o.payment_method}/{o.payment_status})"
            for o in open_orders[:5]
        ]
        answer = (
            f"Pending orders: {len(open_orders)} open order(s) totaling ₹{total_open:,.2f} "
            f"({len(unverified)} Online/UPI awaiting verification):\n" + "\n".join(sample)
        )
        return _resp(
            answer,
            budget=total_open,
            risk=f"{len(unverified)} online payment(s) awaiting verification.",
            opportunities=["Review and advance orders on /admin/orders."],
        )

    # 7. COUPONS USED
    if _has_match(
        cleaned,
        tokens,
        ["coupon", "coupons", "promo", "कूपन", "ಕೂಪನ್"],
        ["coupon", "coupons", "promo"],
    ):
        orders_with_coupon = db.query(Order).filter(Order.coupon_code.isnot(None)).all()
        usage: Dict[str, Dict[str, Any]] = {}
        for o in orders_with_coupon:
            if _canonical_status(o.status) == "Cancelled":
                continue
            code = o.coupon_code
            if code not in usage:
                usage[code] = {"times": 0, "discount": 0.0}
            usage[code]["times"] += 1
            usage[code]["discount"] += float(o.discount_amount or 0.0)

        if not usage:
            return _resp("No coupons have been used on active orders yet.", risk="No coupon usage recorded.")

        lines = [
            f"• {code}: used {info['times']} time(s), total discount ₹{info['discount']:,.2f}"
            for code, info in sorted(usage.items(), key=lambda kv: kv[1]["times"], reverse=True)
        ]
        return _resp(
            "Coupons used across active orders:\n" + "\n".join(lines),
            risk="Coupon usage from database orders.",
        )

    # 8. ACTIVE OFFERS
    if _has_match(
        cleaned,
        tokens,
        ["offer", "offers", "discount", "discounts", "ऑफर", "छूट", "ಆಫರ್", "ಡಿಸ್ಕೌಂಟ್"],
        ["offer", "offers", "discount", "discounts"],
    ):
        now = datetime.utcnow()
        offers = db.query(Offer).filter(Offer.is_active == True).all()
        active_offers = []
        for off in offers:
            if off.valid_from and off.valid_from > now:
                continue
            if off.valid_until and off.valid_until < now:
                continue
            if off.usage_limit is not None and (off.used_count or 0) >= off.usage_limit:
                continue
            active_offers.append(off)

        if not active_offers:
            return _resp("No active offers are running right now.", risk="No active offers.")

        lines = []
        for off in active_offers:
            val = f"{off.discount_value:g}%" if off.discount_type == "percent" else f"₹{off.discount_value:g}"
            exp = off.valid_until.strftime("%d %b %Y") if off.valid_until else "No expiry"
            lines.append(f"• {off.code} ({off.title}): {val} off, min order ₹{float(off.min_order_amount or 0):,.0f}, valid till {exp}")
        return _resp(
            f"Active offers ({len(active_offers)}):\n" + "\n".join(lines),
            risk="Live offers from database.",
        )

    # 9. TOP-SELLING / BEST-SELLING / SLOW-SELLING PRODUCTS
    if _has_match(
        cleaned,
        tokens,
        [
            "top selling", "best selling", "bestselling", "best seller", "top product", "top products", "best dress",
            "सबसे ज्यादा बिकने", "टॉप प्रोडक्ट", "ಹೆಚ್ಚು ಮಾರಾಟ", "ಟಾಪ್ ಪ್ರಾಡಕ್ಟ್",
        ],
        ["bestselling", "bestseller"],
    ) or (_has_match(cleaned, tokens, ["top", "best"], ["top", "best"]) and _has_match(cleaned, tokens, ["product", "products", "dress", "dresses", "selling", "seller"], ["product", "products", "dress", "selling"])):
        rows = (
            db.query(
                OrderItem.product_id,
                func.sum(OrderItem.quantity).label("units"),
                func.sum(OrderItem.total_price).label("rev"),
            )
            .join(Order, Order.id == OrderItem.order_id)
            .filter(func.lower(Order.status) != "cancelled")
            .group_by(OrderItem.product_id)
            .order_by(func.sum(OrderItem.quantity).desc())
            .limit(5)
            .all()
        )
        if not rows:
            return _resp("No product sales are recorded in the database yet.", risk="No sales data yet.")

        lines = []
        for r in rows:
            prod = db.query(Product).filter(Product.id == r.product_id).first()
            name = prod.name if prod else f"Product #{r.product_id}"
            lines.append(f"• {name}: {int(r.units or 0)} units sold (₹{float(r.rev or 0):,.2f})")
        return _resp("Top-selling products:\n" + "\n".join(lines), risk="Calculated from non-cancelled database orders.")

    if _has_match(
        cleaned,
        tokens,
        ["slow selling", "slowest", "not selling", "unsold", "least selling"],
        ["slowest", "unsold"],
    ):
        prods = db.query(Product).filter(Product.is_active == True).all()
        sales_list = []
        for p in prods:
            units = (
                db.query(func.coalesce(func.sum(OrderItem.quantity), 0))
                .join(Order, Order.id == OrderItem.order_id)
                .filter(OrderItem.product_id == p.id, func.lower(Order.status) != "cancelled")
                .scalar()
                or 0
            )
            sales_list.append((p.name, int(units)))
        sales_list.sort(key=lambda x: x[1])
        if not sales_list:
            return _resp("No active products found in the database.")
        lines = [f"• {name}: {u} units sold" for name, u in sales_list[:5]]
        return _resp("Slowest-selling active products:\n" + "\n".join(lines), risk="Calculated from database orders.")

    # 10. GENERAL SALES SUMMARY IF ASKED WITHOUT DATE
    if asks_sales_or_orders:
        rep = build_daily_sales_report(db, _today_ist_str())
        if rep["orders_count"] == 0:
            return _resp("No sales on that date (today IST). Try asking 'Sales this week' or 'Sales on 2026-12-17'.")
        rev = rep["revenue"]
        return _resp(
            f"Today's sales ({rep['date']} IST): {rep['orders_count']} orders, Net Revenue ₹{rev['net_revenue']:,.2f}.",
            budget=rev["net_revenue"],
        )

    # 11. POLITE FALLBACK
    examples = "\n".join(f"• {q}" for q in _EXAMPLE_QUESTIONS[:8])
    return _resp(
        "Sorry, I didn't quite understand that question. Here are some questions I can answer directly from your store database:\n"
        + examples,
        risk="Question not recognized.",
        opportunities=_EXAMPLE_QUESTIONS[:4],
    )
