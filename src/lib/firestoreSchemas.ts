import { z } from "zod";

/**
 * Validation schemas synchronized verbatim with `firebase-blueprint.json` and `firestore.rules`.
 * Guarantees every repository write respects existing field names, enums, regexes, and bounds.
 */

export const DOC_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
export const SLUG_REGEX = /^[a-z0-9-]+$/;
export const ORDER_NUMBER_REGEX = /^[A-Z0-9-]+$/;

export const docIdSchema = z.string().regex(DOC_ID_REGEX, "Invalid document ID.");

export const safeUrlSchema = z
  .string()
  .max(300)
  .refine(
    (val) => {
      if (val === "") return true;
      if (val.startsWith("/")) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "URL must use http(s) or a relative path." }
  );

export const themePresetEnum = z.enum([
  "signature-blue",
  "aqua-teal",
  "royal-indigo",
  "crisp-slate",
]);

export const paymentMethodEnum = z.enum([
  "cod",
  "jazzcash",
  "easypaisa",
  "bank_transfer",
  "online",
]);

export const paymentStatusEnum = z.enum([
  "pending",
  "paid",
  "failed",
  "refunded",
]);

export const orderStatusEnum = z.enum([
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
]);

export const reviewStatusEnum = z.enum(["pending", "approved", "rejected"]);

export const siteSettingsDocSchema = z
  .object({
    announcement_text: z.string().max(300).default(""),
    announcement_enabled: z.boolean().default(true),
    hero_headline: z.string().min(1).max(160),
    hero_subtext: z.string().max(400).default(""),
    about_headline: z.string().max(160).default(""),
    about_body: z.string().max(3000).default(""),
    contact_email: z.string().min(3).max(160),
    contact_phone: z.string().max(60).default(""),
    contact_address: z.string().max(400).default(""),
    instagram_url: safeUrlSchema.default(""),
    facebook_url: safeUrlSchema.default(""),
    whatsapp_number: z.string().max(40).default(""),
    shipping_fee_pkr: z.number().finite().min(0),
    free_shipping_threshold_pkr: z.number().finite().min(0),
    theme_preset: themePresetEnum.default("signature-blue"),
    jazzcash_enabled: z.boolean().default(false),
    jazzcash_title: z.string().max(120).default(""),
    jazzcash_number: z.string().max(40).default(""),
    easypaisa_enabled: z.boolean().default(false),
    easypaisa_title: z.string().max(120).default(""),
    easypaisa_number: z.string().max(40).default(""),
    bank_enabled: z.boolean().default(false),
    bank_name: z.string().max(120).default(""),
    bank_title: z.string().max(120).default(""),
    bank_account: z.string().max(60).default(""),
    bank_iban: z.string().max(60).default(""),
    updated_at: z.string().max(60),
  })
  .strict();

export const categoryDocSchema = z
  .object({
    name: z.string().min(1).max(80),
    slug: z.string().min(1).max(80).regex(SLUG_REGEX),
    description: z.string().max(400).default(""),
    is_active: z.boolean(),
    sort_order: z.number().finite(),
  })
  .strict();

export const productVariantSchema = z.object({
  id: z.string().min(1).max(128),
  product_id: z.string().min(1).max(128),
  sku: z.string().min(1).max(80),
  label: z.string().min(1).max(80),
  weight_grams: z.number().finite().min(0),
  price_pkr: z.number().finite().min(0),
  compare_at_price_pkr: z.number().finite().min(0).nullable(),
  stock_quantity: z.number().int().min(0),
  is_active: z.boolean(),
});

export const productImageSchema = z.object({
  id: z.string().min(1).max(128),
  product_id: z.string().min(1).max(128),
  url: safeUrlSchema.refine((v) => v.length > 0, "Image URL is required."),
  alt_text: z.string().max(240).default(""),
  sort_order: z.number().finite(),
});

export const productDocSchema = z
  .object({
    category_id: z.string().min(1).max(128),
    category_name: z.string().max(80).default(""),
    category_slug: z.string().max(80).default(""),
    name: z.string().min(1).max(160),
    slug: z.string().min(1).max(160),
    short_description: z.string().max(400).default(""),
    description: z.string().max(4000).default(""),
    verified_features: z.array(z.string().max(240)).max(15).default([]),
    is_featured: z.boolean(),
    is_active: z.boolean(),
    variants: z.array(productVariantSchema).max(20),
    images: z.array(productImageSchema).max(12).default([]),
    created_at: z.string().max(60),
    updated_at: z.string().max(60),
  })
  .strict();

export const faqDocSchema = z
  .object({
    question: z.string().min(3).max(300),
    answer: z.string().min(3).max(2000),
    sort_order: z.number().finite(),
    is_active: z.boolean(),
  })
  .strict();

