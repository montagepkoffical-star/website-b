-- Permanent UTM & Meta Ad attribution storage on public.orders,
-- atomic capture inside place_order / place_order_with_tracking,
-- and Google Sheets webhook forwarding.

alter table public.orders
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists utm_content text,
  add column if not exists utm_term text,
  add column if not exists utm_placement text,
  add column if not exists ad_campaign_id text,
  add column if not exists adset_id text,
  add column if not exists ad_id text,
  add column if not exists landing_path text,
  add column if not exists referrer_host text,
  add column if not exists utm_data jsonb;

alter table public.orders
  drop constraint if exists orders_utm_source_len,
  drop constraint if exists orders_utm_medium_len,
  drop constraint if exists orders_utm_campaign_len,
  drop constraint if exists orders_utm_content_len,
  drop constraint if exists orders_utm_term_len,
  drop constraint if exists orders_utm_placement_len,
  drop constraint if exists orders_ad_campaign_id_len,
  drop constraint if exists orders_adset_id_len,
  drop constraint if exists orders_ad_id_len,
  drop constraint if exists orders_landing_path_len,
  drop constraint if exists orders_referrer_host_len,
  drop constraint if exists orders_utm_data_object;

alter table public.orders
  add constraint orders_utm_source_len check (utm_source is null or pg_catalog.length(utm_source) <= 200),
  add constraint orders_utm_medium_len check (utm_medium is null or pg_catalog.length(utm_medium) <= 200),
  add constraint orders_utm_campaign_len check (utm_campaign is null or pg_catalog.length(utm_campaign) <= 200),
  add constraint orders_utm_content_len check (utm_content is null or pg_catalog.length(utm_content) <= 200),
  add constraint orders_utm_term_len check (utm_term is null or pg_catalog.length(utm_term) <= 200),
  add constraint orders_utm_placement_len check (utm_placement is null or pg_catalog.length(utm_placement) <= 200),
  add constraint orders_ad_campaign_id_len check (ad_campaign_id is null or pg_catalog.length(ad_campaign_id) <= 120),
  add constraint orders_adset_id_len check (adset_id is null or pg_catalog.length(adset_id) <= 120),
  add constraint orders_ad_id_len check (ad_id is null or pg_catalog.length(ad_id) <= 120),
  add constraint orders_landing_path_len check (landing_path is null or pg_catalog.length(landing_path) <= 500),
  add constraint orders_referrer_host_len check (referrer_host is null or pg_catalog.length(referrer_host) <= 200),
  add constraint orders_utm_data_object check (utm_data is null or pg_catalog.jsonb_typeof(utm_data) = 'object');

create index if not exists orders_utm_source_created_idx
  on public.orders(utm_source, created_at desc)
  where utm_source is not null;

create index if not exists orders_utm_campaign_created_idx
  on public.orders(utm_campaign, created_at desc)
  where utm_campaign is not null;

create index if not exists orders_utm_content_created_idx
  on public.orders(utm_content, created_at desc)
  where utm_content is not null;

