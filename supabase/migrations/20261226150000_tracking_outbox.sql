-- Order and attribution are committed together; Meta delivery is asynchronous.
create table public.order_tracking_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  event_name text not null check (event_name in ('OrderSubmitted', 'Purchase')),
  event_time timestamptz not null,
  event_id text not null unique,
  status text not null default 'pending' check (status in ('pending', 'processing', 'sent', 'failed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (order_id, event_name)
);
create index order_tracking_events_due_idx on public.order_tracking_events(next_attempt_at)
  where status in ('pending', 'processing');
alter table public.order_tracking_events enable row level security;
revoke all on public.order_tracking_events from public, anon, authenticated;
grant select, update on public.order_tracking_events to service_role;
grant select on public.order_items to service_role;

create or replace function private.enqueue_order_tracking_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_tracking_events(order_id, event_name, event_time, event_id)
    values (new.id, 'OrderSubmitted', new.created_at, 'submitted-' || new.id::text)
    on conflict (order_id, event_name) do nothing;
  elsif new.status = 'confirmed' and old.status is distinct from 'confirmed' then
    insert into public.order_tracking_events(order_id, event_name, event_time, event_id)
    values (new.id, 'Purchase', coalesce(new.confirmed_at, now()), 'purchase-' || new.id::text)
    on conflict (order_id, event_name) do nothing;
  end if;
  return new;
end $$;
revoke all on function private.enqueue_order_tracking_event() from public, anon, authenticated;
create trigger enqueue_order_submitted after insert on public.orders
for each row execute function private.enqueue_order_tracking_event();
create trigger enqueue_order_purchase after update of status on public.orders
for each row when (new.status = 'confirmed' and old.status is distinct from 'confirmed')
execute function private.enqueue_order_tracking_event();

-- Existing Sheet webhook remains active; the new site makes the old Purchase endpoint inert.

-- Keep the existing checkout validation and pricing function, but call it only
-- through this server-only wrapper. Both calls run in one Postgres transaction.
create or replace function public.place_order_with_tracking(
  p_channel text, p_lines jsonb, p_customer jsonb,
  p_idempotency_key uuid, p_expected_total_minor bigint, p_meta_context jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if p_meta_context is null or pg_catalog.jsonb_typeof(p_meta_context) <> 'object'
    or pg_catalog.length(p_meta_context::text) > 4096 then
    raise exception 'Invalid attribution context';
  end if;
  result := public.place_order(p_channel, p_lines, p_customer, p_idempotency_key, p_expected_total_minor);
  update public.orders set meta_context = p_meta_context
    where id = (result->>'orderId')::uuid and meta_context is null;
  return result;
end $$;
revoke all on function public.place_order_with_tracking(text,jsonb,jsonb,uuid,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.place_order_with_tracking(text,jsonb,jsonb,uuid,bigint,jsonb) to service_role;
grant execute on function public.place_order(text,jsonb,jsonb,uuid,bigint) to service_role;

create or replace function public.claim_order_tracking_events(p_limit integer default 20)
returns setof public.order_tracking_events language plpgsql security definer set search_path = '' as $$
begin
  return query
  with due as (
    select e.id from public.order_tracking_events e
    where ((e.status = 'pending' and e.next_attempt_at <= now())
      or (e.status = 'processing' and e.claimed_at < now() - interval '2 minutes'))
      and e.attempts < 11
    order by e.next_attempt_at, e.created_at
    for update skip locked limit least(greatest(p_limit, 1), 20)
  )
  update public.order_tracking_events e
    set status = 'processing', claimed_at = now(), attempts = e.attempts + 1
  from due where e.id = due.id returning e.*;
end $$;
revoke all on function public.claim_order_tracking_events(integer) from public, anon, authenticated;
grant execute on function public.claim_order_tracking_events(integer) to service_role;

-- Preserve unsent confirmed orders created before this migration.
insert into public.order_tracking_events(order_id, event_name, event_time, event_id)
select id, 'Purchase', confirmed_at, 'purchase-' || id::text
from public.orders where confirmed_at is not null and meta_purchase_sent_at is null
on conflict (order_id, event_name) do nothing;
