import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, JSON, CheckConstraint
)
from sqlalchemy.orm import relationship
from app.database.connection import Base

# 1. users
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(String(50), default="customer")  # "customer", "admin"
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    customer = relationship("Customer", back_populates="user", uselist=False, cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="user")
    conversations = relationship("Conversation", back_populates="user")
    searches = relationship("Search", back_populates="user")
    wishlist_items = relationship("Wishlist", back_populates="user", cascade="all, delete-orphan")
    carts = relationship("Cart", back_populates="user", cascade="all, delete-orphan")
    try_on_sessions = relationship("TryOnSession", back_populates="user")
    preferences = relationship("CustomerPreference", back_populates="user", uselist=False, cascade="all, delete-orphan")
    wardrobe_items = relationship("WardrobeItem", back_populates="user", cascade="all, delete-orphan")
    admin_actions = relationship("AdminAction", back_populates="admin")


# 2. customers
class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    name = Column(String(255), nullable=True)
    phone = Column(String(50), nullable=True, index=True)
    password_hash = Column(String(255), nullable=True)
    failed_login_attempts = Column(Integer, default=0)
    locked_until = Column(DateTime, nullable=True)
    address = Column(Text, nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    postal_code = Column(String(20), nullable=True)
    country = Column(String(100), default="India")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    user = relationship("User", back_populates="customer")
    orders = relationship("Order", back_populates="customer")
    conversations = relationship("Conversation", back_populates="customer")


# 3. categories
class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, unique=True)
    slug = Column(String(100), nullable=False, unique=True, index=True)
    description = Column(Text, nullable=True)
    image_url = Column(String(500), nullable=True)
    parent_id = Column(Integer, ForeignKey("categories.id", ondelete="SET NULL"), nullable=True)

    products = relationship("Product", back_populates="category")
    subcategories = relationship("Category", backref="parent", remote_side=[id])


# 4. suppliers
class Supplier(Base):
    __tablename__ = "suppliers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    contact_email = Column(String(255), nullable=True)
    phone = Column(String(50), nullable=True)
    address = Column(Text, nullable=True)
    lead_time_days = Column(Integer, default=7)
    rating = Column(Float, default=4.5)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    products = relationship("Product", back_populates="supplier")
    purchase_orders = relationship("PurchaseOrder", back_populates="supplier")


# 5. products
class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, index=True)
    slug = Column(String(255), nullable=False, unique=True, index=True)
    description = Column(Text, nullable=False)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=False)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True)
    price = Column(Float, nullable=False)  # Selling price (INR)
    original_price = Column(Float, nullable=False)  # Original price / MRP
    floor_price = Column(Float, nullable=True)  # Optional minimum allowed bargain price
    discount_percent = Column(Float, default=0.0)
    sku = Column(String(100), unique=True, nullable=False, index=True)
    is_active = Column(Boolean, default=True)
    is_trending = Column(Boolean, default=False, index=True)
    occasion = Column(String(100), default="Casual")  # Casual, Birthday, Wedding, Festival, Party, College, Work
    style_type = Column(String(100), default="Modern")  # Modern, Ethnic, Minimal, Chic, Festive
    material = Column(String(100), default="Cotton")
    length = Column(String(100), default="Midi (44 inches)")
    sleeves = Column(String(100), default="Full sleeves")
    includes = Column(String(200), default="Dress only")
    try_on_enabled = Column(Boolean, default=False)
    garment_image = Column(String(500), nullable=True)
    rating = Column(Float, default=4.8)
    total_reviews = Column(Integer, default=12)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    category = relationship("Category", back_populates="products")
    supplier = relationship("Supplier", back_populates="products")
    images = relationship("ProductImage", back_populates="product", cascade="all, delete-orphan")
    variants = relationship("ProductVariant", back_populates="product", cascade="all, delete-orphan")
    wishlist_items = relationship("Wishlist", back_populates="product")
    cart_items = relationship("CartItem", back_populates="product")
    order_items = relationship("OrderItem", back_populates="product")
    demand_scores = relationship("DemandScore", back_populates="product", cascade="all, delete-orphan")
    sales_forecasts = relationship("SalesForecast", back_populates="product", cascade="all, delete-orphan")
    price_recommendations = relationship("PriceRecommendation", back_populates="product", cascade="all, delete-orphan")
    try_on_sessions = relationship("TryOnSession", back_populates="product")