-- Backfill any rolling-deploy orders that stored utm inside meta_context before this migration.
update public.orders
set
  utm_data = meta_context->'utm',
  utm_source = pg_catalog.left(nullif(pg_catalog.btrim(coalesce(meta_context->'utm'->'lastTouch'->>'utmSource', meta_context->'utm'->>'utmSource')), ''), 200),
  utm_medium = pg_catalog.left(nullif(pg_catalog.btrim(coalesce(meta_context->'utm'->'lastTouch'->>'utmMedium', meta_context->'utm'->>'utmMedium')), ''), 200),
  utm_campaign = pg_catalog.left(nullif(pg_catalog.btrim(coalesce(meta_context->'utm'->'lastTouch'->>'utmCampaign', meta_context->'utm'->>'utmCampaign')), ''), 200),
  utm_content = pg_catalog.left(nullif(pg_catalog.btrim(coalesce(meta_context->'utm'->'lastTouch'->>'utmContent', meta_context->'utm'->>'utmContent')), ''), 200),
  utm_term = pg_catalog.left(nullif(pg_catalog.btrim(coalesce(meta_context->'utm'->'lastTouch'->>'utmTerm', meta_context->'utm'->>'utmTerm')), ''), 200),
  utm_placement = pg_catalog.left(nullif(pg_catalog.btrim(coalesce(meta_context->'utm'->'lastTouch'->>'utmPlacement', meta_context->'utm'->>'utmPlacement')), ''), 200),
  ad_campaign_id = pg_catalog.left(nullif(pg_catalog.btrim(coalesce(meta_context->'utm'->'lastTouch'->>'adCampaignId', meta_context->'utm'->>'adCampaignId')), ''), 120),
  adset_id = pg_catalog.left(nullif(pg_catalog.btrim(coalesce(meta_context->'utm'->'lastTouch'->>'adsetId', meta_context->'utm'->>'adsetId')), ''), 120),
  ad_id = pg_catalog.left(nullif(pg_catalog.btrim(coalesce(meta_context->'utm'->'lastTouch'->>'adId', meta_context->'utm'->>'adId')), ''), 120),
  landing_path = pg_catalog.left(nullif(pg_catalog.btrim(coalesce(meta_context->'utm'->'lastTouch'->>'landingPath', meta_context->'utm'->>'landingPath')), ''), 500),
  referrer_host = pg_catalog.left(nullif(pg_catalog.btrim(coalesce(meta_context->'utm'->'lastTouch'->>'referrerHost', meta_context->'utm'->>'referrerHost')), ''), 200)
where utm_data is null
  and meta_context is not null
  and pg_catalog.jsonb_typeof(meta_context->'utm') = 'object';

drop function if exists public.place_order_with_tracking(text, jsonb, jsonb, uuid, bigint, jsonb);
drop function if exists public.place_order(text, jsonb, jsonb, uuid, bigint);

