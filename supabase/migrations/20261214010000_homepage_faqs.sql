-- Homepage questions are separate from product-specific FAQs. No policy copy is seeded.
create table if not exists public.homepage_faqs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  question text not null check (length(trim(question)) between 8 and 240),
  answer text not null check (length(trim(answer)) between 8 and 4000),
  sort_order integer not null default 0 check (sort_order >= 0),
  show_on_homepage boolean not null default false,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists homepage_faqs_public_idx on public.homepage_faqs(is_published,show_on_homepage,sort_order,id);
alter table public.homepage_faqs enable row level security;
revoke all on public.homepage_faqs from public, anon, authenticated;
grant select on public.homepage_faqs to anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'homepage_faqs' and policyname = 'published_homepage_faqs') then
    create policy published_homepage_faqs on public.homepage_faqs for select to anon, authenticated
      using (is_published and show_on_homepage);
  end if;
end $$;
