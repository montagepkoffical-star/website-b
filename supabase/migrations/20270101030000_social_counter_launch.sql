-- Historical orders predate the public social counter. Count new confirmed sales only.
create table if not exists public.social_counter_settings (
  singleton boolean primary key default true check(singleton),
  launch_at timestamptz not null default now()
);
insert into public.social_counter_settings(singleton) values(true) on conflict(singleton) do nothing;
alter table public.social_counter_settings enable row level security;
revoke all on public.social_counter_settings from public,anon,authenticated;

create or replace function public.product_social_stats(p_product_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'todayOrders',count(distinct o.id) filter(where (o.confirmed_at at time zone 'Asia/Karachi')::date = (now() at time zone 'Asia/Karachi')::date),
    'lifetimeOrders',count(distinct o.id),
    'reviewCount',(select count(*) from public.reviews r where r.product_id=p_product_id and r.moderation_status='approved'),
    'rewardedReviews',(select count(*) from public.reviews r where r.product_id=p_product_id and r.incentive_disclosed)
  ) from public.order_items i join public.orders o on o.id=i.order_id
    where i.product_id=p_product_id and o.status in ('confirmed','fulfilled')
      and o.created_at >= (select launch_at from public.social_counter_settings where singleton=true);
$$;
revoke all on function public.product_social_stats(uuid) from public,anon,authenticated;
grant execute on function public.product_social_stats(uuid) to anon,authenticated,service_role;