create or replace function public.place_order(
  p_channel text,
  p_lines jsonb,
  p_customer jsonb,
  p_idempotency_key uuid,
  p_expected_total_minor bigint,
  p_meta_context jsonb default null,
  p_utm_context jsonb default null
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
  effective_utm jsonb := null;
  touch jsonb := null;
  utm_source_text text := null;
  utm_medium_text text := null;
  utm_campaign_text text := null;
  utm_content_text text := null;
  utm_term_text text := null;
  utm_placement_text text := null;
  ad_campaign_id_text text := null;
  adset_id_text text := null;
  ad_id_text text := null;
  landing_path_text text := null;
  referrer_host_text text := null;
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

  if p_utm_context is not null and pg_catalog.jsonb_typeof(p_utm_context) = 'object'
    and pg_catalog.length(p_utm_context::text) <= 8192 then
    effective_utm := p_utm_context;
  elsif p_meta_context is not null and pg_catalog.jsonb_typeof(p_meta_context->'utm') = 'object' then
    effective_utm := p_meta_context->'utm';
  end if;

  if effective_utm is not null then
    touch := coalesce(effective_utm->'lastTouch', effective_utm->'firstTouch', effective_utm);
    if pg_catalog.jsonb_typeof(touch) = 'object' then
      utm_source_text := pg_catalog.left(nullif(pg_catalog.btrim(coalesce(touch->>'utmSource', touch->>'utm_source')), ''), 200);
      utm_medium_text := pg_catalog.left(nullif(pg_catalog.btrim(coalesce(touch->>'utmMedium', touch->>'utm_medium')), ''), 200);
      utm_campaign_text := pg_catalog.left(nullif(pg_catalog.btrim(coalesce(touch->>'utmCampaign', touch->>'utm_campaign')), ''), 200);
      utm_content_text := pg_catalog.left(nullif(pg_catalog.btrim(coalesce(touch->>'utmContent', touch->>'utm_content')), ''), 200);
      utm_term_text := pg_catalog.left(nullif(pg_catalog.btrim(coalesce(touch->>'utmTerm', touch->>'utm_term')), ''), 200);
      utm_placement_text := pg_catalog.left(nullif(pg_catalog.btrim(coalesce(touch->>'utmPlacement', touch->>'utm_placement', touch->>'placement')), ''), 200);
      ad_campaign_id_text := pg_catalog.left(nullif(pg_catalog.btrim(coalesce(touch->>'adCampaignId', touch->>'campaign_id', touch->>'utm_id')), ''), 120);
      adset_id_text := pg_catalog.left(nullif(pg_catalog.btrim(coalesce(touch->>'adsetId', touch->>'adset_id')), ''), 120);
      ad_id_text := pg_catalog.left(nullif(pg_catalog.btrim(coalesce(touch->>'adId', touch->>'ad_id')), ''), 120);
      landing_path_text := pg_catalog.left(nullif(pg_catalog.btrim(coalesce(touch->>'landingPath', touch->>'landing_path')), ''), 500);
      referrer_host_text := pg_catalog.left(nullif(pg_catalog.btrim(coalesce(touch->>'referrerHost', touch->>'referrer_host')), ''), 200);
    end if;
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

  insert into public.orders (
    idempotency_key, channel, customer_name, customer_email,
    customer_phone, address_line1, address_line2, city, province, postal_code, country,
    currency, subtotal_minor, discount_minor, shipping_minor, total_minor, items_summary,
    meta_context, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
    utm_placement, ad_campaign_id, adset_id, ad_id, landing_path, referrer_host, utm_data
  )
  values (
    p_idempotency_key, p_channel, name_text, email_text, phone_text,
    address_text, address2_text, city_text, province_text, postal_text, country_text,
    currency, subtotal_minor, subtotal_minor - line_total_sum, shipping_minor, total_minor, summary,
    p_meta_context, utm_source_text, utm_medium_text, utm_campaign_text, utm_content_text, utm_term_text,
    utm_placement_text, ad_campaign_id_text, adset_id_text, ad_id_text, landing_path_text, referrer_host_text, effective_utm
  )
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

revoke all on function public.place_order(text, jsonb, jsonb, uuid, bigint, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.place_order(text, jsonb, jsonb, uuid, bigint, jsonb, jsonb) to service_role;

create or replace function public.place_order_with_tracking(
  p_channel text,
  p_lines jsonb,
  p_customer jsonb,
  p_idempotency_key uuid,
  p_expected_total_minor bigint,
  p_meta_context jsonb,
  p_utm_context jsonb default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_meta_context is null or pg_catalog.jsonb_typeof(p_meta_context) <> 'object'
    or pg_catalog.length(p_meta_context::text) > 4096 then
    raise exception 'Invalid attribution context';
  end if;
  if p_utm_context is not null and (
    pg_catalog.jsonb_typeof(p_utm_context) <> 'object'
    or pg_catalog.length(p_utm_context::text) > 8192
  ) then
    raise exception 'Invalid UTM attribution context';
  end if;
  return public.place_order(
    p_channel,
    p_lines,
    p_customer,
    p_idempotency_key,
    p_expected_total_minor,
    p_meta_context,
    p_utm_context
  );
end $$;

revoke all on function public.place_order_with_tracking(text, jsonb, jsonb, uuid, bigint, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.place_order_with_tracking(text, jsonb, jsonb, uuid, bigint, jsonb, jsonb) to service_role;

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
      'record', pg_catalog.to_jsonb(new) - 'meta_context' - 'utm_data'
        - 'meta_purchase_claimed_at' - 'meta_purchase_sent_at',
      'match_data', match_data,
      'old_record', previous
    )
  );
  return new;
end $$;

revoke all on function private.notify_order_sheet() from public, anon, authenticated;
