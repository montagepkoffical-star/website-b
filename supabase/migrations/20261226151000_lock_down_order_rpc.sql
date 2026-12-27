-- Apply only after the site is deployed with place_order_with_tracking.
revoke execute on function public.place_order(text,jsonb,jsonb,uuid,bigint) from anon, authenticated;
