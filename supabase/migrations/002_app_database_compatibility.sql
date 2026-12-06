-- Adapt the Supabase schema for the application's built-in scrypt/HMAC auth
-- and the SQLite-compatible query layer.

alter table public.families
  drop constraint if exists families_created_by_fkey;

alter table public.users
  drop constraint if exists users_id_fkey,
  add column if not exists password_hash text;

alter table public.trips
  alter column itinerary_json drop default,
  alter column itinerary_json type text using itinerary_json::text,
  alter column itinerary_json set default '[]',
  alter column places_visited_json drop default,
  alter column places_visited_json type text using places_visited_json::text,
  alter column places_visited_json set default '[]',
  alter column participants_json drop default,
  alter column participants_json type text using participants_json::text,
  alter column participants_json set default '[]',
  alter column is_favourite drop default,
  alter column is_favourite type integer using case when is_favourite then 1 else 0 end,
  alter column is_favourite set default 0;

alter table public.media
  alter column exif_json drop default,
  alter column exif_json type text using exif_json::text,
  alter column exif_json set default '{}',
  alter column is_favourite drop default,
  alter column is_favourite type integer using case when is_favourite then 1 else 0 end,
  alter column is_favourite set default 0;

create table if not exists public.upload_sessions (
  id uuid primary key,
  family_id uuid not null references public.families(id) on delete cascade,
  trip_id uuid not null references public.trips(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete set null,
  user_id uuid not null references public.users(id) on delete cascade,
  original_filename text not null,
  mime_type text not null,
  total_size bigint not null,
  total_chunks integer not null,
  received_chunks_json text not null default '[]',
  temp_dir text not null,
  status text not null default 'active',
  created_at timestamptz not null default now()
);
