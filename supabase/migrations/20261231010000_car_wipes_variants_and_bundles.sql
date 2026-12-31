-- Consolidate Car Interior Cleaning Wipes into a single parent product with 40 Wipes & 80 Wipes variants,
-- extend product_variants & shipping_profiles, add whole-PKR bundle rounding + shipping to place_order,
-- and store internal procurement costs exclusively in private.supplier_variants.

alter table public.shipping_profiles
  add column if not exists code text,
  add column if not exists is_free_delivery boolean not null default true,
  add column if not exists flat_fee_minor bigint not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'shipping_profiles_code_key' and conrelid = 'public.shipping_profiles'::regclass
  ) then
    alter table public.shipping_profiles add constraint shipping_profiles_code_key unique (code);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'shipping_profiles_flat_fee_check' and conrelid = 'public.shipping_profiles'::regclass
  ) then
    alter table public.shipping_profiles add constraint shipping_profiles_flat_fee_check check (flat_fee_minor >= 0);
  end if;
end $$;

insert into public.shipping_profiles (id, code, name, public_summary, is_free_delivery, flat_fee_minor, is_active)
values (
  '10000000-0000-4000-8000-000000000101',
  'free-delivery',
  'Free Delivery',
  'Free delivery across Pakistan',
  true,
  0,
  true
)
on conflict (code) do update
set
  name = excluded.name,
  public_summary = excluded.public_summary,
  is_free_delivery = excluded.is_free_delivery,
  flat_fee_minor = excluded.flat_fee_minor,
  is_active = excluded.is_active,
  updated_at = now();

alter table public.product_variants
  add column if not exists subtitle text,
  add column if not exists badge_text text,
  add column if not exists pack_size integer,
  add column if not exists pack_unit text,
  add column if not exists shipping_profile_id uuid references public.shipping_profiles(id) on delete set null,
  add column if not exists specifications jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'product_variants_pack_size_check' and conrelid = 'public.product_variants'::regclass
  ) then
    alter table public.product_variants add constraint product_variants_pack_size_check check (pack_size is null or pack_size > 0);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'product_variants_specifications_array_check' and conrelid = 'public.product_variants'::regclass
  ) then
    alter table public.product_variants add constraint product_variants_specifications_array_check check (jsonb_typeof(specifications) = 'array');
  end if;
end $$;

create index if not exists products_shipping_profile_idx on public.products(shipping_profile_id) where shipping_profile_id is not null;
create index if not exists product_variants_shipping_profile_idx on public.product_variants(shipping_profile_id) where shipping_profile_id is not null;

alter table public.orders
  add column if not exists shipping_minor bigint not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_shipping_minor_check' and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders add constraint orders_shipping_minor_check check (shipping_minor >= 0);
  end if;
end $$;

alter table public.order_items
  add column if not exists variant_sku text;

