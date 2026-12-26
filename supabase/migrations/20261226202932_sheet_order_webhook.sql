-- Apply only after the Apps Script web app accepts its configured WEBHOOK_SECRET.
-- The endpoint and token are stored in Supabase Vault as sheet_webhook_url and
-- sheet_webhook_secret. No credential is committed to this file.
create or replace function private.notify_order_sheet()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  endpoint text;
  webhook_secret text;
  previous jsonb := null;
begin
  select decrypted_secret into endpoint
  from vault.decrypted_secrets where name = 'sheet_webhook_url';
  select decrypted_secret into webhook_secret
  from vault.decrypted_secrets where name = 'sheet_webhook_secret';
  if endpoint is null or webhook_secret is null then
    raise exception 'Sheet webhook configuration is missing';
  end if;
  if tg_op = 'UPDATE' then
    if new.status is not distinct from old.status then
      return new;
    end if;
    previous := pg_catalog.jsonb_build_object('status', old.status);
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
      'old_record', previous
    )
  );
  return new;
end $$;

revoke all on function private.notify_order_sheet() from public, anon, authenticated;
create trigger notify_order_sheet_after_insert
after insert on public.orders
for each row execute function private.notify_order_sheet();
create trigger notify_order_sheet_after_status_change
after update of status on public.orders
for each row when (new.status is distinct from old.status)
execute function private.notify_order_sheet();

