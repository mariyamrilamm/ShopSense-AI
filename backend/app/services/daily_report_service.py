import csv
import html
import io
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.models.models import Order, Return, ProductVariant, Product


def _today_ist_str() -> str:
    now_ist = datetime.utcnow() + timedelta(hours=5, minutes=30)
    return now_ist.strftime("%Y-%m-%d")


def _ist_day_bounds_utc(date_str: Optional[str]) -> tuple[str, datetime, datetime]:
    target = (date_str or "").strip() or _today_ist_str()
    try:
        ist_start = datetime.strptime(target, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Expected YYYY-MM-DD.")
    utc_start = ist_start - timedelta(hours=5, minutes=30)
    utc_end = utc_start + timedelta(days=1)
    return target, utc_start, utc_end


def _canonical_status(status_str: Optional[str]) -> str:
    s = (status_str or "").strip().lower()
    if s in ("placed", "placed (cod)", "payment pending verification", "pending"):
        return "Placed"
    if s in ("confirmed", "verified", "processing"):
        return "Confirmed"
    if s == "packed":
        return "Packed"
    if s in ("out for delivery", "shipped"):
        return "Shipped"
    if s == "delivered":
        return "Delivered"
    if s == "returned":
        return "Returned"
    if s in ("cancelled", "payment rejected", "refunded"):
        return "Cancelled"
    return status_str or "Placed"


def build_daily_sales_report(db: Session, date_str: Optional[str] = None) -> Dict[str, Any]:
    """Build a one-day sales report in Asia/Kolkata time strictly from DB records."""
    target_date, utc_start, utc_end = _ist_day_bounds_utc(date_str)

    orders = (
        db.query(Order)
        .filter(Order.created_at >= utc_start, Order.created_at < utc_end)
        .order_by(Order.created_at.desc())
        .all()
    )

    status_counts = {
        "Placed": 0,
        "Confirmed": 0,
        "Packed": 0,
        "Shipped": 0,
        "Delivered": 0,
        "Cancelled": 0,
        "Returned": 0,
    }

    gross_sales = 0.0
    coupon_discounts = 0.0

    cod_count = 0
    cod_revenue = 0.0
    cod_payment_states: Counter = Counter()

    online_count = 0
    online_revenue = 0.0
    online_payment_states: Counter = Counter()

    items_by_prod_size: Dict[tuple, Dict[str, Any]] = {}
    top_products_map: Dict[tuple, Dict[str, Any]] = {}
    coupons_map: Dict[str, Dict[str, Any]] = {}

    for o in orders:
        canon = _canonical_status(o.status)
        if canon in status_counts:
            status_counts[canon] += 1
        else:
            status_counts[canon] = status_counts.get(canon, 0) + 1

        is_cancelled = canon == "Cancelled"
        is_online = (o.payment_method or "cod").strip().lower() in ("upi", "online")
        pay_state = (o.payment_status or "pending").strip().lower()

        if is_online:
            online_count += 1
            online_payment_states[pay_state] += 1
        else:
            cod_count += 1
            cod_payment_states[pay_state] += 1

        if is_cancelled:
            continue

        order_total = float(o.total_amount or 0.0)
        order_disc = float(getattr(o, "discount_amount", 0.0) or 0.0)
        order_gross = float(getattr(o, "subtotal_amount", None) if getattr(o, "subtotal_amount", None) is not None else (order_total + order_disc))
        # Ensure gross includes delivery charge if total_amount = (subtotal - disc) + delivery
        if getattr(o, "subtotal_amount", None) is not None:
            order_gross = float(o.subtotal_amount) + float(getattr(o, "delivery_charge", 0.0) or 0.0)

        gross_sales += order_gross
        coupon_discounts += order_disc

        if is_online:
            online_revenue += order_total
        else:
            cod_revenue += order_total

        if getattr(o, "coupon_code", None):
            code = o.coupon_code
            if code not in coupons_map:
                coupons_map[code] = {"code": code, "times_used": 0, "discount_total": 0.0}
            coupons_map[code]["times_used"] += 1
            coupons_map[code]["discount_total"] = round(coupons_map[code]["discount_total"] + order_disc, 2)

        for it in o.items:
            prod_name = it.product.name if it.product else f"Product #{it.product_id}"
            size_val = it.variant.size if it.variant else "Free Size"
            key = (it.product_id, prod_name, size_val)
            if key not in items_by_prod_size:
                items_by_prod_size[key] = {
                    "product_id": it.product_id,
                    "product_name": prod_name,
                    "size": size_val,
                    "units_sold": 0,
                    "amount": 0.0,
                }
            items_by_prod_size[key]["units_sold"] += int(it.quantity or 0)
            items_by_prod_size[key]["amount"] = round(items_by_prod_size[key]["amount"] + float(it.total_price or 0.0), 2)

            pkey = (it.product_id, prod_name)
            if pkey not in top_products_map:
                top_products_map[pkey] = {
                    "product_id": it.product_id,
                    "product_name": prod_name,
                    "units_sold": 0,
                    "amount": 0.0,
                }
            top_products_map[pkey]["units_sold"] += int(it.quantity or 0)
            top_products_map[pkey]["amount"] = round(top_products_map[pkey]["amount"] + float(it.total_price or 0.0), 2)

    # Refunds completed on this IST day
    completed_returns = (
        db.query(Return)
        .filter(Return.refund_status == "completed")
        .all()
    )
    refunds_issued = 0.0
    for ret in completed_returns:
        ref_dt = ret.updated_at or ret.created_at
        if ref_dt and utc_start <= ref_dt < utc_end:
            amt = float(ret.refund_amount) if ret.refund_amount is not None else float(ret.order.total_amount if ret.order else 0.0)
            refunds_issued += amt

    # Returns & exchanges requested on this IST day
    day_returns = (
        db.query(Return)
        .filter(Return.created_at >= utc_start, Return.created_at < utc_end)
        .order_by(Return.created_at.desc())
        .all()
    )
    returns_out = [
        {
            "id": r.id,
            "order_number": r.order.order_number if r.order else f"#{r.order_id}",
            "request_type": r.request_type or "return",
            "reason": r.reason,
            "status": r.status,
            "refund_amount": float(r.refund_amount or 0.0),
            "refund_status": r.refund_status or "pending",
        }
        for r in day_returns
    ]

    # Low-stock sizes right now
    low_stock_rows = []
    variants = (
        db.query(ProductVariant)
        .join(Product, Product.id == ProductVariant.product_id)
        .filter(Product.is_active == True)
        .all()
    )
    for var in variants:
        inv = var.inventory
        if not inv:
            continue
        if int(inv.available_stock or 0) <= int(inv.reorder_point or 5):
            low_stock_rows.append({
                "product_id": var.product_id,
                "product_name": var.product.name if var.product else f"Product #{var.product_id}",
                "size": var.size,
                "available_stock": int(inv.available_stock or 0),
                "reorder_point": int(inv.reorder_point or 5),
            })

    gross_sales = round(gross_sales, 2)
    coupon_discounts = round(coupon_discounts, 2)
    refunds_issued = round(refunds_issued, 2)
    net_revenue = round(gross_sales - coupon_discounts - refunds_issued, 2)

    items_sold = sorted(items_by_prod_size.values(), key=lambda x: (x["units_sold"], x["amount"]), reverse=True)
    top_products = sorted(top_products_map.values(), key=lambda x: (x["units_sold"], x["amount"]), reverse=True)[:5]
    coupons_used = sorted(coupons_map.values(), key=lambda x: x["times_used"], reverse=True)

    return {
        "date": target_date,
        "timezone": "Asia/Kolkata",
        "orders_count": len(orders),
        "status_breakdown": status_counts,
        "revenue": {
            "gross_sales": gross_sales,
            "coupon_discounts": coupon_discounts,
            "refunds_issued": refunds_issued,
            "net_revenue": net_revenue,
        },
        "payment_breakdown": {
            "cod": {
                "orders_count": cod_count,
                "revenue": round(cod_revenue, 2),
                "payment_states": dict(cod_payment_states),
            },
            "online": {
                "orders_count": online_count,
                "revenue": round(online_revenue, 2),
                "payment_states": dict(online_payment_states),
            },
        },
        "items_sold": items_sold,
        "top_products": top_products,
        "coupons_used": coupons_used,
        "returns_and_exchanges": returns_out,
        "low_stock_sizes": low_stock_rows,
    }


def daily_report_to_csv(report: Dict[str, Any]) -> str:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Daily Sales Report", report["date"], report["timezone"]])
    w.writerow([])
    w.writerow(["Metric", "Value"])
    w.writerow(["Orders Placed", report["orders_count"]])
    w.writerow(["Gross Sales (INR)", report["revenue"]["gross_sales"]])
    w.writerow(["Coupon Discounts (INR)", report["revenue"]["coupon_discounts"]])
    w.writerow(["Refunds Issued (INR)", report["revenue"]["refunds_issued"]])
    w.writerow(["Net Revenue (INR)", report["revenue"]["net_revenue"]])
    w.writerow(["COD Orders", report["payment_breakdown"]["cod"]["orders_count"]])
    w.writerow(["COD Revenue (INR)", report["payment_breakdown"]["cod"]["revenue"]])
    w.writerow(["Online Orders", report["payment_breakdown"]["online"]["orders_count"]])
    w.writerow(["Online Revenue (INR)", report["payment_breakdown"]["online"]["revenue"]])
    w.writerow([])
    w.writerow(["Items Sold - Product", "Size", "Units", "Amount (INR)"])
    for item in report["items_sold"]:
        w.writerow([item["product_name"], item["size"], item["units_sold"], item["amount"]])
    w.writerow([])
    w.writerow(["Coupons Used - Code", "Times Used", "Discount Total (INR)"])
    for c in report["coupons_used"]:
        w.writerow([c["code"], c["times_used"], c["discount_total"]])
    w.writerow([])
    w.writerow(["Returns/Exchanges - Order #", "Type", "Reason", "Status"])
    for r in report["returns_and_exchanges"]:
        w.writerow([r["order_number"], r["request_type"], r["reason"], r["status"]])
    w.writerow([])
    w.writerow(["Low Stock - Product", "Size", "Available", "Reorder Point"])
    for ls in report["low_stock_sizes"]:
        w.writerow([ls["product_name"], ls["size"], ls["available_stock"], ls["reorder_point"]])
    return buf.getvalue()


def _ist_range_bounds_utc(
    date_str: Optional[str] = None,
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
) -> tuple[str, str, str, datetime, datetime]:
    """Return (from_date, to_date, label, utc_start, utc_end) using Asia/Kolkata boundaries."""
    f_clean = (from_str or "").strip()
    t_clean = (to_str or "").strip()
    if f_clean or t_clean:
        from_date = f_clean or t_clean or _today_ist_str()
        to_date = t_clean or f_clean or _today_ist_str()
        try:
            ist_start = datetime.strptime(from_date, "%Y-%m-%d")
            ist_end_day = datetime.strptime(to_date, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid date format. Expected YYYY-MM-DD.")
        if ist_end_day < ist_start:
            raise HTTPException(status_code=400, detail="'from' date must not be after 'to' date.")
        utc_start = ist_start - timedelta(hours=5, minutes=30)
        utc_end = (ist_end_day + timedelta(days=1)) - timedelta(hours=5, minutes=30)
        label = from_date if from_date == to_date else f"{from_date} to {to_date}"
        return from_date, to_date, label, utc_start, utc_end

    target, utc_start, utc_end = _ist_day_bounds_utc(date_str)
    return target, target, target, utc_start, utc_end


def _format_ist_datetime(utc_iso: Optional[str]) -> str:
    if not utc_iso:
        return "—"
    try:
        dt = datetime.strptime(utc_iso, "%Y-%m-%dT%H:%M:%SZ") + timedelta(hours=5, minutes=30)
        return dt.strftime("%d %b %Y, %I:%M %p IST")
    except Exception:
        return utc_iso


def build_invoices_report(
    db: Session,
    date_str: Optional[str] = None,
    from_str: Optional[str] = None,
    to_str: Optional[str] = None,
) -> Dict[str, Any]:
    """Build combined invoice report for a date or date range in Asia/Kolkata time."""
    from app.api.chat_orders import build_invoice_payload

    from_date, to_date, label, utc_start, utc_end = _ist_range_bounds_utc(date_str, from_str, to_str)

    orders = (
        db.query(Order)
        .filter(Order.created_at >= utc_start, Order.created_at < utc_end)
        .order_by(Order.created_at.asc(), Order.id.asc())
        .all()
    )

    invoices: List[Dict[str, Any]] = []
    cancelled_orders: List[Dict[str, Any]] = []

    total_sales = 0.0
    total_discounts = 0.0
    total_refunds = 0.0
    grand_total = 0.0
    cod_count = 0
    cod_total = 0.0
    online_count = 0
    online_total = 0.0

    for o in orders:
        canon = _canonical_status(o.status)
        if canon == "Cancelled":
            cancelled_orders.append({
                "order_id": o.id,
                "order_number": o.order_number,
                "customer_name": o.customer_name or "Customer",
                "customer_phone": o.customer_phone or "",
                "total_amount": round(float(o.total_amount or 0.0), 2),
                "status": o.status or "Cancelled",
                "label": "Cancelled (no invoice)",
                "created_at": o.created_at.strftime("%Y-%m-%dT%H:%M:%SZ") if o.created_at else None,
            })
            continue

        payload = build_invoice_payload(o, db)

        # Check return / refund state
        order_returns = list(getattr(o, "returns", []) or [])
        refund_amt = 0.0
        has_completed_refund = False
        for r in order_returns:
            if (r.refund_status or "").lower() == "completed" or (r.status or "").lower() == "refunded":
                has_completed_refund = True
                refund_amt += float(r.refund_amount if r.refund_amount is not None else (o.total_amount or 0.0))

        is_returned = canon == "Returned" or has_completed_refund
        if is_returned and refund_amt == 0.0 and order_returns:
            refund_amt = sum(float(r.refund_amount or 0.0) for r in order_returns)

        payload["is_returned"] = is_returned
        payload["refund_amount"] = round(refund_amt, 2)
        if is_returned:
            payload["status"] = "Returned"

        invoices.append(payload)

        inv_total = float(payload["grand_total"] or 0.0)
        inv_disc = float(payload["discount_amount"] or 0.0)
        inv_sales = round(inv_total + inv_disc, 2)

        total_sales += inv_sales
        total_discounts += inv_disc
        total_refunds += refund_amt
        grand_total += inv_total

        if payload["payment_channel"] == "Online":
            online_count += 1
            online_total += inv_total
        else:
            cod_count += 1
            cod_total += inv_total

    return {
        "date": label,
        "from_date": from_date,
        "to_date": to_date,
        "timezone": "Asia/Kolkata",
        "summary": {
            "invoices_count": len(invoices),
            "cancelled_count": len(cancelled_orders),
            "total_sales": round(total_sales, 2),
            "total_discounts": round(total_discounts, 2),
            "total_refunds": round(total_refunds, 2),
            "cod_count": cod_count,
            "cod_total": round(cod_total, 2),
            "online_count": online_count,
            "online_total": round(online_total, 2),
            "grand_total": round(grand_total, 2),
        },
        "invoices": invoices,
        "cancelled_orders": cancelled_orders,
    }


def _esc(val: Any) -> str:
    return html.escape(str(val if val is not None else ""))


def _fmt_inr(val: Any) -> str:
    return f"₹{float(val or 0.0):,.2f}"


def invoices_report_to_html(report: Dict[str, Any], auto_print: bool = False) -> str:
    """Render a print-ready HTML file: 1 cover/summary page followed by 1 invoice per page."""
    s = report["summary"]
    invoices = report["invoices"]
    cancelled = report["cancelled_orders"]
    date_label = _esc(report["date"])

    cancelled_html = ""
    if cancelled:
        rows = "".join(
            f"""
            <tr>
              <td>{_esc(c['order_number'])}</td>
              <td>{_esc(c['customer_name'])}</td>
              <td>{_esc(c['customer_phone'] or '—')}</td>
              <td class="num">{_fmt_inr(c['total_amount'])}</td>
              <td><span class="badge badge-cancel">{_esc(c['label'])}</span></td>
            </tr>
            """
            for c in cancelled
        )
        cancelled_html = f"""
        <div class="section">
          <h3>Cancelled (no invoice)</h3>
          <table>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Phone</th>
                <th class="num">Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>{rows}</tbody>
          </table>
        </div>
        """

    invoice_pages_html = ""
    for idx, inv in enumerate(invoices):
        is_last = idx == len(invoices) - 1
        page_cls = "page" if is_last else "page page-break"
        shop = inv.get("shop") or {}
        addr = inv.get("shipping_address") or {}
        addr_lines = [addr.get("address"), f"Pincode: {addr['pincode']}" if addr.get("pincode") else ""]
        addr_str = ", ".join([x for x in addr_lines if x])

        returned_badge = ""
        refund_row = ""
        if inv.get("is_returned"):
            returned_badge = '<span class="badge badge-return">Returned</span>'
            refund_row = f"""
            <tr class="refund-row">
              <td colspan="5">Refund Amount</td>
              <td class="num">-{_fmt_inr(inv.get('refund_amount', 0))}</td>
            </tr>
            """

        disc_row = ""
        if float(inv.get("discount_amount") or 0) > 0:
            code_txt = f" ({_esc(inv['coupon_code'])})" if inv.get("coupon_code") else ""
            disc_row = f"""
            <tr class="disc-row">
              <td colspan="5">Coupon Discount{code_txt}</td>
              <td class="num">-{_fmt_inr(inv['discount_amount'])}</td>
            </tr>
            """

        item_rows = "".join(
            f"""
            <tr>
              <td>{i + 1}</td>
              <td><strong>{_esc(it['product_name'])}</strong>{f" <span class='muted'>({_esc(it['color'])})</span>" if it.get('color') else ""}</td>
              <td>{_esc(it.get('size') or 'Free Size')}</td>
              <td class="num">{int(it.get('quantity') or 0)}</td>
              <td class="num">{_fmt_inr(it.get('unit_price'))}</td>
              <td class="num"><strong>{_fmt_inr(it.get('line_total'))}</strong></td>
            </tr>
            """
            for i, it in enumerate(inv.get("items") or [])
        )

        gst_line = f"<div class='mono'>GSTIN: {_esc(shop['gst_number'])}</div>" if shop.get("gst_number") else ""
        shop_addr = f"<div class='muted'>{_esc(shop['shop_address'])}</div>" if shop.get("shop_address") else ""
        shop_phone = f"<div class='muted'>Phone: {_esc(shop['shop_phone'])}</div>" if shop.get("shop_phone") else ""

        invoice_pages_html += f"""
        <section class="{page_cls} invoice-card">
          <div class="inv-header">
            <div>
              <h2 class="shop-name">{_esc(shop.get('shop_name') or 'ShopSense AI')}</h2>
              {shop_addr}
              {shop_phone}
              {gst_line}
            </div>
            <div class="inv-meta">
              <div class="inv-tag">Tax / Retail Invoice {returned_badge}</div>
              <div class="inv-num">{_esc(inv['invoice_number'])}</div>
              <div class="muted">Order #{_esc(inv['order_number'])}</div>
              <div class="muted">{_esc(_format_ist_datetime(inv.get('created_at')))}</div>
              <div>Status: <strong>{_esc(inv.get('status'))}</strong></div>
            </div>
          </div>

          <div class="two-col">
            <div class="box">
              <div class="box-title">Billed To</div>
              <div><strong>{_esc(inv.get('customer_name'))}</strong></div>
              <div class="muted">Phone: {_esc(inv.get('customer_phone') or '—')}</div>
              {f"<div class='muted'>{_esc(addr_str)}</div>" if addr_str else ""}
            </div>
            <div class="box">
              <div class="box-title">Payment &amp; Delivery</div>
              <div>Payment: <strong>{_esc(inv.get('payment_channel'))}</strong> ({_esc(inv.get('payment_status'))})</div>
              <div>Delivery Est: <strong>{_esc(inv.get('delivery_estimate'))}</strong></div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Item</th>
                <th>Size</th>
                <th class="num">Qty</th>
                <th class="num">Rate</th>
                <th class="num">Amount</th>
              </tr>
            </thead>
            <tbody>
              {item_rows}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="5">Subtotal</td>
                <td class="num">{_fmt_inr(inv.get('subtotal'))}</td>
              </tr>
              {disc_row}
              <tr>
                <td colspan="5">Delivery Charge</td>
                <td class="num">{_fmt_inr(inv.get('delivery_charge'))}</td>
              </tr>
              <tr class="grand-row">
                <td colspan="5">Grand Total</td>
                <td class="num">{_fmt_inr(inv.get('grand_total'))}</td>
              </tr>
              {refund_row}
            </tfoot>
          </table>

          <div class="inv-footer">
            Thank you for shopping with {_esc(shop.get('shop_name') or 'ShopSense AI')}!
          </div>
        </section>
        """

    cover_cls = "page page-break" if invoices else "page"
    auto_script = "<script>window.addEventListener('load', function(){ setTimeout(function(){ window.print(); }, 250); });</script>" if auto_print else ""

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Invoices Report - {date_label}</title>
  <style>
    @page {{ size: A4; margin: 14mm; }}
    * {{ box-sizing: border-box; }}
    body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 20px; font-size: 13px; }}
    .toolbar {{ max-width: 820px; margin: 0 auto 16px; display: flex; justify-content: space-between; align-items: center; background: #fff; padding: 12px 16px; border: 1px solid #e2e8f0; border-radius: 10px; }}
    .btn {{ background: #008069; color: #fff; border: none; padding: 9px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 13px; }}
    .page {{ max-width: 820px; margin: 0 auto 24px; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px; }}
    .page-break {{ page-break-after: always; break-after: page; }}
    .cover-title {{ font-size: 24px; margin: 0 0 4px; color: #0f172a; }}
    .muted {{ color: #475569; font-size: 12px; }}
    .mono {{ font-family: monospace; font-size: 12px; font-weight: 600; }}
    .kpi-grid {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 20px 0; }}
    .kpi {{ border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; background: #f8fafc; }}
    .kpi-label {{ font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; font-weight: 700; }}
    .kpi-val {{ font-size: 18px; font-weight: 800; margin-top: 4px; color: #0f172a; }}
    .section {{ margin-top: 22px; }}
    .section h3 {{ font-size: 14px; margin: 0 0 8px; }}
    table {{ width: 100%; border-collapse: collapse; margin-top: 10px; }}
    th, td {{ border-bottom: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; font-size: 12px; }}
    th {{ background: #f1f5f9; font-weight: 700; color: #334155; text-transform: uppercase; font-size: 11px; }}
    .num {{ text-align: right; }}
    tfoot td {{ border-bottom: none; padding-top: 6px; padding-bottom: 6px; }}
    .grand-row td {{ border-top: 2px solid #0f172a; font-size: 14px; font-weight: 800; padding-top: 10px; }}
    .disc-row td {{ color: #047857; font-weight: 600; }}
    .refund-row td {{ color: #b91c1c; font-weight: 700; }}
    .inv-header {{ display: flex; justify-content: space-between; gap: 16px; border-bottom: 1px solid #cbd5e1; padding-bottom: 14px; margin-bottom: 16px; }}
    .shop-name {{ margin: 0 0 4px; font-size: 20px; }}
    .inv-meta {{ text-align: right; }}
    .inv-tag {{ font-size: 11px; text-transform: uppercase; font-weight: 700; color: #64748b; }}
    .inv-num {{ font-family: monospace; font-size: 16px; font-weight: 800; margin: 3px 0; }}
    .two-col {{ display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px; }}
    .box {{ border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }}
    .box-title {{ font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; font-weight: 700; margin-bottom: 4px; }}
    .badge {{ display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 800; text-transform: uppercase; }}
    .badge-cancel {{ background: #ffe4e6; color: #9f1239; border: 1px solid #fda4af; }}
    .badge-return {{ background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; }}
    .inv-footer {{ margin-top: 20px; padding-top: 12px; border-top: 1px dashed #cbd5e1; text-align: center; font-size: 12px; color: #475569; }}
    @media print {{
      body {{ background: #fff; padding: 0; }}
      .no-print {{ display: none !important; }}
      .page {{ border: none; border-radius: 0; margin: 0; padding: 0; max-width: none; }}
    }}
  </style>
  {auto_script}
</head>
<body>
  <div class="toolbar no-print">
    <div><strong>Combined Invoices Report</strong> — {date_label} ({s['invoices_count']} invoices)</div>
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>

  <section class="{cover_cls}">
    <h1 class="cover-title">Sales Invoices Summary</h1>
    <div class="muted">Period: <strong>{date_label}</strong> (Asia/Kolkata)</div>

    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-label">Invoices</div>
        <div class="kpi-val">{s['invoices_count']}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Total Sales</div>
        <div class="kpi-val">{_fmt_inr(s['total_sales'])}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Total Discounts</div>
        <div class="kpi-val">{_fmt_inr(s['total_discounts'])}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">COD ({s['cod_count']} orders)</div>
        <div class="kpi-val">{_fmt_inr(s['cod_total'])}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Online ({s['online_count']} orders)</div>
        <div class="kpi-val">{_fmt_inr(s['online_total'])}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Grand Total</div>
        <div class="kpi-val">{_fmt_inr(s['grand_total'])}</div>
      </div>
    </div>

    {f"<div class='muted'>No sales invoices for this date.</div>" if not invoices else ""}
    {cancelled_html}
  </section>

  {invoice_pages_html}
</body>
</html>"""