create or replace function public.place_order(
  p_channel text, p_lines jsonb, p_customer jsonb,
  p_idempotency_key uuid, p_expected_total_minor bigint
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  line jsonb;
  item record;
  order_row public.orders%rowtype;
  seen uuid[] := array[]::uuid[];
  variant_id uuid;
  quantity integer;
  discount_pct integer;
  unit_minor bigint;
  line_minor bigint;
  subtotal_minor bigint := 0;
  line_total_sum bigint := 0;
  shipping_minor bigint := 0;
  total_minor bigint := 0;
  currency text;
  summary text := '';
  name_text text := pg_catalog.btrim(p_customer->>'fullName');
  email_text text := pg_catalog.btrim(p_customer->>'email');
  phone_text text := pg_catalog.btrim(p_customer->>'phone');
  address_text text := pg_catalog.btrim(p_customer->>'street');
  address2_text text := nullif(pg_catalog.btrim(p_customer->>'address2'), '');
  city_text text := pg_catalog.btrim(p_customer->>'city');
  province_text text := nullif(pg_catalog.btrim(p_customer->>'province'), '');
  postal_text text := pg_catalog.btrim(p_customer->>'postalCode');
  country_text text := pg_catalog.btrim(p_customer->>'country');
begin
  if p_channel is null or p_channel not in ('online', 'whatsapp') or p_idempotency_key is null
    or pg_catalog.jsonb_typeof(p_lines) is distinct from 'array'
    or pg_catalog.jsonb_array_length(p_lines) not between 1 and 50
    or pg_catalog.jsonb_typeof(p_customer) is distinct from 'object' then
    raise exception 'Invalid order request';
  end if;
  if coalesce(pg_catalog.length(name_text), 0) not between 1 and 120
    or coalesce(pg_catalog.length(email_text), 0) not between 3 and 254
    or coalesce(email_text, '') !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or coalesce(pg_catalog.length(phone_text), 0) not between 7 and 30
    or coalesce(pg_catalog.length(address_text), 0) not between 1 and 200
    or pg_catalog.length(address2_text) > 200
    or coalesce(pg_catalog.length(city_text), 0) not between 1 and 100
    or pg_catalog.length(province_text) > 100
    or coalesce(pg_catalog.length(postal_text), 0) not between 1 and 30
    or coalesce(pg_catalog.length(country_text), 0) not between 1 and 100 then
    raise exception 'Invalid customer details';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_idempotency_key::text, 0));
  select * into order_row from public.orders where idempotency_key = p_idempotency_key;
  if found then
    return pg_catalog.jsonb_build_object('orderId', order_row.id,
      'orderNumber', order_row.order_number, 'totalMinor', order_row.total_minor,
      'currency', order_row.currency);
  end if;

  for line in select value from pg_catalog.jsonb_array_elements(p_lines) order by value->>'variantId' loop
    if pg_catalog.jsonb_typeof(line) is distinct from 'object'
      or coalesce(line->>'variantId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(line->>'quantity', '') !~ '^[1-9][0-9]{0,2}$' then
      raise exception 'Invalid order item';
    end if;
    variant_id := (line->>'variantId')::uuid;
    quantity := (line->>'quantity')::integer;
    if variant_id = any(seen) then raise exception 'Duplicate order item'; end if;
    seen := pg_catalog.array_append(seen, variant_id);
    select v.product_id, v.price_minor, v.stock_quantity, v.availability_status,
      p.name, p.currency, v.title, v.sku,
      sp.is_free_delivery, sp.flat_fee_minor, sp.is_active as sp_active
    into item
    from public.product_variants v
    join public.products p on p.id = v.product_id
    left join public.shipping_profiles sp on sp.id = coalesce(v.shipping_profile_id, p.shipping_profile_id)
    where v.id = variant_id and v.is_active and p.status = 'active'
      and p.published_at <= now() for update of v;
    if not found then raise exception 'Item is unavailable'; end if;
    if item.availability_status <> 'available'
      or item.stock_quantity is null or item.stock_quantity < quantity then
      raise exception 'Item is unavailable';
    end if;
    if currency is not null and currency <> item.currency then
      raise exception 'Mixed currencies are unavailable';
    end if;
    currency := item.currency;
    discount_pct := case when quantity >= 3 then 15 when quantity = 2 then 10 else 0 end;
    if item.currency = 'PKR' and discount_pct > 0 then
      line_minor := pg_catalog.round((item.price_minor::numeric * quantity * (100 - discount_pct)) / 10000)::bigint * 100;
      unit_minor := pg_catalog.round(line_minor::numeric / quantity)::bigint;
    else
      unit_minor := pg_catalog.round(item.price_minor::numeric * (100 - discount_pct) / 100)::bigint;
      line_minor := unit_minor * quantity;
    end if;
    if item.sp_active is true and item.is_free_delivery is false and item.flat_fee_minor > 0 then
      shipping_minor := greatest(shipping_minor, item.flat_fee_minor);
    end if;
    subtotal_minor := subtotal_minor + item.price_minor * quantity;
    line_total_sum := line_total_sum + line_minor;
    summary := summary || case when summary = '' then '' else '; ' end ||
      item.name || coalesce(' (' || item.title || ')', '') || ' x' || quantity;
  end loop;

  total_minor := line_total_sum + shipping_minor;
  if p_expected_total_minor is distinct from total_minor then
    raise exception 'Order total changed';
  end if;

  insert into public.orders (idempotency_key, channel, customer_name, customer_email,
    customer_phone, address_line1, address_line2, city, province, postal_code, country,
    currency, subtotal_minor, discount_minor, shipping_minor, total_minor, items_summary)
  values (p_idempotency_key, p_channel, name_text, email_text, phone_text,
    address_text, address2_text, city_text, province_text, postal_text, country_text,
    currency, subtotal_minor, subtotal_minor - line_total_sum, shipping_minor, total_minor, summary)
  returning * into order_row;

  for line in select value from pg_catalog.jsonb_array_elements(p_lines) loop
    variant_id := (line->>'variantId')::uuid;
    quantity := (line->>'quantity')::integer;
    select v.product_id, v.price_minor, p.name, p.currency, v.title, v.sku into item
    from public.product_variants v join public.products p on p.id = v.product_id
    where v.id = variant_id;
    discount_pct := case when quantity >= 3 then 15 when quantity = 2 then 10 else 0 end;
    if item.currency = 'PKR' and discount_pct > 0 then
      line_minor := pg_catalog.round((item.price_minor::numeric * quantity * (100 - discount_pct)) / 10000)::bigint * 100;
      unit_minor := pg_catalog.round(line_minor::numeric / quantity)::bigint;
    else
      unit_minor := pg_catalog.round(item.price_minor::numeric * (100 - discount_pct) / 100)::bigint;
      line_minor := unit_minor * quantity;
    end if;
    insert into public.order_items (order_id, product_id, variant_id, product_name,
      variant_title, variant_sku, quantity, base_unit_minor, charged_unit_minor, line_total_minor)
    values (order_row.id, item.product_id, variant_id, item.name, item.title, item.sku,
      quantity, item.price_minor, unit_minor, line_minor);
    update public.product_variants set stock_quantity = stock_quantity - quantity
    where id = variant_id;
  end loop;
  return pg_catalog.jsonb_build_object('orderId', order_row.id,
    'orderNumber', order_row.order_number, 'totalMinor', total_minor,
    'currency', currency);
end $$;

revoke all on function public.place_order(text, jsonb, jsonb, uuid, bigint) from public, anon, authenticated;
grant execute on function public.place_order(text, jsonb, jsonb, uuid, bigint) to service_role;

-- Archive the standalone duplicate 40-pack product while preserving its historical order FK integrity.
update public.products
set
  status = 'archived',
  published_at = null,
  recommendation_enabled = false,
  updated_at = now()
where id = '09ae5796-0dfd-514b-be6f-61713a1d5b9e';

update public.product_variants
set
  is_active = false,
  is_default = false,
  sku = case when sku = 'HHC-ROW-47' then 'HHC-ROW-47-LEGACY' else sku end,
  updated_at = now()
where id = '5a98fbb8-7316-5f28-b6d7-62823d6db7e8'
  and product_id = '09ae5796-0dfd-514b-be6f-61713a1d5b9e';

-- Configure the unified Car Interior Cleaning Wipes parent product, preserving its existing slug.
update public.products
set
  name = 'Car Interior Cleaning Wipes',
  short_description = 'Pre-moistened quick-shine wipes for dashboards, consoles, door panels, and leather seats. Available in 40 Wipes and 80 Wipes packs with free delivery.',
  description = E'Keep your car cabin spotless in seconds with pre-moistened Car Interior Cleaning Wipes.\n\nKey Features\n- Streak-Free Shine: Removes dust, fingerprints, and everyday grime without oily residue.\n- Multi-Surface Care: Safe for dashboards, centre consoles, door panels, vinyl, and sealed leather seats.\n- Resealable Flip-Top Lid: Locks in moisture so every wipe stays fresh in your glove box or door pocket.\n\nWhat''s Included\n- 1 sealed flip-top pack in your chosen size (40 Wipes Standard Pack or 80 Wipes Value Pack)\n- Free delivery across Pakistan on every order',
  card_attribute = '40 or 80 Wipes · Free Delivery',
  seo_title = 'Car Interior Cleaning Wipes (40 & 80 Wipes) | MONTAGEPK',
  seo_description = 'Shop Car Interior Cleaning Wipes in 40 Wipes (Standard Pack) and 80 Wipes (Value Pack). Save up to 15% on multi-pack bundles with free delivery across Pakistan.',
  shipping_profile_id = '10000000-0000-4000-8000-000000000101',
  extra_details = '[
    {"label":"Surfaces","value":"Dashboard, Console, Door Panels, Leather Seats"},
    {"label":"Closure","value":"Resealable flip-top moisture lock lid"},
    {"label":"Delivery","value":"Free delivery across Pakistan"}
  ]'::jsonb,
  status = 'active',
  updated_at = now()
