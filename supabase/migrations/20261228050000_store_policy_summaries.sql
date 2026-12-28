-- Publish MontagePK Return & Refund summary to store_settings for footer & homepage summaries.
INSERT INTO public.store_settings (key, value, updated_at)
VALUES (
  'returns_summary',
  '"Unused regular-price items can be returned within 7 days of delivery. Sale items are non-refundable. Report damaged or defective items within 48 hours at montagepkofficial@gmail.com."'::jsonb,
  now()
)
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    updated_at = EXCLUDED.updated_at;
