from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional, Dict, Any, Literal
from datetime import datetime

# ==================== AUTH SCHEMAS ====================
class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    full_name: str
    role: Literal["customer"] = "customer"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"

class UserOut(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    role: str
    is_active: bool
    created_at: Any

    class Config:
        from_attributes = True

# ==================== CUSTOMER SCHEMAS ====================
class CustomerProfile(BaseModel):
    id: int
    user_id: int
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    postal_code: Optional[str] = None
    country: str = "India"

    class Config:
        from_attributes = True

class CustomerUpdate(BaseModel):
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    postal_code: Optional[str] = None

# ==================== CATEGORY SCHEMAS ====================
class CategoryOut(BaseModel):
    id: int
    name: str
    slug: str
    description: Optional[str] = None
    image_url: Optional[str] = None

    class Config:
        from_attributes = True

# ==================== INVENTORY & VARIANTS ====================
class InventoryOut(BaseModel):
    id: int
    total_stock: int
    available_stock: int
    reserved_stock: int
    incoming_stock: int
    reorder_point: int

    class Config:
        from_attributes = True

class ProductVariantOut(BaseModel):
    id: int
    size: str
    color: str
    color_code: Optional[str] = None
    sku_variant: str
    additional_price: float
    inventory: Optional[InventoryOut] = None

    class Config:
        from_attributes = True

class ProductVariantCreate(BaseModel):
    size: str
    color: str
    color_code: Optional[str] = None
    sku_variant: str
    additional_price: float = 0.0
    initial_stock: int = 10

# ==================== PRODUCT IMAGES ====================
class ProductImageOut(BaseModel):
    id: int
    image_url: str
    public_id: Optional[str] = None
    is_primary: bool
    display_order: int

    class Config:
        from_attributes = True

# ==================== PRODUCT SCHEMAS ====================
class ProductOut(BaseModel):
    id: int
    name: str
    slug: str
    description: str
    category_id: int
    category_name: Optional[str] = None
    price: float
    original_price: float
    floor_price: Optional[float] = None
    discount_percent: float
    sku: str
    is_active: bool
    is_trending: bool = False
    occasion: str
    style_type: str
    material: Optional[str] = "Cotton"
    length: Optional[str] = "Midi (44 inches)"
    sleeves: Optional[str] = "Full sleeves"
    includes: Optional[str] = "Dress only"
    try_on_enabled: bool = False
    garment_image: Optional[str] = None
    rating: float
    total_reviews: int
    primary_image: Optional[str] = None
    available_colors: List[str] = []
    available_sizes: List[str] = []
    in_stock: bool = True
    total_available_stock: int = 0
    wishlisted_count: int = 0
    cart_count: int = 0
    created_at: Any

    class Config:
        from_attributes = True

class ProductDetailOut(ProductOut):
    images: List[ProductImageOut] = []
    variants: List[ProductVariantOut] = []
    category: Optional[CategoryOut] = None

class ProductCreate(BaseModel):
    name: str
    description: str
    category_id: int
    price: float
    original_price: float
    floor_price: Optional[float] = None
    discount_percent: Optional[float] = 0.0
    sku: str
    is_trending: Optional[bool] = False
    occasion: Optional[str] = "Casual"
    style_type: Optional[str] = "Modern"
    material: Optional[str] = "Cotton"
    length: Optional[str] = "Midi (44 inches)"
    sleeves: Optional[str] = "Full sleeves"
    includes: Optional[str] = "Dress only"
    try_on_enabled: Optional[bool] = False
    garment_image: Optional[str] = None
    variants: Optional[List[ProductVariantCreate]] = []

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    category_id: Optional[int] = None
    price: Optional[float] = None
    original_price: Optional[float] = None
    floor_price: Optional[float] = None
    discount_percent: Optional[float] = None
    is_trending: Optional[bool] = None
    occasion: Optional[str] = None
    style_type: Optional[str] = None
    material: Optional[str] = None
    length: Optional[str] = None
    sleeves: Optional[str] = None
    includes: Optional[str] = None
    is_active: Optional[bool] = None
    try_on_enabled: Optional[bool] = None
    garment_image: Optional[str] = None

# ==================== CART SCHEMAS ====================
class CartItemAdd(BaseModel):
    product_id: int
    variant_id: Optional[int] = None
    quantity: int = 1

class CartItemOut(BaseModel):
    id: int
    product_id: int
    variant_id: Optional[int] = None
    quantity: int
    unit_price: float
    total_price: float
    product_name: str
    product_image: Optional[str] = None
    size: Optional[str] = None
    color: Optional[str] = None
    available_variants: Optional[Dict[str, int]] = None

class CartOut(BaseModel):
    id: int
    total_items: int
    subtotal: float
    items: List[CartItemOut]

class CartItemUpdate(BaseModel):
    quantity: Optional[int] = None
    variant_id: Optional[int] = None

class WishlistItemOut(BaseModel):
    product_id: int
    product_name: str
    product_image: Optional[str] = None
    price: float
    in_stock: bool
    created_at: datetime

class WishlistOut(BaseModel):
    items: List[WishlistItemOut]

class WishlistMergeIn(BaseModel):
    product_ids: List[int]

class CartMergeIn(BaseModel):
    items: List[CartItemAdd]

# ==================== ORDER SCHEMAS ====================
class OrderCreate(BaseModel):
    shipping_address: Dict[str, Any]
    payment_method: str = "card"

class OrderItemOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    variant_info: Optional[str] = None
    quantity: int
    unit_price: float
    total_price: float

class OrderOut(BaseModel):
    id: int
    order_number: str
    total_amount: float
    discount_amount: float
    status: str
    payment_status: str
    created_at: Any
    items: List[OrderItemOut] = []

    class Config:
        from_attributes = True

# ==================== CHAT & AI AGENT SCHEMAS ====================
class ChatMessageIn(BaseModel):
    message: str
    session_id: Optional[str] = "default-session"
    language: Optional[str] = None

class ImageSearchIn(BaseModel):
    image_data: str
    session_id: Optional[str] = "default-session"

class ImageSearchIn(BaseModel):
    image_data: str
    session_id: Optional[str] = "default-session"

class CustomiseFormIn(BaseModel):
    session_id: str
    budget: Optional[float] = None
    colours: Optional[List[str]] = []
    occasion: Optional[str] = None
    dress_type: Optional[str] = None

class CustomiseResponse(BaseModel):
    role: str = "assistant"
    content: str
    is_closest_match: bool = False
    suggested_products: List[ProductOut] = []
    styling_advice: Optional[str] = None
    conversation_id: int
    created_at: Any
    conversation_id: Optional[int] = None
    context: Optional[Dict[str, Any]] = None

class ToolCallLog(BaseModel):
    tool: str
    parameters: Dict[str, Any]
    result_summary: str

class ChatMessageOut(BaseModel):
    role: str
    content: str
    suggested_products: List[ProductOut] = []
    styling_advice: Optional[str] = None
    tools_called: Optional[List[ToolCallLog]] = []
    follow_up_suggestions: List[str] = []
    conversation_id: int
    created_at: Any
    path: Optional[str] = "rules"
    metadata: Optional[Dict[str, Any]] = None

class ConversationOut(BaseModel):
    id: int
    session_id: str
    title: str
    created_at: Any
    messages: List[Dict[str, Any]] = []

# ==================== VIRTUAL TRY-ON SCHEMAS ====================
class TryOnRequest(BaseModel):
    product_id: int
    consent_given: bool = True
    color_preference: Optional[str] = None
    size_preference: Optional[str] = None
    existing_user_image_url: Optional[str] = None

class TryOnResponse(BaseModel):
    session_id: Optional[int] = None
    product_id: int
    product_name: str
    garment_image_url: Optional[str] = None
    user_image_url: Optional[str] = None
    result_image_url: Optional[str] = None
    status: str
    is_simulated: bool = False
    provider: Optional[str] = None
    execution_time_seconds: Optional[float] = None
    notice: Optional[str] = None
    styling_tips: List[str] = []
    message: Optional[str] = None

class VtonProviderStatus(BaseModel):
    active_provider: str
    configured_providers: List[str] = []
    available_providers: List[str] = []
    setup_instructions: Dict[str, str] = {}

# ==================== OUTFIT CREATOR SCHEMAS ====================
class OutfitRequest(BaseModel):
    occasion: str  # Birthday, Wedding, College, Festival, Party, Casual, Restaurant
    budget: Optional[float] = None
    preferred_color: Optional[str] = None
    style_preference: Optional[str] = None

class OutfitItemOut(BaseModel):
    category: str
    product: ProductOut
    role_in_outfit: str

class OutfitRecommendationOut(BaseModel):
    occasion: str
    outfit_title: str
    description: str
    match_score: int  # 0 to 100
    score_breakdown: Dict[str, int]  # color_coordination, occasion_suitability, style_compatibility
    items: List[OutfitItemOut]
    total_price: float
    savings: float
    styling_explanation: str

# ==================== FESTIVALS ====================
class FestivalOut(BaseModel):
    id: int
    name: str
    slug: str
    description: Optional[str] = None
    start_date: datetime
    end_date: datetime
    region: str
    suggested_colors: List[str] = []
    suggested_styles: List[str] = []
    image_url: Optional[str] = None
    is_active: bool
    featured_products: List[ProductOut] = []

    class Config:
        from_attributes = True

# ==================== STYLE DNA & WARDROBE ====================
class StyleDnaIn(BaseModel):
    preferred_colors: List[str] = []
    preferred_categories: List[str] = []
    budget_min: float = 500.0
    budget_max: float = 5000.0
    favorite_occasions: List[str] = []
    style_tags: List[str] = []
    consent_granted: bool = True

class StyleDnaOut(StyleDnaIn):
    id: int
    user_id: int
    updated_at: datetime

    class Config:
        from_attributes = True

class WardrobeItemCreate(BaseModel):
    item_name: str
    category: str
    color: Optional[str] = None
    image_url: Optional[str] = None
    tags: Optional[List[str]] = []
    notes: Optional[str] = None

class WardrobeItemOut(BaseModel):
    id: int
    item_name: str
    category: str
    color: Optional[str] = None
    image_url: Optional[str] = None
    tags: List[str] = []
    notes: Optional[str] = None
    created_at: Any

    class Config:
        from_attributes = True

# ==================== ADMIN SCHEMAS ====================
class AdminAnalyticsOut(BaseModel):
    total_sales: float
    total_orders: int
    total_products: int
    total_customers: int
    low_stock_count: int
    out_of_stock_count: int
    demand_opportunities_count: int
    sales_over_time: List[Dict[str, Any]]
    sales_vs_predicted: List[Dict[str, Any]]
    best_sellers: List[Dict[str, Any]]
    slow_moving: List[Dict[str, Any]]
    trending_categories: List[Dict[str, Any]]
    most_wishlisted: List[Dict[str, Any]] = []
    most_added_to_cart: List[Dict[str, Any]] = []
    sales_by_period: Optional[Dict[str, Any]] = None

class DemandScoreOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    sku: str
    price: float
    score: Optional[float] = None
    search_score: float
    chat_score: float
    wishlist_score: float
    cart_score: float
    purchase_score: float
    unmet_demand_score: float
    composite_demand_score: float
    demand_level: str
    trend_direction: str

class RestockSuggestionOut(BaseModel):
    product_id: int
    variant_id: int
    product_name: str
    sku: str
    size: str
    color: str
    current_available: int
    reorder_point: int
    sales_velocity_weekly: float
    supplier_lead_time_days: int
    suggested_restock_units: int
    urgency: str  # critical, medium, low
    estimated_cost: float
    supplier_name: Optional[str] = None

class PriceSuggestionOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    sku: Optional[str] = None
    current_price: float
    recommended_price: float
    suggested_discount_percent: float
    reason: str
    action_type: str
    expected_margin_impact: float
    status: str

class AdminApprovalIn(BaseModel):
    action_type: str  # RESTOCK_APPROVED, PRICE_APPROVED, PRICE_REJECTED
    target_id: int
    custom_value: Optional[float] = None
    notes: Optional[str] = None

class BuyerAdvisorQuery(BaseModel):
    question: str
    festival_context: Optional[str] = None

class BuyerAdvisorResponse(BaseModel):
    answer: str
    recommended_investments: List[Dict[str, Any]]
    total_estimated_budget: float
    inventory_risk_assessment: str
    growth_opportunities: List[str]
