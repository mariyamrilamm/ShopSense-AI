import datetime
import random
from sqlalchemy.orm import Session
from app.models.models import Order, OrderItem, Product, ProductVariant, PriceRecommendation, User

def seed_12_weeks_sales_data(db: Session):
    """
    Seeds realistic 12-week sales history marked as demo data,
    plus pending verification orders and pricing recommendations.
    """
    # 1. Clean previous demo orders and demo price recommendations
    existing_demo_orders = db.query(Order).filter(Order.order_number.like("DEMO-%")).all()
    for o in existing_demo_orders:
        db.delete(o)
    db.query(PriceRecommendation).delete()
    db.commit()

    now = datetime.datetime.utcnow()
    user = db.query(User).filter(User.role == "customer").first()
    user_id = user.id if user else 1

    # Product references
    # ID 17: Vintage Washed Button-Down Denim Dress (Fast seller #1)
    # ID 18: Celestial Blue Flowy Maxi Gown (Fast seller #2)
    # ID 19: Embroidered Sage Green Straight Kurta (Steady / Unchanged)
    # ID 20: Royal Ivory Zari Embroidered Salwar Suit (Slow seller #1)
    # ID 21: Flared Crepe Modest Abaya (Out of stock, 0 sales)
    # ID 22: Bridal Champagne Lace Wedding Gown (Steady / Unchanged)
    # ID 28: Rose Pink Silk Festive Anarkali (Slow seller #2)

    products_map = {p.id: p for p in db.query(Product).all()}
    variants_by_prod = {}
    for pv in db.query(ProductVariant).all():
        variants_by_prod.setdefault(pv.product_id, []).append(pv)

    customer_names = [
        "Priya Verma", "Ananya Rao", "Rohan Mehta", "Sneha Kapoor", 
        "Divya Patel", "Aarav Sharma", "Neha Joshi", "Kavya Menon",
        "Tanvi Kulkarni", "Aditi Deshmukh", "Pooja Hegde", "Meera Nair"
    ]

    orders_to_add = []
    order_items_to_add = []

    order_seq = 1000

    # Weekly sales schedule over 12 weeks:
    # Prod 17: ~3-4 sales per week (total ~42)
    # Prod 18: ~2-3 sales per week (total ~30)
    # Prod 19: ~1-2 sales per week (total ~15)
    # Prod 22: ~0-1 sales per week (total ~6)
    # Prod 20: 1 sale total (week 8)
    # Prod 28: 1 sale total (week 9)
    # Prod 21: 0 sales

    for week in range(12, 0, -1):
        week_start = now - datetime.timedelta(weeks=week)
        
        # Product 17 sales this week (3-4 orders)
        p17 = products_map.get(17)
        if p17 and 17 in variants_by_prod:
            n_orders = random.randint(3, 4)
            for _ in range(n_orders):
                order_seq += 1
                days_offset = random.randint(0, 6)
                order_time = week_start + datetime.timedelta(days=days_offset, hours=random.randint(9, 20), minutes=random.randint(0, 59))
                cust = random.choice(customer_names)
                v = random.choice(variants_by_prod[17])
                ord_obj = Order(
                    order_number=f"DEMO-{order_seq}",
                    user_id=user_id,
                    total_amount=p17.price,
                    status="Verified",
                    payment_status="paid",
                    payment_method="upi" if random.random() > 0.4 else "cod",
                    customer_name=f"{cust} (Demo Data)",
                    customer_phone="9876543210",
                    created_at=order_time
                )
                db.add(ord_obj)
                db.flush()
                item = OrderItem(
                    order_id=ord_obj.id,
                    product_id=p17.id,
                    variant_id=v.id,
                    quantity=1,
                    unit_price=p17.price,
                    total_price=p17.price
                )
                db.add(item)

        # Product 18 sales this week (2-3 orders)
        p18 = products_map.get(18)
        if p18 and 18 in variants_by_prod:
            n_orders = random.randint(2, 3)
            for _ in range(n_orders):
                order_seq += 1
                days_offset = random.randint(0, 6)
                order_time = week_start + datetime.timedelta(days=days_offset, hours=random.randint(9, 20), minutes=random.randint(0, 59))
                cust = random.choice(customer_names)
                v = random.choice(variants_by_prod[18])
                ord_obj = Order(
                    order_number=f"DEMO-{order_seq}",
                    user_id=user_id,
                    total_amount=p18.price,
                    status="Verified",
                    payment_status="paid",
                    payment_method="upi" if random.random() > 0.4 else "cod",
                    customer_name=f"{cust} (Demo Data)",
                    customer_phone="9876543210",
                    created_at=order_time
                )
                db.add(ord_obj)
                db.flush()
                item = OrderItem(
                    order_id=ord_obj.id,
                    product_id=p18.id,
                    variant_id=v.id,
                    quantity=1,
                    unit_price=p18.price,
                    total_price=p18.price
                )
                db.add(item)

        # Product 19 sales this week (1-2 orders)
        p19 = products_map.get(19)
        if p19 and 19 in variants_by_prod and (week % 2 == 0 or week <= 4):
            order_seq += 1
            days_offset = random.randint(0, 6)
            order_time = week_start + datetime.timedelta(days=days_offset, hours=random.randint(9, 20))
            cust = random.choice(customer_names)
            v = random.choice(variants_by_prod[19])
            ord_obj = Order(
                order_number=f"DEMO-{order_seq}",
                user_id=user_id,
                total_amount=p19.price,
                status="Verified",
                payment_status="paid",
                payment_method="cod",
                customer_name=f"{cust} (Demo Data)",
                customer_phone="9876543210",
                created_at=order_time
            )
            db.add(ord_obj)
            db.flush()
            item = OrderItem(
                order_id=ord_obj.id,
                product_id=p19.id,
                variant_id=v.id,
                quantity=1,
                unit_price=p19.price,
                total_price=p19.price
            )
            db.add(item)

        # Product 22 sales (about 6 total across 12 weeks)
        p22 = products_map.get(22)
        if p22 and 22 in variants_by_prod and week in [1, 3, 5, 7, 9, 11]:
            order_seq += 1
            order_time = week_start + datetime.timedelta(days=random.randint(0, 5), hours=random.randint(10, 18))
            cust = random.choice(customer_names)
            v = random.choice(variants_by_prod[22])
            ord_obj = Order(
                order_number=f"DEMO-{order_seq}",
                user_id=user_id,
                total_amount=p22.price,
                status="Verified",
                payment_status="paid",
                payment_method="upi",
                customer_name=f"{cust} (Demo Data)",
                customer_phone="9876543210",
                created_at=order_time
            )
            db.add(ord_obj)
            db.flush()
            item = OrderItem(
                order_id=ord_obj.id,
                product_id=p22.id,
                variant_id=v.id,
                quantity=1,
                unit_price=p22.price,
                total_price=p22.price
            )
            db.add(item)

    # Slow-selling single orders
    p20 = products_map.get(20)
    if p20 and 20 in variants_by_prod:
        order_seq += 1
        ord_obj = Order(
            order_number=f"DEMO-{order_seq}",
            user_id=user_id,
            total_amount=p20.price,
            status="Verified",
            payment_status="paid",
            payment_method="cod",
            customer_name="Ritu Sen (Demo Data)",
            customer_phone="9876543210",
            created_at=now - datetime.timedelta(weeks=8)
        )
        db.add(ord_obj)
        db.flush()
        db.add(OrderItem(
            order_id=ord_obj.id,
            product_id=p20.id,
            variant_id=variants_by_prod[20][0].id,
            quantity=1,
            unit_price=p20.price,
            total_price=p20.price
        ))

    p28 = products_map.get(28)
    if p28 and 28 in variants_by_prod:
        order_seq += 1
        ord_obj = Order(
            order_number=f"DEMO-{order_seq}",
            user_id=user_id,
            total_amount=p28.price,
            status="Verified",
            payment_status="paid",
            payment_method="cod",
            customer_name="Sunita Rao (Demo Data)",
            customer_phone="9876543210",
            created_at=now - datetime.timedelta(weeks=6)
        )
        db.add(ord_obj)
        db.flush()
        db.add(OrderItem(
            order_id=ord_obj.id,
            product_id=p28.id,
            variant_id=variants_by_prod[28][0].id,
            quantity=1,
            unit_price=p28.price,
            total_price=p28.price
        ))

    # Add today's orders & pending verification orders
    # 1. Today verified order
    p17 = products_map.get(17)
    if p17 and 17 in variants_by_prod:
        order_seq += 1
        today_paid = Order(
            order_number=f"DEMO-{order_seq}",
            user_id=user_id,
            total_amount=p17.price,
            status="Verified",
            payment_status="paid",
            payment_method="cod",
            customer_name="Meera Nair (Demo Data)",
            customer_phone="9876543210",
            created_at=now - datetime.timedelta(hours=2)
        )
        db.add(today_paid)
        db.flush()
        db.add(OrderItem(
            order_id=today_paid.id,
            product_id=p17.id,
            variant_id=variants_by_prod[17][0].id,
            quantity=1,
            unit_price=p17.price,
            total_price=p17.price
        ))

    # 2. Today pending verification order (UPI)
    p18 = products_map.get(18)
    if p18 and 18 in variants_by_prod:
        order_seq += 1
        today_pending = Order(
            order_number=f"DEMO-UPI-101",
            user_id=user_id,
            total_amount=p18.price,
            status="Payment pending verification",
            payment_status="pending",
            payment_method="upi",
            payment_screenshot="/uploads/payments/demo_screenshot.jpg",
            customer_name="Pooja Hegde (Demo Data)",
            customer_phone="9876543210",
            created_at=now - datetime.timedelta(minutes=45)
        )
        db.add(today_pending)
        db.flush()
        db.add(OrderItem(
            order_id=today_pending.id,
            product_id=p18.id,
            variant_id=variants_by_prod[18][0].id,
            quantity=1,
            unit_price=p18.price,
            total_price=p18.price
        ))

    # 3. Second pending verification order (from yesterday)
    p20 = products_map.get(20)
    if p20 and 20 in variants_by_prod:
        order_seq += 1
        yesterday_pending = Order(
            order_number=f"DEMO-UPI-102",
            user_id=user_id,
            total_amount=p20.price,
            status="Payment pending verification",
            payment_status="pending",
            payment_method="upi",
            payment_screenshot="/uploads/payments/demo_screenshot2.jpg",
            customer_name="Kavita Sharma (Demo Data)",
            customer_phone="9876543210",
            created_at=now - datetime.timedelta(days=1, hours=4)
        )
        db.add(yesterday_pending)
        db.flush()
        db.add(OrderItem(
            order_id=yesterday_pending.id,
            product_id=p20.id,
            variant_id=variants_by_prod[20][0].id,
            quantity=1,
            unit_price=p20.price,
            total_price=p20.price
        ))

    db.commit()

    # Seed initial PriceRecommendation records in DB
    # 2 Fast-selling price increases, 2 slow-selling discounts, others unchanged
    demo_pricing_recs = [
        # 1. Vintage Washed Button-Down Denim Dress (Fast seller #1)
        {
            "product_id": 17,
            "recommended_price": 1999.0,
            "action_type": "PRICE_INCREASE",
            "reason": "Selling fast, suggest a price increase"
        },
        # 2. Celestial Blue Flowy Maxi Gown (Fast seller #2)
        {
            "product_id": 18,
            "recommended_price": 2499.0,
            "action_type": "PRICE_INCREASE",
            "reason": "Selling fast, suggest a price increase"
        },
        # 3. Royal Ivory Zari Embroidered Salwar Suit (Slow seller #1)
        {
            "product_id": 20,
            "recommended_price": 2299.0,
            "action_type": "DISCOUNT",
            "reason": "Selling slowly, suggest a discount"
        },
        # 4. Rose Pink Silk Festive Anarkali (Slow seller #2)
        {
            "product_id": 28,
            "recommended_price": 1999.0,
            "action_type": "DISCOUNT",
            "reason": "Selling slowly, suggest a discount"
        },
        # 5. Embroidered Sage Green Straight Kurta (Unchanged)
        {
            "product_id": 19,
            "recommended_price": 1499.0,
            "action_type": "UNCHANGED",
            "reason": "Sales steady, price unchanged"
        },
        # 6. Bridal Champagne Lace Wedding Gown (Unchanged)
        {
            "product_id": 22,
            "recommended_price": 1999.0,
            "action_type": "UNCHANGED",
            "reason": "Sales steady, price unchanged"
        },
        # 7. Flared Crepe Modest Abaya (Unchanged)
        {
            "product_id": 21,
            "recommended_price": 2499.0,
            "action_type": "UNCHANGED",
            "reason": "Sales steady, price unchanged"
        }
    ]

    for item in demo_pricing_recs:
        p = products_map.get(item["product_id"])
        if p:
            rec = PriceRecommendation(
                product_id=p.id,
                current_price=p.price,
                recommended_price=item["recommended_price"],
                action_type=item["action_type"],
                reason=item["reason"],
                expected_margin_impact=round((item["recommended_price"] - p.price) / p.price * 100, 1) if p.price else 0.0,
                status="pending",
                created_at=now
            )
            db.add(rec)

    db.commit()
    print("Successfully seeded 12-week demo sales data and price recommendations!")

if __name__ == "__main__":
    from app.database.connection import SessionLocal
    db = SessionLocal()
    seed_12_weeks_sales_data(db)
    db.close()
