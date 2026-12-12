-- =============================================================================
-- Crew Daily Reports — 1/4: tables
--
-- One Supabase project = one company. Everyone in the company has a row in
-- public.profiles with one of three roles: owner (Account owner), admin, user.
--
-- Rows that can be created offline (reports, photos, near misses) take their
-- primary key from the device (a random UUID), so a retried upload is an
-- idempotent upsert instead of a duplicate.
-- =============================================================================

create schema if not exists private;  -- helpers that must not be exposed through the API

create type public.app_role as enum ('owner', 'admin', 'user');
create type public.suggestion_status as enum ('new', 'saved', 'done', 'dismissed');
create type public.location_source as enum ('photo', 'device', 'manual');

-- -----------------------------------------------------------------------------
-- People
-- -----------------------------------------------------------------------------
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  email          text not null,
  full_name      text not null check (length(btrim(full_name)) between 1 and 120),
  role           public.app_role not null default 'user',
  active         boolean not null default true,
  avatar_path    text,                         -- object in the "avatars" bucket
  invited_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deactivated_at timestamptz
);
comment on table public.profiles is 'One row per person. Created only by the sign-up trigger from a pending invitation.';
comment on column public.profiles.active is 'false = removed from the team. Keeps their report history; blocks all access.';

create table public.invitations (
  id          uuid primary key default gen_random_uuid(),
  email       text not null check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  full_name   text not null check (length(btrim(full_name)) between 1 and 120),
  role        public.app_role not null default 'user',
  invited_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  accepted_by uuid references public.profiles (id) on delete set null
);
comment on table public.invitations is 'Only invited email addresses can create an account.';
create unique index invitations_one_pending_per_email on public.invitations (email) where accepted_at is null;

-- -----------------------------------------------------------------------------
-- Reference data
-- -----------------------------------------------------------------------------
create table public.work_types (
  name       text primary key check (length(btrim(name)) between 1 and 60),
  sort_order int not null default 0,
  active     boolean not null default true
);
insert into public.work_types (name, sort_order) values
  ('Control', 10), ('Boundary', 20), ('Prelim', 30), ('Staking', 40),
  ('Grading', 50), ('As-Built', 60), ('UAV (Drone)', 70), ('Truck Maintenance', 80);

-- -----------------------------------------------------------------------------
-- Projects and daily reports
-- -----------------------------------------------------------------------------
create table public.projects (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(btrim(name)) between 1 and 200),
  archived   boolean not null default false,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reports (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references public.projects (id) on delete cascade,
  user_id           uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  report_date       date not null,
  work_types        text[] not null default '{}',
  tasks             text not null default '' check (length(tasks) <= 20000),
  notes             text not null default '' check (length(notes) <= 20000),
  client_created_at timestamptz,               -- when the crew member pressed Save (may be offline)
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  updated_by        uuid default auth.uid() references public.profiles (id) on delete set null,
  constraint reports_not_empty check (cardinality(work_types) > 0 or length(btrim(tasks)) > 0)
);
create index reports_project_date on public.reports (project_id, report_date);
create index reports_user_date on public.reports (user_id, report_date);

create table public.report_notes (               -- visible to everyone on the team
  id         uuid primary key default gen_random_uuid(),
  report_id  uuid not null references public.reports (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  body       text not null check (length(btrim(body)) between 1 and 10000),
  created_at timestamptz not null default now()
);
create index report_notes_report on public.report_notes (report_id);

create table public.admin_notes (                -- visible to owners and admins only
  id         uuid primary key default gen_random_uuid(),
  report_id  uuid not null references public.reports (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  body       text not null check (length(btrim(body)) between 1 and 10000),
  created_at timestamptz not null default now()
);
create index admin_notes_report on public.admin_notes (report_id);

-- -----------------------------------------------------------------------------
-- Near misses (safety)
-- -----------------------------------------------------------------------------
create table public.near_misses (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references public.projects (id) on delete cascade,
  user_id           uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  occurred_on       date not null,
  title             text not null check (length(btrim(title)) between 1 and 200),
  details           text not null default '' check (length(details) <= 20000),
  client_created_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index near_misses_project_date on public.near_misses (project_id, occurred_on);

create table public.near_miss_notes (
  id           uuid primary key default gen_random_uuid(),
  near_miss_id uuid not null references public.near_misses (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  body         text not null check (length(btrim(body)) between 1 and 10000),
  created_at   timestamptz not null default now()
);
create index near_miss_notes_parent on public.near_miss_notes (near_miss_id);

-- -----------------------------------------------------------------------------
-- Photos (files live in the private "photos" storage bucket)
-- -----------------------------------------------------------------------------
create table public.photos (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references public.projects (id) on delete cascade,
  report_id         uuid references public.reports (id) on delete set null,
  near_miss_id      uuid references public.near_misses (id) on delete cascade,
  user_id           uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  taken_on          date not null,
  storage_path      text not null unique,      -- "<user_id>/<photo_id>.jpg" in bucket "photos"
  filename          text not null check (length(filename) between 1 and 200),
  note              text not null default '' check (length(note) <= 5000),
  lat               double precision check (lat between -90 and 90),
  lng               double precision check (lng between -180 and 180),
  location_source   public.location_source,
  client_created_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint photos_lat_lng_together check ((lat is null) = (lng is null)),
  constraint photos_one_parent check (report_id is null or near_miss_id is null)
);
create index photos_project_date on public.photos (project_id, taken_on);
create index photos_report on public.photos (report_id);
create index photos_near_miss on public.photos (near_miss_id);
create index photos_user on public.photos (user_id);

-- -----------------------------------------------------------------------------
-- Suggestions ("Suggest" button → owners' "Requests" inbox)
-- -----------------------------------------------------------------------------
create table public.suggestions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  body              text not null check (length(btrim(body)) between 1 and 5000),
  status            public.suggestion_status not null default 'new',
  previous_status   public.suggestion_status,
  status_changed_by uuid references public.profiles (id) on delete set null,
  status_changed_at timestamptz,
  completion_note   text not null default '',
  created_at        timestamptz not null default now()
);
create index suggestions_status on public.suggestions (status, created_at desc);

-- Indexes for the foreign keys that are not covered above.
create index profiles_invited_by on public.profiles (invited_by);
create index invitations_invited_by on public.invitations (invited_by);
create index projects_created_by on public.projects (created_by);
create index reports_updated_by on public.reports (updated_by);
create index report_notes_user on public.report_notes (user_id);
create index admin_notes_user on public.admin_notes (user_id);
create index near_misses_user on public.near_misses (user_id);
create index near_miss_notes_user on public.near_miss_notes (user_id);
create index suggestions_user on public.suggestions (user_id);
