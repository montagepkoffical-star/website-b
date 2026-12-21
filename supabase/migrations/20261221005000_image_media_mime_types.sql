-- Permit the MIME types used by product images as well as videos.
alter table public.product_media
  drop constraint if exists product_media_mime_type_check;

alter table public.product_media
  add constraint product_media_mime_type_check
  check (mime_type is null or mime_type in
    ('image/webp', 'image/jpeg', 'image/png', 'video/mp4', 'video/webm'));
