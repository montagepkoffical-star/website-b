-- Redacted delivery evidence for the admin Meta Event Health screen.
alter table public.order_tracking_events
  add column if not exists match_keys_sent text[] not null default '{}',
  add column if not exists meta_http_status integer,
  add column if not exists meta_events_received integer,
  add column if not exists meta_trace_id text;

create index if not exists order_tracking_events_created_idx
  on public.order_tracking_events(created_at desc);

create or replace function public.meta_event_health_summary(p_days integer default 30)
returns jsonb language sql stable security definer set search_path = '' as $$
  with filtered as (
    select event_name, status, created_at
    from public.order_tracking_events
    where created_at >= now() - make_interval(days => least(greatest(p_days, 1), 90))
  ), daily as (
    select (created_at at time zone 'UTC')::date as day,
      count(*) as total,
      count(*) filter (where status = 'sent') as sent,
      count(*) filter (where status = 'failed') as failed,
      count(*) filter (where status in ('pending', 'processing')) as pending
    from filtered group by 1 order by 1
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'sent', (select count(*) from filtered where status = 'sent'),
    'failed', (select count(*) from filtered where status = 'failed'),
    'pending', (select count(*) from filtered where status in ('pending', 'processing')),
    'purchase', (select count(*) from filtered where event_name = 'Purchase'),
    'orderSubmitted', (select count(*) from filtered where event_name = 'OrderSubmitted'),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'total', total,
      'sent', sent, 'failed', failed, 'pending', pending) order by day) from daily), '[]'::jsonb)
  );
$$;

revoke all on function public.meta_event_health_summary(integer) from public, anon, authenticated;
grant execute on function public.meta_event_health_summary(integer) to service_role;