where id = 'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47';

-- Create the Pack Size option and its two option values on the unified product.
insert into public.product_options (id, product_id, name, key, display_type, sort_order)
values (
  'a9a6fef3-d3ec-4c8e-bb95-4c7896cd3f01',
  'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47',
  'Pack Size',
  'pack_size',
  'button',
  0
)
on conflict (product_id, key) do update
set
  name = excluded.name,
  display_type = excluded.display_type,
  sort_order = excluded.sort_order;

insert into public.product_option_values (id, product_id, option_id, label, value_key, sort_order)
values
  (
    'a9a6fef3-d3ec-4c8e-bb95-4c7896cd3f40',
    'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47',
    (select id from public.product_options where product_id = 'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47' and key = 'pack_size'),
    '40 Wipes',
    '40-wipes',
    0
  ),
  (
    'a9a6fef3-d3ec-4c8e-bb95-4c7896cd3f80',
    'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47',
    (select id from public.product_options where product_id = 'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47' and key = 'pack_size'),
    '80 Wipes',
    '80-wipes',
    1
  )
on conflict (option_id, value_key) do update
set
  label = excluded.label,
  sort_order = excluded.sort_order;

-- Update existing 80 Wipes variant as the default Value Pack.
update public.product_variants
set
  sku = 'HHC-ROW-53',
  title = '80 Wipes',
  subtitle = 'Value Pack',
  badge_text = 'Best Value',
  pack_size = 80,
  pack_unit = 'wipe',
  option_signature = 'pack_size:80-wipes',
  price_minor = 89900,
  compare_at_price_minor = null,
  is_active = true,
  is_default = true,
  inventory_mode = 'tracked',
  stock_quantity = coalesce(stock_quantity, 999),
  availability_status = case when coalesce(stock_quantity, 999) > 0 then 'available' else 'out_of_stock' end,
  shipping_profile_id = '10000000-0000-4000-8000-000000000101',
  specifications = '[
    {"label":"Pack Size","value":"80 Wipes (Value Pack)"},
    {"label":"Cost per Wipe","value":"PKR 11.24 / wipe"},
    {"label":"SKU","value":"HHC-ROW-53"},
    {"label":"Delivery","value":"Free across Pakistan"}
  ]'::jsonb,
  sort_order = 1,
  updated_at = now()
