-- Optional storefront announcements. No campaign is seeded.
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null check (length(trim(message)) between 1 and 240),
  destination text check (destination is null or destination ~ '^/(?:products(?:/[a-z0-9-]+)?(?:\?[a-z0-9=&%-]+)?)?$'),
  starts_at timestamptz not null,
  ends_at timestamptz,
  priority integer not null default 0,
  is_active boolean not null default false,
  is_dismissible boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index announcements_window_idx on public.announcements(is_active, starts_at, ends_at, priority desc);
alter table public.announcements enable row level security;
revoke all on public.announcements from public, anon, authenticated;
grant select on public.announcements to anon, authenticated;
create policy public_active_announcements on public.announcements for select to anon, authenticated
  using (is_active and starts_at <= now() and (ends_at is null or ends_at > now()));
