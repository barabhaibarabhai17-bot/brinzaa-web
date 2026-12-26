export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

export type PaymentMethod =
  | "cod"
  | "jazzcash"
  | "easypaisa"
  | "bank_transfer"
  | "online";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type ReviewStatus = "pending" | "approved" | "rejected";
export type UserRole = "customer" | "admin";

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  is_active: boolean;
  sort_order: number;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string;
  label: string;
  weight_grams: number;
  price_pkr: number;
  compare_at_price_pkr: number | null;
  stock_quantity: number;
  is_active: boolean;
}

export interface ProductImage {
  id: string;
  product_id: string;
  url: string;
  alt_text: string;
  sort_order: number;
}

export interface Product {
  id: string;
  category_id: string;
  category_name?: string;
  category_slug?: string;
  name: string;
  slug: string;
  short_description: string;
  description: string;
  verified_features: string[];
  is_featured: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  variants: ProductVariant[];
  images: ProductImage[];
  approved_review_count?: number;
  average_rating?: number | null;
}

export interface CartItem {
  productId: string;
  variantId: string;
  slug: string;
  productName: string;
  variantLabel: string;
  sku: string;
  pricePkr: number;
  compareAtPricePkr: number | null;
  imageUrl: string;
  quantity: number;
  maxStock: number;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  variant_label: string;
  sku: string;
  unit_price_pkr: number;
  quantity: number;
  line_total_pkr: number;
}

export interface Order {
  id: string;
  order_number: string;
  user_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  province: string;
  city: string;
  address_line: string;
  postal_code: string;
  order_notes: string;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_reference: string;
  order_status: OrderStatus;
  subtotal_pkr: number;
  shipping_pkr: number;
  total_pkr: number;
  tracking_note: string;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

export interface Review {
  id: string;
  product_id: string;
  product_name?: string;
  author_name: string;
  city: string;
  rating: number;
  title: string;
  comment: string;
  status: ReviewStatus;
  created_at: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  sort_order: number;
  is_active: boolean;
}

export interface SiteSettings {
  announcement_text: string;
  announcement_enabled: boolean;
  hero_headline: string;
  hero_subtext: string;
  about_headline: string;
  about_body: string;
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  instagram_url: string;
  facebook_url: string;
  whatsapp_number: string;
  shipping_fee_pkr: number;
  free_shipping_threshold_pkr: number;
  theme_preset?: "signature-blue" | "aqua-teal" | "royal-indigo" | "crisp-slate";
  jazzcash_enabled?: boolean;
  jazzcash_title?: string;
  jazzcash_number?: string;
  easypaisa_enabled?: boolean;
  easypaisa_title?: string;
  easypaisa_number?: string;
  bank_enabled?: boolean;
  bank_name?: string;
  bank_title?: string;
  bank_account?: string;
  bank_iban?: string;
  updated_at: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  created_at: string;
}

export interface SavedAddress {
  id: string;
  user_id: string;
  label: string;
  full_name: string;
  phone: string;
  province: string;
  city: string;
  address_line: string;
  postal_code: string;
  is_default: boolean;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  consented_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  created_at: string;
}