# 6. product_images
class ProductImage(Base):
    __tablename__ = "product_images"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    image_url = Column(String(1000), nullable=False)
    public_id = Column(String(255), nullable=True)  # Cloudinary public id
    is_primary = Column(Boolean, default=False)
    display_order = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product", back_populates="images")


# 7. product_variants
class ProductVariant(Base):
    __tablename__ = "product_variants"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    size = Column(String(50), nullable=False)  # XS, S, M, L, XL, XXL, Free Size
    color = Column(String(100), nullable=False)  # Blush Pink, Ivory, Rose Gold, etc.
    color_code = Column(String(50), nullable=True)  # #FFD1DC
    sku_variant = Column(String(120), unique=True, nullable=False)
    additional_price = Column(Float, default=0.0)

    product = relationship("Product", back_populates="variants")
    inventory = relationship("Inventory", back_populates="variant", uselist=False, cascade="all, delete-orphan")
    cart_items = relationship("CartItem", back_populates="variant")
    order_items = relationship("OrderItem", back_populates="variant")
    po_items = relationship("PurchaseOrderItem", back_populates="variant")


# 8. inventory
class Inventory(Base):
    __tablename__ = "inventory"
    __table_args__ = (
        CheckConstraint("available_stock >= 0", name="ck_inventory_available_nonneg"),
        CheckConstraint("total_stock >= 0", name="ck_inventory_total_nonneg"),
    )

    id = Column(Integer, primary_key=True, index=True)
    variant_id = Column(Integer, ForeignKey("product_variants.id", ondelete="CASCADE"), unique=True, nullable=False)
    total_stock = Column(Integer, default=0, nullable=False)
    available_stock = Column(Integer, default=0, nullable=False)
    reserved_stock = Column(Integer, default=0, nullable=False)
    incoming_stock = Column(Integer, default=0, nullable=False)
    damaged_returned_stock = Column(Integer, default=0, nullable=False)
    reorder_point = Column(Integer, default=5, nullable=False)
    last_restocked_at = Column(DateTime, default=datetime.datetime.utcnow)

    variant = relationship("ProductVariant", back_populates="inventory")


# 9. purchase_orders
class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False)
    po_number = Column(String(100), unique=True, nullable=False)
    status = Column(String(50), default="draft")  # draft, approved, sent, received, cancelled
    total_cost = Column(Float, default=0.0)
    approved_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    expected_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    supplier = relationship("Supplier", back_populates="purchase_orders")
    items = relationship("PurchaseOrderItem", back_populates="purchase_order", cascade="all, delete-orphan")


# 10. purchase_order_items
class PurchaseOrderItem(Base):
    __tablename__ = "purchase_order_items"

    id = Column(Integer, primary_key=True, index=True)
    purchase_order_id = Column(Integer, ForeignKey("purchase_orders.id", ondelete="CASCADE"), nullable=False)
    variant_id = Column(Integer, ForeignKey("product_variants.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_cost = Column(Float, nullable=False)

    purchase_order = relationship("PurchaseOrder", back_populates="items")
    variant = relationship("ProductVariant", back_populates="po_items")


# 11. conversations
class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), nullable=True, index=True)
    session_id = Column(String(100), index=True, nullable=False)
    title = Column(String(255), default="Fashion Consultation")
    context_data = Column(JSON, default=dict)  # active filters, budget, occasion, preferences
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    user = relationship("User", back_populates="conversations")
    customer = relationship("Customer", back_populates="conversations")
    messages = relationship("ChatMessage", back_populates="conversation", cascade="all, delete-orphan", order_by="ChatMessage.created_at")


# 12. chat_messages
class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    conversation_id = Column(Integer, ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False)
    role = Column(String(50), nullable=False)  # "customer", "assistant", "system"
    content = Column(Text, nullable=False)
    tool_calls = Column(JSON, nullable=True)
    metadata_json = Column(JSON, nullable=True)  # recommended products, styling tips, etc.
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    conversation = relationship("Conversation", back_populates="messages")


# 13. searches
class Search(Base):
    __tablename__ = "searches"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    query = Column(String(255), nullable=False, index=True)
    filters = Column(JSON, nullable=True)
    results_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="searches")


# 14. wishlists
class Wishlist(Base):
    __tablename__ = "wishlists"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    guest_id = Column(String(100), nullable=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="wishlist_items")
    product = relationship("Product", back_populates="wishlist_items")


