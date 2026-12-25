-- ============================================================================
-- Optional Starter Product Seed for BRINZAA (Run AFTER schema.sql)
-- Edit pack weights, SKUs, and PKR prices to match your confirmed catalog.
-- ============================================================================

with cat as (
  select id from public.categories where slug = 'washing-powder' limit 1
),
prod as (
  insert into public.products (
    category_id, name, slug, short_description, description,
    verified_features, is_featured, is_active
  )
  select
    cat.id,
    'BRINZAA Washing Powder',
    'brinzaa-washing-powder',
    'Everyday laundry washing powder manufactured directly by BRINZAA, offered in convenient household pack sizes.',
    'BRINZAA Washing Powder is produced at our own manufacturing facility with a focus on consistent quality, sealed protective packaging, and a fresh everyday laundry experience. Update final product usage directions, exact ingredients, and pack weights in the Admin Dashboard once supplied.',
    ARRAY[
      'Manufactured by BRINZAA',
      'Sealed protective packaging',
      'Suitable for everyday household laundry',
      'Available in multiple pack sizes (editable in Admin)'
    ],
    true,
    true
  from cat
  on conflict (slug) do update set updated_at = now()
  returning id
)
insert into public.product_variants (
  product_id, sku, label, weight_grams, price_pkr, stock_quantity, is_active
)
select prod.id, v.sku, v.label, v.weight_grams, v.price_pkr, v.stock_quantity, true
from prod
cross join (values
  ('BRZ-WP-500G', '500 g Pouch (Sample)', 500, 220, 100),
  ('BRZ-WP-1KG', '1 kg Pack (Sample)', 1000, 420, 120),
  ('BRZ-WP-2KG', '2 kg Family Pack (Sample)', 2000, 810, 80)
) as v(sku, label, weight_grams, price_pkr, stock_quantity)
on conflict (sku) do nothing;

insert into public.product_images (product_id, url, alt_text, sort_order)
select id, '/images/brinzaa-packshot.jpg', 'BRINZAA Washing Powder upright blue and white pouch', 1
from public.products
where slug = 'brinzaa-washing-powder'
and not exists (
  select 1 from public.product_images pi
  where pi.product_id = public.products.id
);
