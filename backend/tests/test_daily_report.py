import uuid
from datetime import datetime, timedelta
import pytest
from fastapi.testclient import TestClient

from app.main import app, startup_event
from app.config import settings
from app.database.connection import SessionLocal
from app.models.models import Order, OrderItem, Return, Product, ProductVariant, Category, User

client = TestClient(app)


@pytest.fixture(scope="module")
def admin_headers():
    startup_event()
    res = client.post("/auth/admin-verify", json={"password": settings.ADMIN_PASSWORD})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_daily_sales_report_calculations_and_empty_day(admin_headers):
    # Admin route protected
    assert client.get("/admin/reports/daily?date=2020-01-01").status_code == 401

    # Empty day returns zeros
    empty_res = client.get("/admin/reports/daily?date=2020-01-01", headers=admin_headers)
    assert empty_res.status_code == 200
    empty_data = empty_res.json()
    assert empty_data["orders_count"] == 0
    assert empty_data["revenue"]["gross_sales"] == 0.0
    assert empty_data["revenue"]["coupon_discounts"] == 0.0
    assert empty_data["revenue"]["refunds_issued"] == 0.0
    assert empty_data["revenue"]["net_revenue"] == 0.0
    assert empty_data["payment_breakdown"]["cod"]["orders_count"] == 0
    assert empty_data["payment_breakdown"]["online"]["orders_count"] == 0

    # Seed a dedicated historical IST day (2025-06-15) with known orders
    db = SessionLocal()
    uid = uuid.uuid4().hex[:6].upper()
    target_date = "2025-06-15"
    # 12:00 IST on 2025-06-15 = 06:30 UTC
    utc_midday = datetime(2025, 6, 15, 6, 30, 0)
    created_order_ids = []
    try:
        cat = db.query(Category).first()
        admin_u = db.query(User).filter(User.role == "admin").first()
        prod = Product(
            name=f"DailyReport Dress {uid}",
            slug=f"dailyreport-dress-{uid.lower()}",
            description="Test",
            category_id=cat.id,
            price=1000.0,
            original_price=1200.0,
            sku=f"DRP-{uid}",
            is_active=True,
        )
        db.add(prod)
        db.flush()
        var = ProductVariant(product_id=prod.id, size="M", color="Pink", sku_variant=f"DRP-{uid}-M", additional_price=0.0)
        db.add(var)
        db.flush()

        # 1. COD Delivered: subtotal 1000, discount 0, total 1000
        o_cod = Order(
            order_number=f"DR-COD-{uid}",
            user_id=admin_u.id,
            total_amount=1000.0,
            subtotal_amount=1000.0,
            delivery_charge=0.0,
            discount_amount=0.0,
            status="Delivered",
            payment_method="cod",
            payment_status="paid",
            created_at=utc_midday,
        )
        # 2. Online Paid with coupon: subtotal 1500, discount 300, total 1200
        o_online = Order(
            order_number=f"DR-ONL-{uid}",
            user_id=admin_u.id,
            total_amount=1200.0,
            subtotal_amount=1500.0,
            delivery_charge=0.0,
            discount_amount=300.0,
            coupon_code="TEST300",
            status="Confirmed",
            payment_method="upi",
            payment_status="paid",
            created_at=utc_midday + timedelta(minutes=10),
        )
        # 3. Cancelled COD: subtotal 2000, must NOT count in revenue
        o_cancel = Order(
            order_number=f"DR-CAN-{uid}",
            user_id=admin_u.id,
            total_amount=2000.0,
            subtotal_amount=2000.0,
            delivery_charge=0.0,
            discount_amount=0.0,
            status="Cancelled",
            payment_method="cod",
            payment_status="pending",
            created_at=utc_midday + timedelta(minutes=20),
        )
        db.add_all([o_cod, o_online, o_cancel])
        db.flush()
        created_order_ids = [o_cod.id, o_online.id, o_cancel.id]

        oi1 = OrderItem(order_id=o_cod.id, product_id=prod.id, variant_id=var.id, quantity=1, unit_price=1000.0, total_price=1000.0)
        oi2 = OrderItem(order_id=o_online.id, product_id=prod.id, variant_id=var.id, quantity=1, unit_price=1500.0, total_price=1500.0)
        oi3 = OrderItem(order_id=o_cancel.id, product_id=prod.id, variant_id=var.id, quantity=2, unit_price=1000.0, total_price=2000.0)
        db.add_all([oi1, oi2, oi3])
        db.flush()

        # 4. Completed refund on same IST day: 500
        ret = Return(
            order_id=o_cod.id,
            order_item_id=oi1.id,
            request_type="return",
            reason="Size does not fit",
            status="Refunded",
            refund_status="completed",
            refund_amount=500.0,
            created_at=utc_midday + timedelta(minutes=30),
            updated_at=utc_midday + timedelta(minutes=45),
        )
        db.add(ret)
        db.commit()

        rep_res = client.get(f"/admin/reports/daily?date={target_date}", headers=admin_headers)
        assert rep_res.status_code == 200
        rep = rep_res.json()

        assert rep["orders_count"] == 3
        assert rep["status_breakdown"]["Delivered"] == 1
        assert rep["status_breakdown"]["Confirmed"] == 1
        assert rep["status_breakdown"]["Cancelled"] == 1

        # Revenue math: Gross 2500 (1000 + 1500), Discount 300, Refund 500 -> Net 1700
        assert rep["revenue"]["gross_sales"] == 2500.0
        assert rep["revenue"]["coupon_discounts"] == 300.0
        assert rep["revenue"]["refunds_issued"] == 500.0
        assert rep["revenue"]["net_revenue"] == 1700.0

        # COD + Online add up to overall total
        cod = rep["payment_breakdown"]["cod"]
        online = rep["payment_breakdown"]["online"]
        assert cod["orders_count"] + online["orders_count"] == rep["orders_count"]
        assert cod["revenue"] == 1000.0
        assert online["revenue"] == 1200.0
        assert cod["revenue"] + online["revenue"] == rep["revenue"]["gross_sales"] - rep["revenue"]["coupon_discounts"]

        assert any(c["code"] == "TEST300" and c["discount_total"] == 300.0 for c in rep["coupons_used"])
        assert len(rep["returns_and_exchanges"]) == 1

        # CSV download works
        csv_res = client.get(f"/admin/reports/daily/download?date={target_date}&format=csv", headers=admin_headers)
        assert csv_res.status_code == 200
        assert "text/csv" in csv_res.headers.get("content-type", "")
        assert "Net Revenue (INR),1700.0" in csv_res.text
    finally:
        if created_order_ids:
            db.query(Return).filter(Return.order_id.in_(created_order_ids)).delete(synchronize_session=False)
            db.query(OrderItem).filter(OrderItem.order_id.in_(created_order_ids)).delete(synchronize_session=False)
            db.query(Order).filter(Order.id.in_(created_order_ids)).delete(synchronize_session=False)
            db.commit()
        db.close()


