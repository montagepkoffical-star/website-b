-- Anonymous checkout is validated and committed in one database transaction.
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity (start with 1001) unique,
  idempotency_key uuid not null unique,
  channel text not null check (channel in ('online', 'whatsapp')),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled', 'fulfilled')),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  address_line1 text not null,
  address_line2 text,
  city text not null,
  postal_code text not null,
  country text not null,
  currency text not null,
  subtotal_minor bigint not null check (subtotal_minor >= 0),
  discount_minor bigint not null check (discount_minor >= 0),
  total_minor bigint not null check (total_minor >= 0),
  items_summary text not null,
  created_at timestamptz not null default now()
);
create index orders_created_at_idx on public.orders(created_at desc);
alter table public.orders enable row level security;
revoke all on public.orders from public, anon, authenticated;

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  product_name text not null,
  variant_title text,
  quantity integer not null check (quantity between 1 and 999),
  base_unit_minor bigint not null check (base_unit_minor >= 0),
  charged_unit_minor bigint not null check (charged_unit_minor >= 0),
  line_total_minor bigint not null check (line_total_minor >= 0),
  unique(order_id, variant_id)
);
create index order_items_order_idx on public.order_items(order_id);
alter table public.order_items enable row level security;
revoke all on public.order_items from public, anon, authenticated;

create function public.place_order(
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
  unit_minor bigint;
  line_minor bigint;
  subtotal_minor bigint := 0;
  total_minor bigint := 0;
  currency text;
  summary text := '';
  name_text text := pg_catalog.btrim(p_customer->>'fullName');
  email_text text := pg_catalog.btrim(p_customer->>'email');
  phone_text text := pg_catalog.btrim(p_customer->>'phone');
  address_text text := pg_catalog.btrim(p_customer->>'street');
  address2_text text := nullif(pg_catalog.btrim(p_customer->>'address2'), '');
  city_text text := pg_catalog.btrim(p_customer->>'city');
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

  -- Lock each purchasable variant and calculate the same per-unit tiers as checkout.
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
      p.name, p.currency, v.title into item
    from public.product_variants v join public.products p on p.id = v.product_id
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
    unit_minor := pg_catalog.round(item.price_minor::numeric *
      (case when quantity >= 3 then 85 when quantity = 2 then 90 else 100 end) / 100)::bigint;
    line_minor := unit_minor * quantity;
    subtotal_minor := subtotal_minor + item.price_minor * quantity;
    total_minor := total_minor + line_minor;
    summary := summary || case when summary = '' then '' else '; ' end ||
      item.name || coalesce(' (' || item.title || ')', '') || ' x' || quantity;
  end loop;
  if p_expected_total_minor is distinct from total_minor then
    raise exception 'Order total changed';
  end if;

  insert into public.orders (idempotency_key, channel, customer_name, customer_email,
    customer_phone, address_line1, address_line2, city, postal_code, country,
    currency, subtotal_minor, discount_minor, total_minor, items_summary)
  values (p_idempotency_key, p_channel, name_text, email_text, phone_text,
    address_text, address2_text, city_text, postal_text, country_text,
    currency, subtotal_minor, subtotal_minor - total_minor, total_minor, summary)
  returning * into order_row;

  for line in select value from pg_catalog.jsonb_array_elements(p_lines) loop
    variant_id := (line->>'variantId')::uuid;
    quantity := (line->>'quantity')::integer;
    select v.product_id, v.price_minor, p.name, v.title into item
    from public.product_variants v join public.products p on p.id = v.product_id
    where v.id = variant_id;
    unit_minor := pg_catalog.round(item.price_minor::numeric *
      (case when quantity >= 3 then 85 when quantity = 2 then 90 else 100 end) / 100)::bigint;
    insert into public.order_items (order_id, product_id, variant_id, product_name,
      variant_title, quantity, base_unit_minor, charged_unit_minor, line_total_minor)
    values (order_row.id, item.product_id, variant_id, item.name, item.title,
      quantity, item.price_minor, unit_minor, unit_minor * quantity);
    update public.product_variants set stock_quantity = stock_quantity - quantity
    where id = variant_id;
  end loop;
  return pg_catalog.jsonb_build_object('orderId', order_row.id,
    'orderNumber', order_row.order_number, 'totalMinor', total_minor,
    'currency', currency);
end $$;
revoke all on function public.place_order(text,jsonb,jsonb,uuid,bigint) from public, anon, authenticated;
grant execute on function public.place_order(text,jsonb,jsonb,uuid,bigint) to anon, authenticated;

insert into public.store_settings (key, value)
values ('whatsapp_number', pg_catalog.to_jsonb('923249596992'::text))
on conflict (key) do update set value = excluded.value, updated_at = now();
