-- Run after uploading supabase-upload/hhc/ into the product-media bucket.
-- Publish only media whose exact Storage path now exists.
begin;
update public.product_media m
set is_published = true
from storage.objects o
where m.storage_bucket = 'product-media'
  and m.storage_path like 'hhc/%'
  and o.bucket_id = m.storage_bucket
  and o.name = m.storage_path
  and m.is_published = false;
commit;

select count(*) as staged_total,
       count(*) filter (where is_published) as published,
       count(*) filter (where not is_published) as still_waiting_for_upload
from public.product_media
where storage_bucket = 'product-media' and storage_path like 'hhc/%';

