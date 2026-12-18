-- MONTAGEPK pricing conversion, 17 Dec 2026.
-- Source: National Bank of Pakistan ready transaction EUR TT selling, 1 EUR = 295.44 PKR.
-- Source URL: https://www.nbp.com.pk/RateSheetFiles/NBP-RateSheet-17-12-2026.pdf
-- Existing EUR minor units are converted once to PKR minor units and rounded to whole rupees.
-- Original and converted values are retained here for audit and a controlled rollback.

begin;

create table if not exists public.catalog_currency_conversion_audit (
  variant_id uuid primary key,
  product_id uuid not null,
  source_currency text not null,
  target_currency text not null,
  source_price_minor bigint not null,
  source_compare_at_price_minor bigint,
  target_price_minor bigint not null,
  target_compare_at_price_minor bigint,
  eur_to_pkr_rate numeric(10,2) not null,
  rate_date date not null,
  converted_at timestamptz not null default now()
);
alter table public.catalog_currency_conversion_audit enable row level security;
revoke all on public.catalog_currency_conversion_audit from public, anon, authenticated;

do $$
begin
  insert into public.catalog_currency_conversion_audit (
    variant_id, product_id, source_currency, target_currency,
    source_price_minor, source_compare_at_price_minor,
    target_price_minor, target_compare_at_price_minor, eur_to_pkr_rate, rate_date
  )
  select v.id, v.product_id, 'EUR', 'PKR', v.price_minor, v.compare_at_price_minor,
    converted.target_price_minor,
    case when converted.raw_compare_at_price_minor > converted.target_price_minor
      then converted.raw_compare_at_price_minor else null end,
    295.44, date '2026-12-17'
  from public.product_variants v
  join public.products p on p.id = v.product_id
  cross join lateral (
    select (round(v.price_minor::numeric * 295.44 / 100) * 100)::bigint as target_price_minor,
      (round(v.compare_at_price_minor::numeric * 295.44 / 100) * 100)::bigint as raw_compare_at_price_minor
  ) converted
  where p.currency = 'EUR'
  on conflict (variant_id) do nothing;

  update public.product_variants v
  set price_minor = a.target_price_minor,
    compare_at_price_minor = a.target_compare_at_price_minor
  from public.catalog_currency_conversion_audit a, public.products p
  where a.variant_id = v.id and p.id = v.product_id and p.currency = 'EUR';

  update public.products set currency = 'PKR' where currency = 'EUR';

  insert into public.store_settings (key, value)
  values ('storefront_name', to_jsonb('MONTAGEPK'::text)),
    ('supported_currency', to_jsonb('PKR'::text))
  on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;

commit;
