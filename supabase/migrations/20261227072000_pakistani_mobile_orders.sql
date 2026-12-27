-- Prevent direct RPC callers from bypassing checkout's Pakistani mobile rule.
alter table public.orders
  add constraint orders_customer_phone_pk_mobile
  check (customer_phone ~ '^[+]923[0-9]{9}$');
