-- =========================================================
-- MS Production website: database + storage setup
-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again: it skips anything that already exists.
-- =========================================================

-- ---------- Admins ----------
-- Only users listed here can change the site. Add yourself after creating
-- your login (see the bottom of this file).
create table if not exists public.ms_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.ms_admins enable row level security;

create or replace function public.ms_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.ms_admins where user_id = (select auth.uid()));
$$;
revoke all on function public.ms_is_admin() from public;
grant execute on function public.ms_is_admin() to anon, authenticated;

drop policy if exists "ms_admins: read own row" on public.ms_admins;
create policy "ms_admins: read own row" on public.ms_admins
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------- Portfolio videos ----------
create table if not exists public.ms_videos (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Untitled',
  category text not null default 'Reels',
  format text not null default 'reel' check (format in ('reel', 'film', 'post')),
  video_path text,              -- uploaded object key (R2 or legacy Supabase Storage)
  image_path text,              -- uploaded still image object key in R2
  video_url text,               -- or a YouTube / Vimeo / Instagram / mp4 link
  poster_path text,             -- halftone thumbnail (R2 or legacy Supabase Storage)
  tone_path text,               -- greyscale thumbnail (R2 or legacy Supabase Storage)
  summary text not null default '',
  deliverables text[] not null default '{}',
  role text not null default '',
  featured boolean not null default false,   -- also shown on the home page
  published boolean not null default true,   -- hidden from the site when false
  sort_order integer not null default 0,
  duration real,
  created_at timestamptz not null default now(),
  constraint ms_videos_has_source check (video_path is not null or video_url is not null or image_path is not null)
);
alter table public.ms_videos add column if not exists image_path text;
alter table public.ms_videos drop constraint if exists ms_videos_has_source;
alter table public.ms_videos add constraint ms_videos_has_source
  check (video_path is not null or video_url is not null or image_path is not null);
alter table public.ms_videos enable row level security;
create index if not exists ms_videos_sort_idx on public.ms_videos (sort_order, created_at desc);

drop policy if exists "ms_videos: public reads published" on public.ms_videos;
create policy "ms_videos: public reads published" on public.ms_videos
  for select to anon, authenticated using (published or (select public.ms_is_admin()));
drop policy if exists "ms_videos: admin insert" on public.ms_videos;
create policy "ms_videos: admin insert" on public.ms_videos
  for insert to authenticated with check ((select public.ms_is_admin()));
drop policy if exists "ms_videos: admin update" on public.ms_videos;
create policy "ms_videos: admin update" on public.ms_videos
  for update to authenticated using ((select public.ms_is_admin())) with check ((select public.ms_is_admin()));
drop policy if exists "ms_videos: admin delete" on public.ms_videos;
create policy "ms_videos: admin delete" on public.ms_videos
  for delete to authenticated using ((select public.ms_is_admin()));

