-- Additive admin dashboard authentication, settings, and RLS policies.
-- Safe to run on top of existing MontagePK catalog + order migrations.

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null check (length(trim(display_name)) > 0),
  role text not null default 'staff' check (role in ('owner', 'staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on public.admin_users from public, anon, authenticated;
grant select on public.admin_users to authenticated;
grant select, insert, update, delete on public.admin_users to service_role;

drop policy if exists "admin_users_self_select" on public.admin_users;
create policy "admin_users_self_select" on public.admin_users
  for select to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.admin_settings (
  key text primary key check (key in ('low_stock_threshold', 'reporting_timezone')),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.admin_settings enable row level security;
revoke all on public.admin_settings from public, anon, authenticated;
grant select, insert, update on public.admin_settings to authenticated;
grant select, insert, update, delete on public.admin_settings to service_role;

drop policy if exists "admin_settings_admin_select" on public.admin_settings;
create policy "admin_settings_admin_select" on public.admin_settings
  for select to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  );

drop policy if exists "admin_settings_admin_insert" on public.admin_settings;
create policy "admin_settings_admin_insert" on public.admin_settings
  for insert to authenticated
  with check (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  );

drop policy if exists "admin_settings_admin_update" on public.admin_settings;
create policy "admin_settings_admin_update" on public.admin_settings
  for update to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  )
  with check (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  );

insert into public.admin_settings (key, value)
values
  ('low_stock_threshold', to_jsonb(5)),
  ('reporting_timezone', to_jsonb('Asia/Karachi'::text))
on conflict (key) do nothing;

-- Index for admin overview status backlog & date-windowed metrics.
create index if not exists orders_status_created_idx on public.orders(status, created_at desc);

-- Grant authenticated role table-level privileges protected by strict admin_users RLS.
grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;
grant select on public.order_tracking_events to authenticated;
grant select on public.products, public.product_variants, public.categories,
  public.product_categories, public.product_media, public.store_settings to authenticated;

drop policy if exists "admin_orders_select" on public.orders;
create policy "admin_orders_select" on public.orders
  for select to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  );

drop policy if exists "admin_orders_update" on public.orders;
create policy "admin_orders_update" on public.orders
  for update to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  )
  with check (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  );

drop policy if exists "admin_order_items_select" on public.order_items;
create policy "admin_order_items_select" on public.order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  );

drop policy if exists "admin_order_tracking_events_select" on public.order_tracking_events;
create policy "admin_order_tracking_events_select" on public.order_tracking_events
  for select to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  );

drop policy if exists "admin_products_all_select" on public.products;
create policy "admin_products_all_select" on public.products
  for select to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  );

drop policy if exists "admin_variants_all_select" on public.product_variants;
create policy "admin_variants_all_select" on public.product_variants
  for select to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  );

drop policy if exists "admin_categories_all_select" on public.categories;
create policy "admin_categories_all_select" on public.categories
  for select to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  );

drop policy if exists "admin_media_all_select" on public.product_media;
create policy "admin_media_all_select" on public.product_media
  for select to authenticated
  using (
    exists (
      select 1 from public.admin_users a
      where a.user_id = (select auth.uid()) and a.is_active
    )
  );

drop trigger if exists admin_touch_admin_users on public.admin_users;
create trigger admin_touch_admin_users before update on public.admin_users
  for each row execute function public.touch_updated_at();

drop trigger if exists admin_touch_admin_settings on public.admin_settings;
create trigger admin_touch_admin_settings before update on public.admin_settings
  for each row execute function public.touch_updated_at();
