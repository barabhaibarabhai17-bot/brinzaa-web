-- ============================================================================
-- BRINZAA E-Commerce Database Schema (Supabase / PostgreSQL)
-- Run this script in the Supabase SQL Editor to initialize your database.
-- ============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. USER PROFILES & ROLES
-- ============================================================================
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Automatically create a profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper function to check admin status safely
create or replace function public.is_admin()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.user_profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- ============================================================================
-- 2. SAVED ADDRESSES
-- ============================================================================
create table if not exists public.saved_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'Home',
  full_name text not null,
  phone text not null,
  province text not null,
  city text not null,
  address_line text not null,
  postal_code text default '',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 3. CATEGORIES (Scalable for future home-care expansion)
-- ============================================================================
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 4. PRODUCTS, VARIANTS & IMAGES
-- ============================================================================
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  short_description text not null default '',
  description text not null default '',
  verified_features text[] not null default '{}',
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique,
  label text not null,
  weight_grams integer not null default 0,
  price_pkr numeric(12, 2) not null check (price_pkr >= 0),
  compare_at_price_pkr numeric(12, 2) check (compare_at_price_pkr is null or compare_at_price_pkr >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  alt_text text not null default '',
  sort_order integer not null default 0
);

-- ============================================================================
-- 5. ORDERS & ORDER ITEMS
-- ============================================================================
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text default '',
  province text not null,
  city text not null,
  address_line text not null,
  postal_code text default '',
  order_notes text default '',
  payment_method text not null check (payment_method in ('cod', 'online')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  payment_reference text default '',
  order_status text not null default 'pending' check (order_status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  subtotal_pkr numeric(12, 2) not null,
  shipping_pkr numeric(12, 2) not null default 0,
  total_pkr numeric(12, 2) not null,
  tracking_note text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  variant_label text not null,
  sku text not null,
  unit_price_pkr numeric(12, 2) not null,
  quantity integer not null check (quantity > 0),
  line_total_pkr numeric(12, 2) not null
);

-- ============================================================================
-- 6. CUSTOMER REVIEWS (Moderated before publication)
-- ============================================================================
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  author_name text not null,
  city text default '',
  rating integer not null check (rating between 1 and 5),
  title text default '',
  comment text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 7. WEBSITE SETTINGS, FAQS, NEWSLETTER & CONTACT MESSAGES
-- ============================================================================
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  announcement_text text not null default 'Welcome to the official BRINZAA store — Cash on Delivery available across Pakistan.',
  announcement_enabled boolean not null default true,
  hero_headline text not null default 'A New Standard of Clean.',
  hero_subtext text not null default 'Discover BRINZAA washing powder, created to bring a fresh and confident laundry experience to everyday homes.',
  about_headline text not null default 'More Than Just a Wash.',
  about_body text not null default 'BRINZAA is a Pakistani home-care brand operating its own washing powder manufacturing facility. Update this section from the Admin Dashboard with your verified company story, production standards, and team details.',
  contact_email text not null default 'support@brinzaa.pk',
  contact_phone text not null default '+92 300 0000000',
  contact_address text not null default 'Update business address in Admin > Website Management',
  instagram_url text not null default '',
  facebook_url text not null default '',
  whatsapp_number text not null default '',
  shipping_fee_pkr numeric(12, 2) not null default 250,
  free_shipping_threshold_pkr numeric(12, 2) not null default 3000,
  theme_preset text not null default 'signature-blue',
  updated_at timestamptz not null default now()
);

create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  consented_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text default '',
  subject text default '',
  message text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 8. INDEXES
-- ============================================================================
create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_slug on public.products(slug);
create index if not exists idx_variants_product on public.product_variants(product_id);
create index if not exists idx_orders_number on public.orders(order_number);
create index if not exists idx_orders_user on public.orders(user_id);
create index if not exists idx_orders_status on public.orders(order_status);
create index if not exists idx_reviews_product_status on public.reviews(product_id, status);

-- ============================================================================
-- 9. ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.user_profiles enable row level security;
alter table public.saved_addresses enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.reviews enable row level security;
alter table public.site_settings enable row level security;
alter table public.faqs enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.contact_messages enable row level security;

