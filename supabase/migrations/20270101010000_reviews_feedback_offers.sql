-- Customer reviews and account-bound, single-use offers.
alter table public.orders add column if not exists customer_id uuid references auth.users(id) on delete set null;
create index if not exists orders_customer_id_idx on public.orders(customer_id);

alter table public.reviews
  add column if not exists customer_id uuid references auth.users(id) on delete set null,
  add column if not exists order_id uuid references public.orders(id) on delete restrict,
  add column if not exists incentive_disclosed boolean not null default false;
create unique index if not exists reviews_one_per_order_product on public.reviews(order_id, product_id) where order_id is not null;

create table if not exists public.review_images (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  storage_path text not null unique,
  created_at timestamptz not null default now()
);
alter table public.review_images enable row level security;
revoke all on public.review_images from public, anon, authenticated;
grant select on public.review_images to anon, authenticated;
create policy public_review_images on public.review_images for select to anon, authenticated
  using (exists(select 1 from public.reviews r where r.id=review_id));

create table if not exists public.price_feedback (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  reasons text[] not null check (cardinality(reasons) between 1 and 8),
  acceptable_price text not null check (acceptable_price in ('slightly_less','much_less','unsure')),
  purchase_timing text not null check (purchase_timing in ('today','this_week','later','unsure')),
  created_at timestamptz not null default now(),
  unique(customer_id, product_id)
);
alter table public.price_feedback enable row level security;
revoke all on public.price_feedback from public, anon, authenticated;
grant select on public.price_feedback to authenticated;
create policy own_price_feedback on public.price_feedback for select to authenticated using (customer_id = (select auth.uid()));

