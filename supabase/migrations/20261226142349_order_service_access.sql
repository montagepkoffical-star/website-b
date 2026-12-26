-- The privileged server routes need table grants in addition to bypassing RLS.
grant select, update on table public.orders to service_role;