where id = 'ff96d81c-e38c-5551-ae19-f8e13ce681f6'
  and product_id = 'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47';

-- Add the 40 Wipes Standard Pack variant under the same parent product.
insert into public.product_variants (
  id, product_id, sku, title, subtitle, badge_text, pack_size, pack_unit,
  option_signature, price_minor, compare_at_price_minor,
  is_active, is_default, inventory_mode, stock_quantity, availability_status,
  shipping_profile_id, specifications, sort_order
)
values (
  '40a6fef3-d3ec-4c8e-bb95-4c7896cd3f40',
  'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47',
  'HHC-ROW-47',
  '40 Wipes',
  'Standard Pack',
  null,
  40,
  'wipe',
  'pack_size:40-wipes',
  74900,
  null,
  true,
  false,
  'tracked',
  998,
  'available',
  '10000000-0000-4000-8000-000000000101',
  '[
    {"label":"Pack Size","value":"40 Wipes (Standard Pack)"},
    {"label":"Cost per Wipe","value":"PKR 18.73 / wipe"},
    {"label":"SKU","value":"HHC-ROW-47"},
    {"label":"Delivery","value":"Free across Pakistan"}
  ]'::jsonb,
  0
)
on conflict (product_id, option_signature) do update
set
  sku = excluded.sku,
  title = excluded.title,
  subtitle = excluded.subtitle,
  badge_text = excluded.badge_text,
  pack_size = excluded.pack_size,
  pack_unit = excluded.pack_unit,
  price_minor = excluded.price_minor,
  compare_at_price_minor = excluded.compare_at_price_minor,
  is_active = excluded.is_active,
  is_default = excluded.is_default,
  shipping_profile_id = excluded.shipping_profile_id,
  specifications = excluded.specifications,
  sort_order = excluded.sort_order,
  updated_at = now();

insert into public.variant_option_values (variant_id, product_id, option_id, value_id)
select
  v.id,
  v.product_id,
  o.id,
  ov.id
from public.product_variants v
join public.product_options o on o.product_id = v.product_id and o.key = 'pack_size'
join public.product_option_values ov on ov.option_id = o.id
  and ((v.pack_size = 40 and ov.value_key = '40-wipes') or (v.pack_size = 80 and ov.value_key = '80-wipes'))
