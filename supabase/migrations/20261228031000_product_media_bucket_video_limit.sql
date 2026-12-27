-- Allow up to 50 MB uploads (for product demo videos) and WebM alongside MP4/WebP/PNG/JPEG.
UPDATE storage.buckets
SET
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm']
WHERE id = 'product-media';
