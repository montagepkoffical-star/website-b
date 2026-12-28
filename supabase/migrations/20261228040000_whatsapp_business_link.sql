-- Extend store_settings_key_check to allow 'whatsapp_url' and store MontagePK's WhatsApp Business link.
ALTER TABLE public.store_settings
  DROP CONSTRAINT IF EXISTS store_settings_key_check;

ALTER TABLE public.store_settings
  ADD CONSTRAINT store_settings_key_check
  CHECK (key = ANY (ARRAY['storefront_name'::text, 'supported_currency'::text, 'returns_summary'::text, 'whatsapp_number'::text, 'whatsapp_url'::text, 'payment_summary'::text]));

INSERT INTO public.store_settings (key, value, updated_at)
VALUES (
  'whatsapp_url',
  '"https://api.whatsapp.com/message/FRZGQ24OKTLFJ1?autoload=1&app_absent=0"'::jsonb,
  now()
)
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    updated_at = EXCLUDED.updated_at;
