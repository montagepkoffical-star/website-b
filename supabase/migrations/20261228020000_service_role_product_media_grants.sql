-- Allow server-side Admin Product Media Manager (service_role) to read products and manage product_media.
grant select on public.products to service_role;
grant select, insert, update, delete on public.product_media to service_role;
