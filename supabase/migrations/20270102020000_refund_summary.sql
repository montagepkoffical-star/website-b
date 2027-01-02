-- Keep the public footer and homepage summary aligned with the refund policy.
update public.store_settings
set value = to_jsonb(
  'Wrong or damaged item? Report it within 48 hours of delivery for a full refund, even on discounted orders. Unused regular-price items may be returned within 7 days.'::text
)
where key = 'returns_summary';