# 15. carts
class Cart(Base):
    __tablename__ = "carts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    guest_id = Column(String(100), nullable=True, index=True)
    session_id = Column(String(100), index=True, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    user = relationship("User", back_populates="carts")
    items = relationship("CartItem", back_populates="cart", cascade="all, delete-orphan")


# 16. cart_items
class CartItem(Base):
    __tablename__ = "cart_items"

    id = Column(Integer, primary_key=True, index=True)
    cart_id = Column(Integer, ForeignKey("carts.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    variant_id = Column(Integer, ForeignKey("product_variants.id", ondelete="SET NULL"), nullable=True)
    quantity = Column(Integer, default=1, nullable=False)
    added_at = Column(DateTime, default=datetime.datetime.utcnow)

    cart = relationship("Cart", back_populates="items")
    product = relationship("Product", back_populates="cart_items")
    variant = relationship("ProductVariant", back_populates="cart_items")


# 17. orders
class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(100), unique=True, nullable=False, index=True)
    invoice_number = Column(String(100), unique=True, nullable=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    total_amount = Column(Float, nullable=False)
    subtotal_amount = Column(Float, nullable=True)
    delivery_charge = Column(Float, default=0.0, nullable=False)
    discount_amount = Column(Float, default=0.0)
    coupon_code = Column(String(60), nullable=True, index=True)
    status = Column(String(50), default="pending")  # Placed (COD), Payment pending verification, Verified, Payment rejected
    shipping_address = Column(JSON, nullable=True)
    payment_status = Column(String(50), default="pending")  # pending, paid, refunded
    payment_method = Column(String(50), default="cod")  # cod, upi
    payment_screenshot = Column(String(500), nullable=True)  # file path for UPI screenshot
    customer_name = Column(String(200), nullable=True)
    customer_phone = Column(String(20), nullable=True)
    chat_session_id = Column(String(100), nullable=True, index=True)
    delivery_min_days = Column(Integer, nullable=True)
    delivery_max_days = Column(Integer, nullable=True)
    delivery_estimate = Column(String(100), nullable=True)
    courier_name = Column(String(100), nullable=True)
    tracking_id = Column(String(100), nullable=True, index=True)
    confirmed_at = Column(DateTime, nullable=True)
    packed_at = Column(DateTime, nullable=True)
    shipped_at = Column(DateTime, nullable=True)
    delivered_at = Column(DateTime, nullable=True)
    cancelled_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="orders")
    customer = relationship("Customer", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    returns = relationship("Return", foreign_keys="[Return.order_id]", back_populates="order")


# 18. order_items
class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    variant_id = Column(Integer, ForeignKey("product_variants.id", ondelete="SET NULL"), nullable=True)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)
    total_price = Column(Float, nullable=False)

    order = relationship("Order", back_populates="items")
    product = relationship("Product", back_populates="order_items")
    variant = relationship("ProductVariant", back_populates="order_items")
    returns = relationship("Return", back_populates="order_item")


# 19. returns (Return & Replacement Requests)
class Return(Base):
    __tablename__ = "returns"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    order_item_id = Column(Integer, ForeignKey("order_items.id"), nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), nullable=True)
    request_type = Column(String(20), default="return")  # "return" or "replace"
    reason = Column(String(255), nullable=False)
    photo_url = Column(String(500), nullable=True)
    replacement_product_id = Column(Integer, ForeignKey("products.id", ondelete="SET NULL"), nullable=True)
    replacement_variant_id = Column(Integer, ForeignKey("product_variants.id", ondelete="SET NULL"), nullable=True)
    replacement_order_id = Column(Integer, ForeignKey("orders.id", ondelete="SET NULL"), nullable=True)
    delivery_person = Column(String(150), nullable=True)
    rejection_reason = Column(String(255), nullable=True)
    refund_method = Column(String(30), nullable=True)  # original_payment, upi_bank
    refund_destination = Column(String(120), nullable=True)  # UPI ID or masked bank account (****1234)
    refund_status = Column(String(30), default="pending")  # pending, initiated, completed, not_applicable
    refund_amount = Column(Float, nullable=True)
    refund_reference = Column(String(80), nullable=True)
    status = Column(String(50), default="Return requested")  # Return requested, Approved, Picked up, Refunded, Rejected
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    order = relationship("Order", foreign_keys=[order_id], back_populates="returns")
    order_item = relationship("OrderItem", back_populates="returns")
    customer = relationship("Customer")
    replacement_product = relationship("Product", foreign_keys=[replacement_product_id])
    replacement_variant = relationship("ProductVariant", foreign_keys=[replacement_variant_id])
    replacement_order = relationship("Order", foreign_keys=[replacement_order_id])
    history = relationship("ReturnRequestHistory", back_populates="return_request", cascade="all, delete-orphan", order_by="ReturnRequestHistory.created_at")


class ReturnRequestHistory(Base):
    __tablename__ = "return_request_history"

    id = Column(Integer, primary_key=True, index=True)
    return_id = Column(Integer, ForeignKey("returns.id", ondelete="CASCADE"), nullable=False, index=True)
    from_status = Column(String(50), nullable=True)
    to_status = Column(String(50), nullable=False)
    changed_by = Column(String(50), default="system")  # customer, admin, system
    note = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    return_request = relationship("Return", back_populates="history")


# 20. festivals
class Festival(Base):
    __tablename__ = "festivals"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, unique=True)
    slug = Column(String(100), nullable=False, unique=True)
    description = Column(Text, nullable=True)
    start_date = Column(DateTime, nullable=False)
    end_date = Column(DateTime, nullable=False)
    region = Column(String(100), default="Pan-India")
    suggested_colors = Column(JSON, default=list)  # ["Gold", "Baby Pink", "Maroon", "Emerald"]
    suggested_styles = Column(JSON, default=list)  # ["Kurtas", "Ethnic Wear", "Lehenga", "Festive Sarees"]
    image_url = Column(String(500), nullable=True)
    is_active = Column(Boolean, default=True)


