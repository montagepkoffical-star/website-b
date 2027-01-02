-- A review has already passed account, fulfilled-order, and product checks.
-- Publish it immediately; administrators may still hide it by changing moderation_status.
create or replace function public.publish_verified_review()
returns trigger language plpgsql set search_path='' as $$
begin
  if new.verified_purchase and new.customer_id is not null and new.order_id is not null then
    new.moderation_status:='approved';
    new.published_at:=now();
  end if;
  return new;
end $$;
drop trigger if exists publish_verified_review_on_insert on public.reviews;
create trigger publish_verified_review_on_insert before insert on public.reviews
for each row execute function public.publish_verified_review();
revoke all on function public.publish_verified_review() from public,anon,authenticated;