def test_combined_invoices_report(admin_headers):
    """5 sample orders on one date give 5 invoices + grand total; cancelled excluded; different date isolated; invoice numbers match."""
    target_date = "2099-02-10"
    other_date = "2099-02-11"
    utc_day1 = datetime(2099, 2, 10, 6, 30, 0)
    utc_day2 = datetime(2099, 2, 11, 6, 30, 0)

    db = SessionLocal()
    created_order_ids = []
    try:
        from app.models.models import User
        user = db.query(User).first()
        prod = db.query(Product).first()
        var = db.query(ProductVariant).filter(ProductVariant.product_id == prod.id).first()

        # 5 valid orders on target_date + 1 cancelled order on target_date + 1 order on other_date
        orders_spec = [
            ("SSAI-INV-TEST-01", "Placed", "cod", "pending", 1000.0, 0.0, utc_day1),
            ("SSAI-INV-TEST-02", "Confirmed", "upi", "verified", 1500.0, 100.0, utc_day1 + timedelta(minutes=5)),
            ("SSAI-INV-TEST-03", "Packed", "cod", "pending", 800.0, 0.0, utc_day1 + timedelta(minutes=10)),
            ("SSAI-INV-TEST-04", "Shipped", "online", "paid", 1200.0, 200.0, utc_day1 + timedelta(minutes=15)),
            ("SSAI-INV-TEST-05", "Delivered", "cod", "paid", 2000.0, 0.0, utc_day1 + timedelta(minutes=20)),
            ("SSAI-INV-TEST-CAN", "Cancelled", "cod", "pending", 999.0, 0.0, utc_day1 + timedelta(minutes=25)),
            ("SSAI-INV-TEST-D2", "Delivered", "upi", "paid", 500.0, 0.0, utc_day2),
        ]

        created_orders = []
        for idx, (inv_num, st, pm, ps, tot, disc, dt) in enumerate(orders_spec):
            o = Order(
                order_number=f"TST-INV-{idx}-{int(datetime.utcnow().timestamp())}",
                invoice_number=inv_num,
                user_id=user.id,
                customer_name=f"Cust {idx}",
                customer_phone="9876543210",
                subtotal_amount=tot + disc,
                discount_amount=disc,
                total_amount=tot,
                status=st,
                payment_method=pm,
                payment_status=ps,
                created_at=dt,
            )
            db.add(o)
            created_orders.append((o, tot + disc))
        db.flush()
        created_order_ids = [o.id for o, _ in created_orders]

        for o, sub in created_orders:
            db.add(OrderItem(
                order_id=o.id,
                product_id=prod.id,
                variant_id=var.id,
                quantity=1,
                unit_price=sub,
                total_price=sub,
            ))
        db.commit()

        # 1. Target date: 5 invoices, grand_total = 1000+1500+800+1200+2000 = 6500
        res1 = client.get(f"/admin/reports/invoices?date={target_date}", headers=admin_headers)
        assert res1.status_code == 200
        data1 = res1.json()
        assert data1["summary"]["invoices_count"] == 5
        assert data1["summary"]["cancelled_count"] == 1
        assert data1["summary"]["grand_total"] == 6500.0
        assert data1["summary"]["total_discounts"] == 300.0
        assert data1["summary"]["cod_total"] + data1["summary"]["online_total"] == 6500.0

        inv_nums = [inv["invoice_number"] for inv in data1["invoices"]]
        assert inv_nums == [
            "SSAI-INV-TEST-01",
            "SSAI-INV-TEST-02",
            "SSAI-INV-TEST-03",
            "SSAI-INV-TEST-04",
            "SSAI-INV-TEST-05",
        ]
        assert "SSAI-INV-TEST-CAN" not in inv_nums
        assert "SSAI-INV-TEST-D2" not in inv_nums
        assert data1["cancelled_orders"][0]["label"] == "Cancelled (no invoice)"

        # Verify invoice number matches customer/admin single invoice endpoint
        first_id = data1["invoices"][0]["order_id"]
        single_res = client.get(f"/admin/invoices/{first_id}", headers=admin_headers)
        assert single_res.status_code == 200
        assert single_res.json()["invoice_number"] == data1["invoices"][0]["invoice_number"]

        # 2. Different date returns only its own invoice
        res2 = client.get(f"/admin/reports/invoices?date={other_date}", headers=admin_headers)
        assert res2.status_code == 200
        data2 = res2.json()
        assert data2["summary"]["invoices_count"] == 1
        assert data2["summary"]["grand_total"] == 500.0
        assert data2["invoices"][0]["invoice_number"] == "SSAI-INV-TEST-D2"

        # 3. Date range returns all 6 non-cancelled invoices
        res_range = client.get(f"/admin/reports/invoices?from={target_date}&to={other_date}", headers=admin_headers)
        assert res_range.status_code == 200
        assert res_range.json()["summary"]["invoices_count"] == 6
        assert res_range.json()["summary"]["grand_total"] == 7000.0

        # 4. Download endpoint returns print-ready HTML with cover + 5 invoices, excluding cancelled invoice
        dl_res = client.get(f"/admin/reports/invoices/download?date={target_date}&format=pdf", headers=admin_headers)
        assert dl_res.status_code == 200
        assert "text/html" in dl_res.headers.get("content-type", "")
        assert "Sales Invoices Summary" in dl_res.text
        assert "SSAI-INV-TEST-01" in dl_res.text
        assert "SSAI-INV-TEST-05" in dl_res.text
        assert "Cancelled (no invoice)" in dl_res.text
        assert "SSAI-INV-TEST-CAN" not in dl_res.text
    finally:
        if created_order_ids:
            db.query(OrderItem).filter(OrderItem.order_id.in_(created_order_ids)).delete(synchronize_session=False)
            db.query(Order).filter(Order.id.in_(created_order_ids)).delete(synchronize_session=False)
            db.commit()
        db.close()
