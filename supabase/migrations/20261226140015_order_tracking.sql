-- Supabase remains the source of truth for status and Meta Purchase delivery.
alter table public.orders
  add column if not exists confirmed_at timestamptz,
  add column if not exists meta_context jsonb,
  add column if not exists meta_purchase_claimed_at timestamptz,
  add column if not exists meta_purchase_sent_at timestamptz;

create or replace function public.set_order_confirmed_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'confirmed' and old.status is distinct from 'confirmed'
    and new.confirmed_at is null then
    new.confirmed_at := now();
  end if;
  return new;
end $$;

create trigger set_order_confirmed_at_before_update
before update of status on public.orders
for each row execute function public.set_order_confirmed_at();

revoke all on function public.set_order_confirmed_at() from public, anon, authenticated;
