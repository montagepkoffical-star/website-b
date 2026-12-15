-- Campaign records are empty until matching product photography is approved.
create table if not exists public.homepage_editorial_campaigns (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  heading text not null check (length(trim(heading)) between 8 and 160),
  body text not null check (length(trim(body)) between 8 and 1000),
  desktop_media_path text not null check (desktop_media_path ~ '^/homepage-media/[a-z0-9.-]+$'),
  mobile_media_path text not null check (mobile_media_path ~ '^/homepage-media/[a-z0-9.-]+$'),
  media_alt text not null check (length(trim(media_alt)) between 8 and 240),
  is_approved boolean not null default false,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.homepage_editorial_products (
  campaign_id uuid not null references public.homepage_editorial_campaigns(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  display_order integer not null check (display_order >= 0),
  desktop_x numeric check (desktop_x between 0 and 1),
  desktop_y numeric check (desktop_y between 0 and 1),
  mobile_x numeric check (mobile_x between 0 and 1),
  mobile_y numeric check (mobile_y between 0 and 1),
  primary key(campaign_id,product_id),
  unique(campaign_id,display_order),
  check ((desktop_x is null and desktop_y is null and mobile_x is null and mobile_y is null)
    or (desktop_x is not null and desktop_y is not null and mobile_x is not null and mobile_y is not null))
);
create index if not exists homepage_editorial_public_idx on public.homepage_editorial_campaigns(is_published,is_approved,sort_order,id);
create index if not exists homepage_editorial_products_product_idx on public.homepage_editorial_products(product_id);
alter table public.homepage_editorial_campaigns enable row level security;
alter table public.homepage_editorial_products enable row level security;
revoke all on public.homepage_editorial_campaigns,public.homepage_editorial_products from public,anon,authenticated;
grant select on public.homepage_editorial_campaigns,public.homepage_editorial_products to anon,authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'homepage_editorial_campaigns' and policyname = 'public_homepage_editorial_campaigns') then
    create policy public_homepage_editorial_campaigns on public.homepage_editorial_campaigns for select to anon,authenticated
      using (is_approved and is_published and exists(select 1 from public.categories c where c.id=category_id));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'homepage_editorial_products' and policyname = 'public_homepage_editorial_products') then
    create policy public_homepage_editorial_products on public.homepage_editorial_products for select to anon,authenticated
      using (exists(select 1 from public.homepage_editorial_campaigns c where c.id=campaign_id)
        and exists(select 1 from public.products p where p.id=product_id));
  end if;
end $$;
