-- Serialize retries and report an already-used feedback offer.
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
  if exists(select 1 from public.customer_coupons where customer_id=v_user and kind='feedback15' and redeemed_at is not null) then raise exception 'Feedback offer already used'; end if;
  select code into v_code from public.customer_coupons where customer_id=v_user and kind='feedback15';
  if v_code is null then
    v_code := 'SAVE15-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
    insert into public.customer_coupons(code,customer_id,kind,feedback_id) values(v_code,v_user,'feedback15',v_feedback.id)
      on conflict do nothing;
    select code into v_code from public.customer_coupons where customer_id=v_user and kind='feedback15';
  end if;
  return jsonb_build_object('couponCode',v_code);
end $$;

create or replace function public.place_order_with_offers(
  p_channel text,p_lines jsonb,p_customer jsonb,p_idempotency_key uuid,
  p_expected_total_minor bigint,p_meta_context jsonb,p_customer_id uuid,p_codes text[]
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_existing public.orders%rowtype; v_result jsonb; v_tier_total bigint:=0; v_shipping bigint:=0; v_line jsonb; v_variant record; v_quantity integer; v_pct integer;
  v_coupon public.customer_coupons%rowtype; v_total bigint; v_code text; v_seen text[]:=array[]::text[];
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_idempotency_key::text,0));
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
