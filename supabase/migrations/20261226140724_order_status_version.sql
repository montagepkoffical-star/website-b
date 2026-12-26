alter table public.orders
  add column if not exists status_updated_at timestamptz not null default now();

create or replace function public.set_order_confirmed_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    new.status_updated_at := now();
  end if;
  if new.status = 'confirmed' and old.status is distinct from 'confirmed'
    and new.confirmed_at is null then
    new.confirmed_at := now();
  end if;
  return new;
end $$;