-- Public read policies for storefront catalog
create policy "Public read active categories" on public.categories for select using (is_active = true or public.is_admin());
create policy "Admin manage categories" on public.categories for all using (public.is_admin());

create policy "Public read active products" on public.products for select using (is_active = true or public.is_admin());
create policy "Admin manage products" on public.products for all using (public.is_admin());

create policy "Public read active variants" on public.product_variants for select using (is_active = true or public.is_admin());
create policy "Admin manage variants" on public.product_variants for all using (public.is_admin());

create policy "Public read product images" on public.product_images for select using (true);
create policy "Admin manage product images" on public.product_images for all using (public.is_admin());

create policy "Public read site settings" on public.site_settings for select using (true);
create policy "Admin manage site settings" on public.site_settings for all using (public.is_admin());

create policy "Public read active faqs" on public.faqs for select using (is_active = true or public.is_admin());
create policy "Admin manage faqs" on public.faqs for all using (public.is_admin());

-- Reviews: public reads only approved; anyone can submit as pending; admin moderates
create policy "Public read approved reviews" on public.reviews for select using (status = 'approved' or public.is_admin());
create policy "Public submit pending review" on public.reviews for insert with check (status = 'pending');
create policy "Admin manage reviews" on public.reviews for all using (public.is_admin());

-- User profiles & addresses
create policy "Users view own profile" on public.user_profiles for select using (auth.uid() = id or public.is_admin());
create policy "Users update own profile" on public.user_profiles for update using (auth.uid() = id) with check (auth.uid() = id and role = (select role from public.user_profiles where id = auth.uid()));
create policy "Users manage own addresses" on public.saved_addresses for all using (auth.uid() = user_id or public.is_admin());

-- Orders: users view their own; admin manages all; server API uses service role for order creation
create policy "Users view own orders" on public.orders for select using (auth.uid() = user_id or public.is_admin());
create policy "Admin manage orders" on public.orders for all using (public.is_admin());
create policy "Users view own order items" on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin()))
);
create policy "Admin manage order items" on public.order_items for all using (public.is_admin());

-- Newsletter & contact messages
create policy "Public subscribe newsletter" on public.newsletter_subscribers for insert with check (true);
create policy "Admin view newsletter" on public.newsletter_subscribers for select using (public.is_admin());
create policy "Public submit contact message" on public.contact_messages for insert with check (true);
create policy "Admin view contact messages" on public.contact_messages for select using (public.is_admin());

-- ============================================================================
-- 10. INITIAL SEED DATA (No fake reviews or unverified product claims)
-- ============================================================================
insert into public.site_settings (id) values (1) on conflict (id) do nothing;

insert into public.categories (name, slug, description, is_active, sort_order) values
  ('Washing Powder', 'washing-powder', 'Everyday laundry washing powder manufactured by BRINZAA.', true, 1),
  ('Liquid Detergent', 'liquid-detergent', 'Future home-care category (not yet published).', false, 2),
  ('Fabric Softener', 'fabric-softener', 'Future home-care category (not yet published).', false, 3),
  ('Refill Packs', 'refill-packs', 'Future home-care category (not yet published).', false, 4)
on conflict (slug) do nothing;

insert into public.faqs (question, answer, sort_order, is_active) values
  ('How can I purchase BRINZAA products?', 'Browse our Shop page, select your preferred pack size, add it to your shopping cart, and complete your order through our mobile-friendly checkout. You can purchase as a guest or create an account to save your delivery details.', 1, true),
  ('What pack sizes are available?', 'Current available pack sizes are listed directly on the Shop and Product pages. Pack weights, pricing, and stock availability can be updated anytime by the BRINZAA team.', 2, true),
  ('Which payment methods are supported?', 'Cash on Delivery (COD) is available across Pakistan. Online payment support is prepared for Pakistani payment gateways once merchant onboarding is finalized.', 3, true),
  ('How can I track my order?', 'After placing an order, you receive a unique order number. Visit the Track Order page and enter your order number and mobile number to view your live order status.', 4, true),
  ('How can I contact customer support?', 'Reach our customer support team using the Contact page form, email, or phone number listed in the website footer.', 5, true);
