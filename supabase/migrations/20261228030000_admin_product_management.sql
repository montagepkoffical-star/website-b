-- Enable full product CRUD for MontagePK admin service_role APIs and store structured extra product details.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS extra_details jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_extra_details_array_check'
      AND conrelid = 'public.products'::regclass
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_extra_details_array_check
      CHECK (jsonb_typeof(extra_details) = 'array');
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.products TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.product_variants TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.product_categories TO service_role;
GRANT SELECT ON TABLE public.categories TO service_role;
