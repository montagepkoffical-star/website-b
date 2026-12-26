create extension if not exists pg_net with schema extensions;
create schema if not exists private;

create or replace function private.notify_confirmed_order()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  webhook_secret text;
begin
  select decrypted_secret into webhook_secret
  from vault.decrypted_secrets where name = 'order_webhook_secret';
  if webhook_secret is null then
    raise exception 'Order webhook secret is missing';
  end if;
  perform net.http_post(
    url := 'https://montagepk.com/api/orders/purchase-dispatch',
    headers := pg_catalog.jsonb_build_object(
      'Content-Type', 'application/json',
      'x-order-webhook-secret', webhook_secret
    ),
    body := pg_catalog.jsonb_build_object(
      'type', 'UPDATE',
      'record', pg_catalog.jsonb_build_object('id', new.id, 'status', new.status),
      'old_record', pg_catalog.jsonb_build_object('status', old.status)
    )
  );
  return new;
end $$;

revoke all on function private.notify_confirmed_order() from public, anon, authenticated;
create trigger notify_confirmed_order_after_update
after update of status on public.orders
for each row when (new.status = 'confirmed' and old.status is distinct from 'confirmed')
execute function private.notify_confirmed_order();
