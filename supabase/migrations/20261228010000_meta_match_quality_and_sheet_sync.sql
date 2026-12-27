-- Store customer province/region at order placement and forward non-PII attribution match IDs to Google Sheets.
alter table public.orders
  add column if not exists province text;

alter table public.orders
  drop constraint if exists orders_province_length;

alter table public.orders
  add constraint orders_province_length
  check (province is null or pg_catalog.length(province) <= 100);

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
    customer_phone, address_line1, address_line2, city, province, postal_code, country,
    currency, subtotal_minor, discount_minor, total_minor, items_summary)
  values (p_idempotency_key, p_channel, name_text, email_text, phone_text,
    address_text, address2_text, city_text, province_text, postal_text, country_text,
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

revoke all on function public.place_order(text, jsonb, jsonb, uuid, bigint) from public, anon, authenticated;
grant execute on function public.place_order(text, jsonb, jsonb, uuid, bigint) to service_role;

create or replace function private.notify_order_sheet()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  endpoint text;
  webhook_secret text;
  previous jsonb := null;
  match_data jsonb := null;
begin
  select decrypted_secret into endpoint
  from vault.decrypted_secrets where name = 'sheet_webhook_url';
  select decrypted_secret into webhook_secret
  from vault.decrypted_secrets where name = 'sheet_webhook_secret';
  if endpoint is null or webhook_secret is null then
    raise exception 'Sheet webhook configuration is missing';
  end if;
  if tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      previous := pg_catalog.jsonb_build_object('status', old.status);
    else
      return new;
    end if;
  end if;
  if new.meta_context is not null then
    match_data := pg_catalog.jsonb_build_object(
      'external_id', new.meta_context->>'externalId',
      'fbc', new.meta_context->>'fbc',
      'fbclid', new.meta_context->>'fbclid',
      'fbp', new.meta_context->>'fbp'
    );
  end if;
  perform net.http_post(
    url := endpoint || '?token=' || webhook_secret,
    headers := pg_catalog.jsonb_build_object('Content-Type', 'application/json'),
    body := pg_catalog.jsonb_build_object(
      'type', tg_op,
      'schema', tg_table_schema,
      'table', tg_table_name,
      'record', pg_catalog.to_jsonb(new) - 'meta_context'
        - 'meta_purchase_claimed_at' - 'meta_purchase_sent_at',
      'match_data', match_data,
      'old_record', previous
    )
  );
  return new;
end $$;

revoke all on function private.notify_order_sheet() from public, anon, authenticated;
