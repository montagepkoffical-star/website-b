create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
revoke all on function public.touch_updated_at() from public, anon, authenticated;

create table public.shipping_profiles (
  id uuid primary key default gen_random_uuid(), name text not null check (length(trim(name)) > 0),
  public_summary text, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.products (
  id uuid primary key default gen_random_uuid(), slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) > 0), short_description text, description text, card_attribute text, brand text,
  status text not null default 'draft' check (status in ('draft','active','archived')),
  published_at timestamptz, currency text not null check (currency ~ '^[A-Z]{3}$'),
  shipping_profile_id uuid references public.shipping_profiles(id) on delete set null,
  seo_title text, seo_description text, is_featured boolean not null default false,
  recommendation_enabled boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index products_public_idx on public.products(status,published_at,slug);
create table public.categories (
  id uuid primary key default gen_random_uuid(), parent_id uuid references public.categories(id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'), name text not null,
  description text, is_active boolean not null default true, sort_order integer not null default 0 check (sort_order >= 0),
  check (parent_id is distinct from id)
);
create index categories_parent_idx on public.categories(parent_id);
create table public.product_categories (
  product_id uuid not null references public.products(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  is_primary boolean not null default false, primary key(product_id,category_id)
);
create unique index product_primary_category_idx on public.product_categories(product_id) where is_primary;
create index product_categories_category_idx on public.product_categories(category_id,product_id);
create table public.product_options (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  name text not null, key text not null check (key ~ '^[a-z][a-z0-9_]*$'),
  display_type text not null check (display_type in ('button','swatch','select')),
  sort_order integer not null default 0 check (sort_order >= 0),
  unique(product_id,key), unique(id,product_id)
);
create index product_options_product_idx on public.product_options(product_id,sort_order);
create table public.product_option_values (
  id uuid primary key default gen_random_uuid(), product_id uuid not null, option_id uuid not null,
  label text not null, value_key text not null check (value_key ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  swatch_hex text check (swatch_hex ~ '^#[0-9A-Fa-f]{6}$'), sort_order integer not null default 0 check (sort_order >= 0),
  foreign key(option_id,product_id) references public.product_options(id,product_id) on delete cascade,
  unique(option_id,value_key), unique(id,option_id,product_id)
);
create index option_values_option_idx on public.product_option_values(option_id,sort_order);
create table public.product_variants (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique check (length(trim(sku)) > 0), title text, option_signature text not null,
  price_minor bigint not null check (price_minor >= 0 and price_minor <= 9007199254740991),
  compare_at_price_minor bigint check (compare_at_price_minor > price_minor and compare_at_price_minor <= 9007199254740991),
  is_active boolean not null default true, is_default boolean not null default false,
  inventory_mode text not null default 'tracked' check (inventory_mode in ('tracked','supplier')),
  stock_quantity integer check (stock_quantity >= 0),
  availability_status text not null default 'unknown' check (availability_status in ('available','out_of_stock','unknown','backorder')),
  availability_checked_at timestamptz, sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(product_id,option_signature), unique(id,product_id),
  check (inventory_mode <> 'tracked' or stock_quantity is not null),
  check (availability_status <> 'available' or stock_quantity is null or stock_quantity > 0)
);
create unique index product_default_variant_idx on public.product_variants(product_id) where is_default;
create index variants_product_idx on public.product_variants(product_id,is_active,availability_status);
create table public.variant_option_values (
  variant_id uuid not null, product_id uuid not null, option_id uuid not null, value_id uuid not null,
  primary key(variant_id,option_id),
  foreign key(variant_id,product_id) references public.product_variants(id,product_id) on delete cascade,
  foreign key(value_id,option_id,product_id) references public.product_option_values(id,option_id,product_id) on delete restrict
);
create index variant_options_value_idx on public.variant_option_values(value_id);
create table public.product_media (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid, media_type text not null check (media_type in ('image','video')),
  storage_bucket text, storage_path text, external_url text, alt_text text,
  width integer check (width > 0), height integer check (height > 0),
  sort_order integer not null default 0 check (sort_order >= 0), is_primary boolean not null default false,
  is_published boolean not null default false,
  focal_x numeric check (focal_x between 0 and 1), focal_y numeric check (focal_y between 0 and 1),
  foreign key(variant_id,product_id) references public.product_variants(id,product_id) on delete cascade,
  check (((storage_bucket is not null and storage_path is not null and external_url is null)
    or (storage_bucket is null and storage_path is null and external_url ~ '^https://')) is true),
  check (storage_path is null or storage_path !~ '(^/|\.\.)')
);
create unique index media_primary_generic_idx on public.product_media(product_id) where is_primary and variant_id is null;
create unique index media_primary_variant_idx on public.product_media(variant_id) where is_primary and variant_id is not null;
create index media_product_idx on public.product_media(product_id,is_published,sort_order);
create table public.product_highlights (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  label text not null, description text, icon_key text check (icon_key in ('cold','hot','leaf','shield','check')),
  sort_order integer not null default 0 check (sort_order >= 0), is_enabled boolean not null default true
);
create index highlights_product_idx on public.product_highlights(product_id,sort_order);
create table public.product_relations (
  product_id uuid not null references public.products(id) on delete cascade,
  related_product_id uuid not null references public.products(id) on delete cascade,
  relation_type text not null check (relation_type in ('alternative','complementary')),
  priority integer not null default 0 check (priority >= 0), is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key(product_id,related_product_id,relation_type), check (product_id <> related_product_id)
);
create index relations_source_idx on public.product_relations(product_id,relation_type,is_active,priority);
create index relations_target_idx on public.product_relations(related_product_id);
create table public.product_sections (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  section_type text not null check (section_type in ('image_with_text','feature_grid','video','specs','comparison','rich_text','lifestyle_gallery')),
  content jsonb not null, sort_order integer not null default 0 check (sort_order >= 0), is_enabled boolean not null default true
);
create index sections_product_idx on public.product_sections(product_id,sort_order);
create table public.product_faqs (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  question text not null, answer text not null, sort_order integer not null default 0 check (sort_order >= 0),
  is_enabled boolean not null default true
);
create index faqs_product_idx on public.product_faqs(product_id,sort_order);
create table public.reviews (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5), display_name text not null,
  title text, body text, moderation_status text not null default 'pending'
    check (moderation_status in ('pending','approved','rejected')),
  verified_purchase boolean not null default false, published_at timestamptz, created_at timestamptz not null default now()
);
create index reviews_public_idx on public.reviews(product_id,moderation_status,published_at);
create table public.store_settings (
  key text primary key check (key in ('storefront_name','supported_currency','returns_summary','whatsapp_number','payment_summary')),
  value jsonb not null, updated_at timestamptz not null default now()
);

create table private.suppliers (
  id uuid primary key default gen_random_uuid(), name text not null, external_reference text, contact_details jsonb,
  fulfillment_origin text, status text not null default 'inactive' check (status in ('active','inactive')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table private.supplier_variants (
  id uuid primary key default gen_random_uuid(), variant_id uuid not null references public.product_variants(id) on delete restrict,
  supplier_id uuid not null references private.suppliers(id) on delete restrict,
  supplier_sku text not null, cost_minor bigint check (cost_minor >= 0),
  cost_currency text check (cost_currency ~ '^[A-Z]{3}$'),
  supplier_stock_status text not null default 'unknown' check (supplier_stock_status in ('available','out_of_stock','unknown')),
  supplier_stock_quantity integer check (supplier_stock_quantity >= 0), stock_checked_at timestamptz,
  estimated_delivery_min_days integer check (estimated_delivery_min_days >= 0),
  estimated_delivery_max_days integer check (estimated_delivery_max_days >= estimated_delivery_min_days),
  is_preferred boolean not null default false, source_url text,
  unique(supplier_id,supplier_sku)
);
create unique index supplier_preferred_variant_idx on private.supplier_variants(variant_id) where is_preferred;
create index supplier_variants_supplier_idx on private.supplier_variants(supplier_id);

do $$ declare t text; begin
  foreach t in array array['shipping_profiles','products','product_variants','product_relations']
  loop execute format('create trigger touch_%I before update on public.%I for each row execute function public.touch_updated_at()',t,t); end loop;
  create trigger touch_suppliers before update on private.suppliers for each row execute function public.touch_updated_at();
end $$;

-- Public catalog reads are guarded by parent visibility in every dependent table.
do $$ declare t text; begin
  foreach t in array array['products','categories','product_categories','product_options','product_option_values','product_variants','variant_option_values','product_media','product_highlights','product_relations','product_sections','product_faqs','reviews','shipping_profiles','store_settings']
  loop execute format('alter table public.%I enable row level security',t);
       execute format('revoke all on public.%I from public, anon, authenticated',t); end loop;
end $$;
alter table private.suppliers enable row level security;
alter table private.supplier_variants enable row level security;
revoke all on all tables in schema private from public, anon, authenticated;
grant select on public.products, public.categories, public.product_categories, public.product_options,
  public.product_option_values, public.product_variants, public.variant_option_values, public.product_media,
  public.product_highlights, public.product_relations, public.product_sections, public.product_faqs,
  public.reviews, public.shipping_profiles, public.store_settings to anon, authenticated;
create policy published_products on public.products for select to anon, authenticated
  using (status = 'active' and published_at <= now());
create policy active_categories on public.categories for select to anon, authenticated using (is_active);
create policy public_shipping on public.shipping_profiles for select to anon, authenticated using (is_active);
create policy public_settings on public.store_settings for select to anon, authenticated using (true);
create policy public_product_categories on public.product_categories for select to anon, authenticated
  using (exists(select 1 from public.products p where p.id = product_id)
    and exists(select 1 from public.categories c where c.id = category_id));
create policy public_options on public.product_options for select to anon, authenticated
  using (exists(select 1 from public.products p where p.id = product_id));
create policy public_option_values on public.product_option_values for select to anon, authenticated
  using (exists(select 1 from public.products p where p.id = product_id));
create policy public_variants on public.product_variants for select to anon, authenticated
  using (is_active and exists(select 1 from public.products p where p.id = product_id));
create policy public_variant_values on public.variant_option_values for select to anon, authenticated
  using (exists(select 1 from public.product_variants v where v.id = variant_id));
create policy public_media on public.product_media for select to anon, authenticated
  using (is_published and exists(select 1 from public.products p where p.id = product_id));
create policy public_highlights on public.product_highlights for select to anon, authenticated
  using (is_enabled and exists(select 1 from public.products p where p.id = product_id));
create policy public_relations on public.product_relations for select to anon, authenticated
  using (is_active and exists(select 1 from public.products p where p.id = product_id)
    and exists(select 1 from public.products p where p.id = related_product_id));
create policy public_sections on public.product_sections for select to anon, authenticated
  using (is_enabled and exists(select 1 from public.products p where p.id = product_id));
create policy public_faqs on public.product_faqs for select to anon, authenticated
  using (is_enabled and exists(select 1 from public.products p where p.id = product_id));
create policy public_reviews on public.reviews for select to anon, authenticated
  using (moderation_status = 'approved' and published_at <= now()
    and exists(select 1 from public.products p where p.id = product_id));