# 21. demand_scores
# Implements formula: D = 0.15S + 0.20C + 0.10W + 0.15A + 0.30P + 0.10U
class DemandScore(Base):
    __tablename__ = "demand_scores"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    search_score = Column(Float, default=0.0)      # S: Search interest
    chat_score = Column(Float, default=0.0)        # C: Chatbot requests
    wishlist_score = Column(Float, default=0.0)    # W: Wishlist additions
    cart_score = Column(Float, default=0.0)        # A: Cart additions
    purchase_score = Column(Float, default=0.0)    # P: Actual purchases
    unmet_demand_score = Column(Float, default=0.0)# U: Unmet demand / out-of-stock interest
    composite_demand_score = Column(Float, default=0.0) # Calculated D
    demand_level = Column(String(50), default="medium")  # high, medium, low
    trend_direction = Column(String(50), default="stable") # increasing, stable, decreasing
    calculated_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product", back_populates="demand_scores")


# 22. sales_forecasts
class SalesForecast(Base):
    __tablename__ = "sales_forecasts"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    forecast_period = Column(String(50), nullable=False)  # "Next 30 Days", "Diwali Season", etc.
    predicted_sales_units = Column(Integer, nullable=False)
    confidence_lower = Column(Integer, nullable=False)
    confidence_upper = Column(Integer, nullable=False)
    growth_rate = Column(Float, default=0.0)  # e.g., +15.5%
    generated_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product", back_populates="sales_forecasts")


# 23. price_recommendations
class PriceRecommendation(Base):
    __tablename__ = "price_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    current_price = Column(Float, nullable=False)
    recommended_price = Column(Float, nullable=False)
    reason = Column(Text, nullable=False)
    action_type = Column(String(50), default="discount")  # discount, maintain, review, clearance
    expected_margin_impact = Column(Float, default=0.0)
    status = Column(String(50), default="pending")  # pending, approved, rejected
    reviewed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product", back_populates="price_recommendations")


# 24. try_on_sessions
class TryOnSession(Base):
    __tablename__ = "try_on_sessions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    user_image_url = Column(String(1000), nullable=False)
    result_image_url = Column(String(1000), nullable=True)
    status = Column(String(50), default="pending")  # pending, processing, completed, failed
    consent_given = Column(Boolean, default=False)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="try_on_sessions")
    product = relationship("Product", back_populates="try_on_sessions")


# 25. trend_history
class TrendHistory(Base):
    __tablename__ = "trend_history"

    id = Column(Integer, primary_key=True, index=True)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="SET NULL"), nullable=True)
    keyword = Column(String(100), nullable=False)
    trend_type = Column(String(50), nullable=False)  # color, style, category, product
    score = Column(Float, default=50.0)
    region = Column(String(100), default="National")
    recorded_at = Column(DateTime, default=datetime.datetime.utcnow)


