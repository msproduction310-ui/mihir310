-- Run this in Supabase SQL Editor to enable admin image uploads
-- on an existing project.

alter table public.ms_videos add column if not exists image_path text;
alter table public.ms_videos drop constraint if exists ms_videos_has_source;
alter table public.ms_videos add constraint ms_videos_has_source
  check (video_path is not null or video_url is not null or image_path is not null);

notify pgrst, 'reload schema';