-- ---------- Services ----------
create table if not exists public.ms_services (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  tags text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.ms_services enable row level security;

drop policy if exists "ms_services: public read" on public.ms_services;
create policy "ms_services: public read" on public.ms_services
  for select to anon, authenticated using (true);
drop policy if exists "ms_services: admin insert" on public.ms_services;
create policy "ms_services: admin insert" on public.ms_services
  for insert to authenticated with check ((select public.ms_is_admin()));
drop policy if exists "ms_services: admin update" on public.ms_services;
create policy "ms_services: admin update" on public.ms_services
  for update to authenticated using ((select public.ms_is_admin())) with check ((select public.ms_is_admin()));
drop policy if exists "ms_services: admin delete" on public.ms_services;
create policy "ms_services: admin delete" on public.ms_services
  for delete to authenticated using ((select public.ms_is_admin()));

-- ---------- Site settings (one row) ----------
create table if not exists public.ms_settings (
  id smallint primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.ms_settings enable row level security;

drop policy if exists "ms_settings: public read" on public.ms_settings;
create policy "ms_settings: public read" on public.ms_settings
  for select to anon, authenticated using (true);
drop policy if exists "ms_settings: admin insert" on public.ms_settings;
create policy "ms_settings: admin insert" on public.ms_settings
  for insert to authenticated with check ((select public.ms_is_admin()));
drop policy if exists "ms_settings: admin update" on public.ms_settings;
create policy "ms_settings: admin update" on public.ms_settings
  for update to authenticated using ((select public.ms_is_admin())) with check ((select public.ms_is_admin()));

-- ---------- Enquiries from the contact form ----------
create table if not exists public.ms_enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  brand text not null default '',
  service text not null default '',
  timeline text not null default '',
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.ms_enquiries enable row level security;

drop policy if exists "ms_enquiries: anyone can send" on public.ms_enquiries;
create policy "ms_enquiries: anyone can send" on public.ms_enquiries
  for insert to anon, authenticated
  with check (
    is_read = false
    and char_length(name) between 1 and 200
    and char_length(email) between 3 and 320
    and char_length(brand) <= 200
    and char_length(service) <= 100
    and char_length(timeline) <= 100
    and char_length(message) between 1 and 5000
  );
drop policy if exists "ms_enquiries: admin read" on public.ms_enquiries;
create policy "ms_enquiries: admin read" on public.ms_enquiries
  for select to authenticated using ((select public.ms_is_admin()));
drop policy if exists "ms_enquiries: admin update" on public.ms_enquiries;
create policy "ms_enquiries: admin update" on public.ms_enquiries
  for update to authenticated using ((select public.ms_is_admin())) with check ((select public.ms_is_admin()));
drop policy if exists "ms_enquiries: admin delete" on public.ms_enquiries;
create policy "ms_enquiries: admin delete" on public.ms_enquiries
  for delete to authenticated using ((select public.ms_is_admin()));

-- ---------- Table privileges (row level security above still decides which rows) ----------
grant usage on schema public to anon, authenticated;
grant select on public.ms_videos, public.ms_services, public.ms_settings to anon, authenticated;
grant insert on public.ms_enquiries to anon, authenticated;
grant select, insert, update, delete on public.ms_videos, public.ms_services, public.ms_enquiries to authenticated;
grant select, insert, update on public.ms_settings to authenticated;
grant select on public.ms_admins to authenticated;

-- ---------- Legacy Supabase Storage bucket for existing media ----------
-- Public read for legacy Supabase media. New uploads use Cloudflare R2.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ms-media', 'ms-media', true, 52428800,
  array['video/mp4', 'video/quicktime', 'video/webm', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "ms-media: admin select" on storage.objects;
create policy "ms-media: admin select" on storage.objects
  for select to authenticated using (bucket_id = 'ms-media' and (select public.ms_is_admin()));
drop policy if exists "ms-media: admin insert" on storage.objects;
create policy "ms-media: admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'ms-media' and (select public.ms_is_admin()));
drop policy if exists "ms-media: admin update" on storage.objects;
create policy "ms-media: admin update" on storage.objects
  for update to authenticated using (bucket_id = 'ms-media' and (select public.ms_is_admin()));
drop policy if exists "ms-media: admin delete" on storage.objects;
create policy "ms-media: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'ms-media' and (select public.ms_is_admin()));

-- ---------- Starting content ----------
insert into public.ms_settings (id, data) values (1, '{
  "hero": {
    "headline": "Content that stops the scroll.",
    "lede": "MS Production plans, shoots and edits social media content for brands. Reels, brand films and photography, made for the feed and delivered ready to post."
  },
  "about": {
    "heading": "A production studio built for the feed.",
    "p1": "MS Production started with a simple idea: social content deserves the same care as a film set. Light it properly, plan every shot, and edit with the platform in mind.",
    "p2": "We work with brands, founders and local businesses who want a channel that looks considered, not rushed. One team handles the idea, the camera and the edit, so nothing gets lost between them."
  },
  "contact": { "email": "", "whatsapp": "", "instagram": "", "youtube": "", "linkedin": "" },
  "categories": ["Reels", "Brand films", "Photography", "Campaigns"],
  "seo": {
    "title": "MS Production | Social media content studio",
    "description": "MS Production plans, shoots and edits social media content for brands: reels, brand films, photography and campaigns, delivered ready to post."
  }
}'::jsonb)
on conflict (id) do nothing;

insert into public.ms_services (title, description, tags, sort_order)
select * from (values
  ('Reels and short-form video', 'Hooks in the first second, captions that read without sound, cut to the length each platform rewards.', 'Instagram Reels, YouTube Shorts, TikTok', 1),
  ('Brand films', 'Longer stories about who you are and what you make, for your website, launches and paid campaigns.', 'Launch films, founder stories, product films', 2),
  ('Photography', 'Product, people and spaces, lit and styled to sit together on your grid and across your site.', 'Product stills, portraits, interiors, events', 3),
  ('Content strategy', 'Content pillars, a monthly calendar and shot lists, so every shoot day produces weeks of posts.', 'Audits, calendars, creative direction', 4),
  ('Social media management', 'We post, caption and keep the channel moving, then report what worked each month.', 'Posting, captions, monthly reports', 5),
  ('Campaigns and ad creative', 'Seasonal pushes and paid ads built as a set: one idea, cut into every size you need.', 'Festive campaigns, launches, paid social', 6)
) as v(title, description, tags, sort_order)
where not exists (select 1 from public.ms_services);

-- Refresh the Data API's schema cache after applying the media migration.
notify pgrst, 'reload schema';

-- =========================================================
-- LAST STEP: make yourself the admin
-- 1. Dashboard > Authentication > Users > Add user > Create new user
--    (enter your email and a strong password, tick "Auto confirm user").
-- 2. Run this line with your email:
--
--    insert into public.ms_admins (user_id)
--    select id from auth.users where email = 'you@yourdomain.com';
--
-- 3. Recommended: Authentication > Sign In / Providers > turn OFF "Allow new users to sign up".
-- =========================================================