export const reviewDocSchema = z
  .object({
    product_id: z.string().min(1).max(128),
    author_name: z.string().min(2).max(100),
    city: z.string().max(80).default(""),
    rating: z.number().finite().min(1).max(5),
    title: z.string().max(160).default(""),
    comment: z.string().min(5).max(1500),
    status: reviewStatusEnum,
    created_at: z.string().min(10).max(60),
  })
  .strict();

export const orderItemSchema = z.object({
  id: z.string().min(1).max(128),
  order_id: z.string().min(1).max(128),
  product_id: z.string().max(128).nullable(),
  variant_id: z.string().max(128).nullable(),
  product_name: z.string().min(1).max(160),
  variant_label: z.string().min(1).max(80),
  sku: z.string().max(80).default(""),
  unit_price_pkr: z.number().finite().min(0),
  quantity: z.number().int().min(1).max(1000),
  line_total_pkr: z.number().finite().min(0),
});

export const orderDocSchema = z
  .object({
    order_number: z.string().min(6).max(40).regex(ORDER_NUMBER_REGEX),
    user_id: z.string().max(128),
    customer_name: z.string().min(2).max(120),
    customer_phone: z.string().min(8).max(30),
    customer_email: z.string().max(160).default(""),
    province: z.string().min(2).max(80),
    city: z.string().min(2).max(80),
    address_line: z.string().min(5).max(400),
    postal_code: z.string().max(20).default(""),
    order_notes: z.string().max(500).default(""),
    payment_method: paymentMethodEnum,
    payment_status: paymentStatusEnum,
    payment_reference: z.string().max(120).default(""),
    order_status: orderStatusEnum,
    subtotal_pkr: z.number().finite().positive(),
    shipping_pkr: z.number().finite().min(0),
    total_pkr: z.number().finite().positive(),
    tracking_note: z.string().max(300).default(""),
    items: z.array(orderItemSchema).min(1).max(50),
    created_at: z.string().min(10).max(60),
    updated_at: z.string().min(10).max(60),
  })
  .strict();

export const orderTrackingDocSchema = z
  .object({
    order_id: z.string().min(1).max(128),
    order_number: z.string().min(6).max(40).regex(ORDER_NUMBER_REGEX),
    order_status: orderStatusEnum,
    payment_method: paymentMethodEnum,
    payment_status: paymentStatusEnum,
    payment_reference: z.string().max(120).default(""),
    city: z.string().min(2).max(80),
    province: z.string().min(2).max(80),
    subtotal_pkr: z.number().finite().positive(),
    shipping_pkr: z.number().finite().min(0),
    total_pkr: z.number().finite().positive(),
    tracking_note: z.string().max(300).default(""),
    items: z.array(orderItemSchema).min(1).max(50),
    created_at: z.string().min(10).max(60),
  })
  .strict();

export const createOrderInputSchema = z.object({
  customer_name: z.string().trim().min(2).max(120),
  customer_phone: z.string().trim().min(8).max(30),
  customer_email: z.string().trim().email().max(160).optional().or(z.literal("")),
  province: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  address_line: z.string().trim().min(5).max(400),
  postal_code: z.string().trim().max(20).optional().default(""),
  order_notes: z.string().trim().max(500).optional().default(""),
  payment_method: paymentMethodEnum,
  payment_reference: z.string().trim().max(120).optional().default(""),
  items: z
    .array(
      z.object({
        product_id: docIdSchema,
        variant_id: z.string().min(1).max(128),
        quantity: z.coerce.number().int().min(1).max(10),
      })
    )
    .min(1)
    .max(50),
});

export const orderUpdatePatchSchema = z
  .object({
    order_status: orderStatusEnum.optional(),
    payment_status: paymentStatusEnum.optional(),
    payment_reference: z.string().trim().max(120).optional(),
    tracking_note: z.string().trim().max(300).optional(),
  })
  .strict();

export const subscriberDocSchema = z
  .object({
    email: z.string().trim().email().min(5).max(160),
    consented_at: z.string().min(10).max(60),
  })
  .strict();

export const contactMessageDocSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().min(5).max(160),
    phone: z.string().trim().max(40).default(""),
    subject: z.string().trim().max(160).default(""),
    message: z.string().trim().min(5).max(2000),
    created_at: z.string().min(10).max(60),
  })
  .strict();

export const savedAddressDocSchema = z
  .object({
    user_id: z.string().min(1).max(128),
    label: z.string().trim().min(1).max(60),
    full_name: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(8).max(30),
    province: z.string().trim().min(2).max(80),
    city: z.string().trim().min(2).max(80),
    address_line: z.string().trim().min(5).max(400),
    postal_code: z.string().trim().max(20).default(""),
    is_default: z.boolean().default(false),
  })
  .strict();
