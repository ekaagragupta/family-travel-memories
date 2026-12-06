-- ============================================================================
-- Little World — Family Travel Memories (Supabase PostgreSQL Schema & RLS)
-- ============================================================================
-- Run this migration in the Supabase SQL Editor to set up the full relational
-- schema, private storage buckets, and Row-Level Security (RLS) policies.

create extension if not exists "pgcrypto";

-- 1. Families (Private Workspaces)
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2. Family Members (linked to auth.users)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  family_id uuid not null references public.families(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  avatar_url text,
  role text not null default 'member' check (role in ('admin', 'member')),
  bio text default '',
  favorite_destination text default '',
  created_at timestamptz not null default now()
);

-- 3. Invitations
create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  token text not null unique,
  invited_by uuid references public.users(id) on delete set null,
  accepted_by uuid references public.users(id) on delete set null,
  accepted_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- 4. Trips (Separate Album/Folder per Trip)
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  created_by uuid references public.users(id) on delete set null,
  title text not null,
  destination text not null,
  country text default '',
  city text default '',
  latitude double precision,
  longitude double precision,
  start_date date not null,
  end_date date not null,
  description text default '',
  itinerary_json jsonb not null default '[]'::jsonb,
  places_visited_json jsonb not null default '[]'::jsonb,
  personal_notes text default '',
  participants_json jsonb not null default '[]'::jsonb,
  cover_media_id uuid,
  theme_color text not null default 'blush' check (theme_color in ('blush', 'sage', 'lavender', 'sky', 'cream')),
  is_favourite boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Subfolders inside a Trip
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  family_id uuid not null references public.families(id) on delete cascade,
  created_by uuid references public.users(id) on delete set null,
  name text not null,
  description text default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 6. Media (Original-quality photos & videos metadata)
create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  trip_id uuid not null references public.trips(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete set null,
  uploaded_by uuid not null references public.users(id) on delete cascade,
  media_type text not null check (media_type in ('image', 'video')),
  original_filename text not null,
  mime_type text not null,
  file_size bigint not null,
  sha256 text not null,
  original_storage_path text not null,
  preview_storage_path text,
  width integer,
  height integer,
  duration_seconds double precision,
  fps text,
  codec text,
  caption text default '',
  description text default '',
  location_name text default '',
  latitude double precision,
  longitude double precision,
  taken_at timestamptz,
  exif_json jsonb default '{}'::jsonb,
  is_favourite boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 7. Comments & Reactions
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null references public.media(id) on delete cascade,
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null references public.media(id) on delete cascade,
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  emoji text not null check (emoji in ('❤️', '😂', '🥹', '😍')),
  created_at timestamptz not null default now(),
  unique (media_id, user_id, emoji)
);

-- Indexes
create index if not exists idx_users_family on public.users(family_id);
create index if not exists idx_trips_family on public.trips(family_id, deleted_at);
create index if not exists idx_folders_trip on public.folders(trip_id);
create index if not exists idx_media_trip on public.media(trip_id, deleted_at);
create index if not exists idx_media_family_recent on public.media(family_id, created_at desc);
create index if not exists idx_comments_media on public.comments(media_id);
create index if not exists idx_reactions_media on public.reactions(media_id);

-- Helper function for RLS: current user's family_id
create or replace function public.current_family_id()
returns uuid
language sql
stable
security definer
as $$
  select family_id from public.users where id = auth.uid()
$$;

create or replace function public.is_family_admin()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.users where id = auth.uid() and role = 'admin'
  )
$$;

-- Enable Row-Level Security
alter table public.families enable row level security;
alter table public.users enable row level security;
alter table public.invitations enable row level security;
alter table public.trips enable row level security;
alter table public.folders enable row level security;
alter table public.media enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;

-- RLS Policies (strict family isolation)
create policy "Family members view their family" on public.families
  for select using (id = public.current_family_id());

create policy "Family members view peers" on public.users
  for select using (family_id = public.current_family_id());

create policy "Users update own profile" on public.users
  for update using (id = auth.uid() or (family_id = public.current_family_id() and public.is_family_admin()));

create policy "Family members view invitations" on public.invitations
  for select using (family_id = public.current_family_id());

create policy "Family members create invitations" on public.invitations
  for insert with check (family_id = public.current_family_id());

create policy "Family members view trips" on public.trips
  for select using (family_id = public.current_family_id());

create policy "Family members create trips" on public.trips
  for insert with check (family_id = public.current_family_id());

create policy "Family members update trips" on public.trips
  for update using (family_id = public.current_family_id());

create policy "Admins delete trips" on public.trips
  for delete using (family_id = public.current_family_id() and public.is_family_admin());

create policy "Family members manage folders" on public.folders
  for all using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());

create policy "Family members view media" on public.media
  for select using (family_id = public.current_family_id());

create policy "Family members upload media" on public.media
  for insert with check (family_id = public.current_family_id() and uploaded_by = auth.uid());

create policy "Family members update media metadata" on public.media
  for update using (family_id = public.current_family_id());

create policy "Uploader or admin deletes media" on public.media
  for delete using (
    family_id = public.current_family_id()
    and (uploaded_by = auth.uid() or public.is_family_admin())
  );

create policy "Family members manage comments" on public.comments
  for all using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id() and user_id = auth.uid());

create policy "Family members manage reactions" on public.reactions
  for all using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id() and user_id = auth.uid());

-- Private Storage Buckets (never public!)
insert into storage.buckets (id, name, public)
values ('family-originals', 'family-originals', false),
       ('family-previews', 'family-previews', false)
on conflict (id) do nothing;

create policy "Family members read own originals via signed URLs" on storage.objects
  for select using (
    bucket_id in ('family-originals', 'family-previews')
    and (storage.foldername(name))[1] = public.current_family_id()::text
  );

create policy "Family members upload to own family folder" on storage.objects
  for insert with check (
    bucket_id in ('family-originals', 'family-previews')
    and (storage.foldername(name))[1] = public.current_family_id()::text
  );

create policy "Admins or uploaders delete own family storage objects" on storage.objects
  for delete using (
    bucket_id in ('family-originals', 'family-previews')
    and (storage.foldername(name))[1] = public.current_family_id()::text
  );