where v.product_id = 'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47'
on conflict (variant_id, option_id) do update
set value_id = excluded.value_id;

-- Tag 80-pack-specific images to the 80 Wipes variant so they never misrepresent the 40-pack variant.
update public.product_media
set variant_id = 'ff96d81c-e38c-5551-ae19-f8e13ce681f6'
where product_id = 'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47'
  and id in (
    '77025b3a-63fa-40dd-92b1-18c6bc61ce91',
    'a1e868d6-15b4-490c-8007-dfec3d7916cb'
  );

-- Provide temporary non-misleading variant media for the 40 Wipes variant (easy to replace via Admin Media Manager).
insert into public.product_media (
  id, product_id, variant_id, media_type, storage_bucket, storage_path,
  alt_text, width, height, sort_order, is_primary, is_published, mime_type
)
values
  (
    '40a6fef3-0001-4c8e-bb95-4c7896cd3f40',
    'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47',
    '40a6fef3-d3ec-4c8e-bb95-4c7896cd3f40',
    'image',
    'product-media',
    'hhc/hhc-premium-80pcs-car-interior-wipes-quick-shine-dust-removal-st-53/02-Car-Wipes-Lifestyle-Dashboard-Cleaning.webp',
    'Car Interior Cleaning Wipes (40 Wipes) — Dashboard Cleaning',
    1254,
    1254,
    0,
    true,
    true,
    'image/webp'
  ),
  (
    '40a6fef3-0002-4c8e-bb95-4c7896cd3f40',
    'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47',
    '40a6fef3-d3ec-4c8e-bb95-4c7896cd3f40',
    'image',
    'product-media',
    'hhc/hhc-premium-80pcs-car-interior-wipes-quick-shine-dust-removal-st-53/05-Car-Wipes-Unfolded-Wipe-Texture.webp',
    'Car Interior Cleaning Wipes (40 Wipes) — Unfolded Pre-Moistened Wipe',
    1254,
    1254,
    1,
    false,
    true,
    'image/webp'
  ),
  (
    '40a6fef3-0003-4c8e-bb95-4c7896cd3f40',
    'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47',
    '40a6fef3-d3ec-4c8e-bb95-4c7896cd3f40',
    'image',
    'product-media',
    'hhc/hhc-premium-car-interior-cleaning-wipes-quick-shine-dust-removal-47/047-Premium-Car-Interior-Cleaning-Wipes-image-04.jpg',
    'Car Interior Cleaning Wipes (40 Wipes) — Before and After Interior Seat Cleaning',
    418,
    720,
    2,
    false,
    true,
    'image/jpeg'
  )
on conflict (id) do update
set
  storage_path = excluded.storage_path,
  alt_text = excluded.alt_text,
  sort_order = excluded.sort_order,
  is_primary = excluded.is_primary,
  is_published = excluded.is_published;

-- Store internal procurement costs in protected private schema (inaccessible to anon/authenticated).
insert into private.suppliers (id, name, fulfillment_origin, status)
values (
  '20000000-0000-4000-8000-000000000001',
  'MontagePK Primary Supplier',
  'Pakistan',
  'active'
)
on conflict (id) do update
set status = excluded.status, updated_at = now();

insert into private.supplier_variants (
  id, variant_id, supplier_id, supplier_sku, cost_minor, cost_currency,
  supplier_stock_status, is_preferred
)
values
  (
    '30000000-0000-4000-8000-000000000040',
    '40a6fef3-d3ec-4c8e-bb95-4c7896cd3f40',
    '20000000-0000-4000-8000-000000000001',
    'HHC-ROW-47',
    16000,
    'PKR',
    'available',
    true
  ),
  (
    '30000000-0000-4000-8000-000000000080',
    'ff96d81c-e38c-5551-ae19-f8e13ce681f6',
    '20000000-0000-4000-8000-000000000001',
    'HHC-ROW-53',
    26000,
    'PKR',
    'available',
    true
  )
on conflict (supplier_id, supplier_sku) do update
set
  variant_id = excluded.variant_id,
  cost_minor = excluded.cost_minor,
  cost_currency = excluded.cost_currency,
  supplier_stock_status = excluded.supplier_stock_status,
  is_preferred = excluded.is_preferred;
