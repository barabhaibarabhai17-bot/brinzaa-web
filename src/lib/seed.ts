import type {
  Category,
  FaqItem,
  Product,
  SiteSettings,
} from "@/types";

export const SEED_CATEGORIES: Category[] = [
  {
    id: "cat-washing-powder",
    name: "Washing Powder",
    slug: "washing-powder",
    description:
      "BRINZAA washing powder manufactured for everyday household laundry.",
    is_active: true,
    sort_order: 1,
  },
  {
    id: "cat-liquid-detergent",
    name: "Liquid Detergent",
    slug: "liquid-detergent",
    description: "Future expansion category (hidden until inventory is added).",
    is_active: false,
    sort_order: 2,
  },
  {
    id: "cat-fabric-softener",
    name: "Fabric Softener",
    slug: "fabric-softener",
    description: "Future expansion category (hidden until inventory is added).",
    is_active: false,
    sort_order: 3,
  },
  {
    id: "cat-refill-packs",
    name: "Refill Packs",
    slug: "refill-packs",
    description: "Future expansion category (hidden until inventory is added).",
    is_active: false,
    sort_order: 4,
  },
];

/**
 * Editable starter catalog matching the primary BRINZAA Washing Powder line.
 * Pricing, SKUs, pack sizes, descriptions, and product photography should be
 * confirmed or updated directly in the Admin Dashboard before going live.
 * Zero fake reviews, zero unverified claims, zero fabricated certifications.
 */
export const SEED_PRODUCTS: Product[] = [
  {
    id: "prod-brinzaa-washing-powder",
    category_id: "cat-washing-powder",
    category_name: "Washing Powder",
    category_slug: "washing-powder",
    name: "BRINZAA Washing Powder",
    slug: "brinzaa-washing-powder",
    short_description:
      "Everyday laundry washing powder manufactured directly by BRINZAA, offered in convenient household pack sizes.",
    description:
      "BRINZAA Washing Powder is produced at our own manufacturing facility with a focus on consistent quality, sealed protective packaging, and a fresh everyday laundry experience. Suitable for routine household washing in convenient pouch sizes delivered directly across Pakistan.",
    verified_features: [
      "Manufactured directly by BRINZAA",
      "Sealed moisture-protective packaging",
      "Suitable for everyday household laundry",
      "Available in 500 g, 1 kg, and 2 kg pack sizes",
    ],
    is_featured: true,
    is_active: true,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    variants: [
      {
        id: "var-brz-wp-500g",
        product_id: "prod-brinzaa-washing-powder",
        sku: "BRZ-WP-500G",
        label: "500 g Pouch",
        weight_grams: 500,
        price_pkr: 220,
        compare_at_price_pkr: null,
        stock_quantity: 100,
        is_active: true,
      },
      {
        id: "var-brz-wp-1kg",
        product_id: "prod-brinzaa-washing-powder",
        sku: "BRZ-WP-1KG",
        label: "1 kg Pack",
        weight_grams: 1000,
        price_pkr: 420,
        compare_at_price_pkr: null,
        stock_quantity: 120,
        is_active: true,
      },
      {
        id: "var-brz-wp-2kg",
        product_id: "prod-brinzaa-washing-powder",
        sku: "BRZ-WP-2KG",
        label: "2 kg Family Pack",
        weight_grams: 2000,
        price_pkr: 810,
        compare_at_price_pkr: null,
        stock_quantity: 80,
        is_active: true,
      },
    ],
    images: [
      {
        id: "img-brz-wp-1",
        product_id: "prod-brinzaa-washing-powder",
        url: "/images/brinzaa-packshot.jpg",
        alt_text: "BRINZAA Washing Powder upright blue and white pouch",
        sort_order: 1,
      },
    ],
    approved_review_count: 0,
    average_rating: null,
  },
];

export const SEED_SETTINGS: SiteSettings = {
  announcement_text:
    "Official BRINZAA Online Store — Cash on Delivery available across Pakistan.",
  announcement_enabled: true,
  hero_headline: "A New Standard of Clean.",
  hero_subtext:
    "Discover BRINZAA washing powder, created to bring a fresh and confident laundry experience to everyday homes.",
  about_headline: "More Than Just a Wash.",
  about_body:
    "BRINZAA is a Pakistani home-care brand operating its own washing powder manufacturing operation. From sourcing and batch preparation to sealed protective packaging, we focus on consistency, cleanliness, and dependable customer care for homes nationwide.",
  contact_email: "support@brinzaa.pk",
  contact_phone: "+92 300 0000000",
  contact_address: "Pakistan (Manufacturing & Nationwide Dispatch)",
  instagram_url: "",
  facebook_url: "",
  whatsapp_number: "",
  shipping_fee_pkr: 250,
  free_shipping_threshold_pkr: 3000,
  theme_preset: "signature-blue",
  jazzcash_enabled: false,
  jazzcash_title: "",
  jazzcash_number: "",
  easypaisa_enabled: false,
  easypaisa_title: "",
  easypaisa_number: "",
  bank_enabled: false,
  bank_name: "",
  bank_title: "",
  bank_account: "",
  bank_iban: "",
  updated_at: "2026-01-01T00:00:00.000Z",
};

export const SEED_FAQS: FaqItem[] = [
  {
    id: "faq-1",
    question: "How can I purchase BRINZAA products?",
    answer:
      "Browse our Shop page, select your preferred pack size, add it to your cart, and complete checkout in a few steps. You can place an order as a guest or sign in to save your delivery details and view order history.",
    sort_order: 1,
    is_active: true,
  },
  {
    id: "faq-2",
    question: "What pack sizes are available?",
    answer:
      "Currently available pack sizes are shown directly on the Shop and Product Detail pages. Prices, pack weights, and stock levels are managed live by the BRINZAA team.",
    sort_order: 2,
    is_active: true,
  },
  {
    id: "faq-3",
    question: "Which payment methods are supported?",
    answer:
      "Cash on Delivery (COD) is available across Pakistan. Online payment support is built into the checkout and will activate once Pakistani payment gateway merchant credentials are configured.",
    sort_order: 3,
    is_active: true,
  },
  {
    id: "faq-4",
    question: "How can I track my order?",
    answer:
      "Every order receives a unique order number at confirmation (for example, BRZ-261223-1234). Visit the Track Order page and enter your order number with the mobile number used at checkout.",
    sort_order: 4,
    is_active: true,
  },
  {
    id: "faq-5",
    question: "How can I contact customer support?",
    answer:
      "You can reach our team through the Contact page form, or by email and phone listed in the website footer.",
    sort_order: 5,
    is_active: true,
  },
];
