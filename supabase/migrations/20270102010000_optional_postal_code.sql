-- Postal code helps Meta matching when supplied, but is not required to place an order.
alter table public.orders alter column postal_code drop not null;

-- Both legacy and current order RPCs validate customer details in place_order.
-- Keep their existing pricing, stock, tracking, and idempotency logic intact.
do $migration$
declare
  target regprocedure;
  definition text;
  old_initializer text := 'postal_text text := pg_catalog.btrim(p_customer->>''postalCode'');';
  new_initializer text := 'postal_text text := nullif(pg_catalog.btrim(p_customer->>''postalCode''), '''');';
  old_check text := 'or coalesce(pg_catalog.length(postal_text), 0) not between 1 and 30';
  new_check text := 'or pg_catalog.length(postal_text) > 30';
begin
  foreach target in array array[
    'public.place_order(text,jsonb,jsonb,uuid,bigint)'::regprocedure,
    'public.place_order(text,jsonb,jsonb,uuid,bigint,jsonb,jsonb)'::regprocedure
  ] loop
    definition := pg_catalog.pg_get_functiondef(target);
    if pg_catalog.strpos(definition, old_initializer) = 0 or pg_catalog.strpos(definition, old_check) = 0 then
      raise exception 'Unexpected place_order definition for %', target;
    end if;
    definition := pg_catalog.replace(definition, old_initializer, new_initializer);
    definition := pg_catalog.replace(definition, old_check, new_check);
    execute definition;
  end loop;
end
$migration$;