create table if not exists public.customer_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  customer_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('review20','feedback15')),
  review_id uuid unique references public.reviews(id) on delete restrict,
  feedback_id uuid unique references public.price_feedback(id) on delete restrict,
  redeemed_order_id uuid references public.orders(id) on delete restrict,
  issued_at timestamptz not null default now(),
  redeemed_at timestamptz,
  check ((kind='review20' and review_id is not null and feedback_id is null) or
         (kind='feedback15' and feedback_id is not null and review_id is null))
);
create unique index if not exists one_feedback_coupon_per_customer on public.customer_coupons(customer_id) where kind='feedback15';
alter table public.customer_coupons enable row level security;
revoke all on public.customer_coupons from public, anon, authenticated;
grant select on public.customer_coupons to authenticated;
create policy own_customer_coupons on public.customer_coupons for select to authenticated using (customer_id = (select auth.uid()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('review-photos','review-photos',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;

create or replace function public.submit_verified_review(p_order_id uuid, p_product_id uuid, p_rating smallint, p_body text, p_image_path text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid := (select auth.uid()); v_review public.reviews%rowtype; v_code text; v_rewarded integer;
begin
  if v_user is null or p_rating not between 1 and 5 or length(btrim(p_body)) not between 10 and 2000 then raise exception 'Invalid review'; end if;
  if not exists (select 1 from public.orders o join public.order_items i on i.order_id=o.id
    where o.id=p_order_id and o.customer_id=v_user and o.status='fulfilled' and i.product_id=p_product_id) then
    raise exception 'A fulfilled purchase of this product is required';
  end if;
  perform 1 from public.products where id=p_product_id for update;
  if not found then raise exception 'Product unavailable'; end if;
  select count(*) into v_rewarded from public.reviews where product_id=p_product_id and incentive_disclosed;
  insert into public.reviews(product_id,rating,display_name,body,moderation_status,verified_purchase,customer_id,order_id,incentive_disclosed)
    select p_product_id,p_rating,split_part(o.customer_name,' ',1),btrim(p_body),'pending',true,v_user,p_order_id,v_rewarded<5
    from public.orders o where o.id=p_order_id returning * into v_review;
  if p_image_path is not null then
    if length(p_image_path)>300 or p_image_path not like v_user::text || '/%' then raise exception 'Invalid image path'; end if;
    insert into public.review_images(review_id,storage_path) values(v_review.id,p_image_path);
  end if;
  if v_review.incentive_disclosed then
    v_code := 'REVIEW20-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
    insert into public.customer_coupons(code,customer_id,kind,review_id) values(v_code,v_user,'review20',v_review.id);
  end if;
  return jsonb_build_object('reviewId',v_review.id,'couponCode',v_code);
end $$;
revoke all on function public.submit_verified_review(uuid,uuid,smallint,text,text) from public,anon,authenticated;
grant execute on function public.submit_verified_review(uuid,uuid,smallint,text,text) to authenticated;

create or replace function public.submit_price_feedback(p_product_id uuid,p_reasons text[],p_acceptable_price text,p_purchase_timing text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid := (select auth.uid()); v_feedback public.price_feedback%rowtype; v_code text;
begin
  if v_user is null or cardinality(p_reasons) not between 1 and 8
    or p_reasons <@ array['price','shipping','delivery','payment','quality','options','comparison','timing','other']::text[] is not true
    or p_acceptable_price not in ('slightly_less','much_less','unsure')
    or p_purchase_timing not in ('today','this_week','later','unsure') then raise exception 'Invalid feedback'; end if;
  insert into public.price_feedback(customer_id,product_id,reasons,acceptable_price,purchase_timing)
    values(v_user,p_product_id,p_reasons,p_acceptable_price,p_purchase_timing)
    on conflict(customer_id,product_id) do update set reasons=excluded.reasons,acceptable_price=excluded.acceptable_price,purchase_timing=excluded.purchase_timing
    returning * into v_feedback;
  select code into v_code from public.customer_coupons where customer_id=v_user and kind='feedback15';
  if v_code is null then
    v_code := 'SAVE15-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
    insert into public.customer_coupons(code,customer_id,kind,feedback_id) values(v_code,v_user,'feedback15',v_feedback.id)
      on conflict do nothing;
    select code into v_code from public.customer_coupons where customer_id=v_user and kind='feedback15';
  end if;
  return jsonb_build_object('couponCode',v_code);
end $$;
revoke all on function public.submit_price_feedback(uuid,text[],text,text) from public,anon,authenticated;
grant execute on function public.submit_price_feedback(uuid,text[],text,text) to authenticated;

create or replace function public.place_order_with_offers(
  p_channel text,p_lines jsonb,p_customer jsonb,p_idempotency_key uuid,
  p_expected_total_minor bigint,p_meta_context jsonb,p_customer_id uuid,p_codes text[]
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_existing public.orders%rowtype; v_result jsonb; v_tier_total bigint:=0; v_shipping bigint:=0; v_line jsonb; v_variant record; v_quantity integer; v_pct integer;
  v_coupon public.customer_coupons%rowtype; v_total bigint; v_code text; v_seen text[]:=array[]::text[];
begin
  select * into v_existing from public.orders where idempotency_key=p_idempotency_key;
  if found then return jsonb_build_object('orderId',v_existing.id,'orderNumber',v_existing.order_number,'totalMinor',v_existing.total_minor,'currency',v_existing.currency); end if;
  if cardinality(coalesce(p_codes,array[]::text[]))>2 or (cardinality(coalesce(p_codes,array[]::text[]))>0 and p_customer_id is null) then raise exception 'Invalid coupons'; end if;
  if p_customer_id is not null and lower(btrim(p_customer->>'email')) is distinct from
    lower((select email from auth.users where id=p_customer_id and email_confirmed_at is not null)) then raise exception 'Account email must match checkout email'; end if;
  for v_line in select value from jsonb_array_elements(p_lines) loop
    v_quantity:=(v_line->>'quantity')::integer;
    select v.price_minor,p.currency,sp.is_active as shipping_active,sp.is_free_delivery,sp.flat_fee_minor
      into v_variant from public.product_variants v join public.products p on p.id=v.product_id
      left join public.shipping_profiles sp on sp.id=coalesce(v.shipping_profile_id,p.shipping_profile_id)
      where v.id=(v_line->>'variantId')::uuid;
    if not found then raise exception 'Item unavailable'; end if;
    v_pct:=case when v_quantity>=3 then 15 when v_quantity=2 then 10 else 0 end;
    if v_variant.currency='PKR' and v_pct>0 then
      v_tier_total:=v_tier_total+round((v_variant.price_minor::numeric*v_quantity*(100-v_pct))/10000)::bigint*100;
    else
      v_tier_total:=v_tier_total+round(v_variant.price_minor::numeric*(100-v_pct)/100)::bigint*v_quantity;
    end if;
    if v_variant.shipping_active is true and v_variant.is_free_delivery is false and v_variant.flat_fee_minor>0 then
      v_shipping:=greatest(v_shipping,v_variant.flat_fee_minor);
    end if;
  end loop;
  v_result:=public.place_order_with_tracking(p_channel,p_lines,p_customer,p_idempotency_key,v_tier_total+v_shipping,p_meta_context);
  v_total:=(v_result->>'totalMinor')::bigint-v_shipping;
  for v_code in select unnest(coalesce(p_codes,array[]::text[])) order by 1 loop
    if upper(btrim(v_code))=any(v_seen) then raise exception 'Duplicate coupon'; end if;
    v_seen:=array_append(v_seen,upper(btrim(v_code)));
    select * into v_coupon from public.customer_coupons where code=upper(btrim(v_code)) for update;
    if not found or v_coupon.customer_id is distinct from p_customer_id or v_coupon.redeemed_at is not null then raise exception 'Coupon unavailable'; end if;
    if (select count(*) from public.customer_coupons where code=any(v_seen) and kind=v_coupon.kind)>1 then raise exception 'Only one coupon of each type'; end if;
    v_total:=v_total-round(v_total::numeric*(case when v_coupon.kind='review20' then 20 else 15 end)/100)::bigint;
    update public.customer_coupons set redeemed_at=now(),redeemed_order_id=(v_result->>'orderId')::uuid where id=v_coupon.id;
  end loop;
  if p_expected_total_minor is distinct from v_total+v_shipping then raise exception 'Order total changed'; end if;
  update public.orders set customer_id=p_customer_id,total_minor=v_total+v_shipping,discount_minor=subtotal_minor-v_total where id=(v_result->>'orderId')::uuid;
  return jsonb_set(v_result,'{totalMinor}',to_jsonb(v_total+v_shipping));
end $$;
revoke all on function public.place_order_with_offers(text,jsonb,jsonb,uuid,bigint,jsonb,uuid,text[]) from public,anon,authenticated;
grant execute on function public.place_order_with_offers(text,jsonb,jsonb,uuid,bigint,jsonb,uuid,text[]) to service_role;

create or replace function public.product_social_stats(p_product_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'todayOrders',count(distinct o.id) filter(where (o.confirmed_at at time zone 'Asia/Karachi')::date = (now() at time zone 'Asia/Karachi')::date),
    'lifetimeOrders',count(distinct o.id),
    'reviewCount',(select count(*) from public.reviews r where r.product_id=p_product_id and r.moderation_status='approved'),
    'rewardedReviews',(select count(*) from public.reviews r where r.product_id=p_product_id and r.incentive_disclosed)
  ) from public.order_items i join public.orders o on o.id=i.order_id
    where i.product_id=p_product_id and o.status in ('confirmed','fulfilled');
$$;
revoke all on function public.product_social_stats(uuid) from public,anon,authenticated;
grant execute on function public.product_social_stats(uuid) to anon,authenticated,service_role;