# 26. customer_preferences (Style DNA)
class CustomerPreference(Base):
    __tablename__ = "customer_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    preferred_colors = Column(JSON, default=list)  # ["Baby Pink", "Ivory", "Pastel Green"]
    preferred_categories = Column(JSON, default=list)  # ["Dresses", "Kurtas", "Ethnic Wear"]
    budget_min = Column(Float, default=500.0)
    budget_max = Column(Float, default=5000.0)
    favorite_occasions = Column(JSON, default=list)  # ["Birthdays", "Casual", "College"]
    style_tags = Column(JSON, default=list)  # ["Romantic", "Minimalist", "Chic"]
    consent_granted = Column(Boolean, default=True)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    user = relationship("User", back_populates="preferences")


# 27. wardrobe_items (Digital Wardrobe)
class WardrobeItem(Base):
    __tablename__ = "wardrobe_items"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    item_name = Column(String(255), nullable=False)
    category = Column(String(100), nullable=False)  # Tops, Bottoms, Shoes, Bag, Accessory
    color = Column(String(100), nullable=True)
    image_url = Column(String(1000), nullable=True)
    tags = Column(JSON, default=list)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="wardrobe_items")


# 28. admin_actions (Audit Log)
class AdminAction(Base):
    __tablename__ = "admin_actions"

    id = Column(Integer, primary_key=True, index=True)
    admin_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    action_type = Column(String(100), nullable=False)  # RESTOCK_APPROVED, PRICE_CHANGED, PRODUCT_CREATED, etc.
    target_entity = Column(String(100), nullable=False)  # product, inventory, purchase_order, price_recommendation
    target_id = Column(Integer, nullable=True)
    details = Column(JSON, default=dict)
    ip_address = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    admin = relationship("User", back_populates="admin_actions")


# 29. app_settings (Configurable Platform Settings)
class AppSetting(Base):
    __tablename__ = "app_settings"

    key = Column(String(100), primary_key=True, index=True)
    value = Column(Text, nullable=False)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)


# 30. offers (Discounts & Coupons)
class Offer(Base):
    __tablename__ = "offers"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(60), unique=True, nullable=False, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    discount_type = Column(String(20), default="percent", nullable=False)  # percent, flat
    discount_value = Column(Float, nullable=False)
    min_order_amount = Column(Float, default=0.0, nullable=False)
    max_discount = Column(Float, nullable=True)
    valid_from = Column(DateTime, nullable=True)
    valid_until = Column(DateTime, nullable=True)
    usage_limit = Column(Integer, nullable=True)
    used_count = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="SET NULL"), nullable=True)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="SET NULL"), nullable=True)
    festival_tag = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product")
    category = relationship("Category")


# 31. admin_notifications (Proactive Stock-Out Alerts)
class AdminNotification(Base):
    __tablename__ = "admin_notifications"

    id = Column(Integer, primary_key=True, index=True)
    dedupe_key = Column(String(120), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    variant_id = Column(Integer, ForeignKey("product_variants.id", ondelete="CASCADE"), nullable=False)
    size = Column(String(50), nullable=False)
    current_stock = Column(Integer, default=0, nullable=False)
    avg_daily_sales = Column(Float, default=0.0, nullable=False)
    days_to_stockout = Column(Float, nullable=True)
    suggested_restock_qty = Column(Integer, default=0, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product")
    variant = relationship("ProductVariant")


# 32. product_reviews (Customer Ratings & Reviews)
class ProductReview(Base):
    __tablename__ = "product_reviews"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="SET NULL"), nullable=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), nullable=True)
    size = Column(String(50), nullable=True)
    rating = Column(Integer, nullable=False)  # 1..5
    text = Column(Text, nullable=False)
    is_sample = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product")
    order = relationship("Order")


# 33. negotiation_logs (AI Sales Agent Bargain Audit Log)
class NegotiationLog(Base):
    __tablename__ = "negotiation_logs"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(100), nullable=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), nullable=True, index=True)
    customer_name = Column(String(150), nullable=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="SET NULL"), nullable=True, index=True)
    product_name = Column(String(255), nullable=True)
    asked_price = Column(Float, nullable=True)
    offered_price = Column(Float, nullable=True)
    discount_percent = Column(Float, nullable=True)
    discount_amount = Column(Float, nullable=True)
    coupon_code = Column(String(50), nullable=True, index=True)
    status = Column(String(30), default="offered", nullable=False)  # offered, accepted, declined, held, disabled
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product")
    customer = relationship("Customer")
