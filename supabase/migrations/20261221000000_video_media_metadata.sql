-- The catalog already stores both image and video in product_media.
-- These fields let the storefront describe an uploaded video accurately.
alter table public.product_media
  add column if not exists duration_seconds numeric check (duration_seconds > 0),
  add column if not exists mime_type text check (mime_type is null or mime_type in ('video/mp4','video/webm'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-media', 'product-media', true, 10485760,
        array['image/png','image/jpeg','image/webp','video/mp4']::text[])
on conflict (id) do nothing;

update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'video/mp4')
where id = 'product-media'
  and allowed_mime_types is not null
  and not ('video/mp4' = any(allowed_mime_types));
