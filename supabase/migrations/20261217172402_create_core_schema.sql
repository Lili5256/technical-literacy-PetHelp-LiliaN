-- PetHelp core schema: profiles, courses (main entity), course_members, medications, dose_marks.
-- Access rules (RLS, grants) live in the next migration: rls_policies.

-- ---------------------------------------------------------------------------
-- profiles: one row per auth user
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'Public profile of an auth user (name shown to other course members).';

-- Creates a profile when a user signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users who signed up before this migration get a profile too.
insert into public.profiles (id, display_name)
select u.id, split_part(u.email, '@', 1)
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- courses: treatment course of one pet (main entity)
-- ---------------------------------------------------------------------------
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  pet_name text not null
    check (char_length(pet_name) between 1 and 40 and btrim(pet_name) <> ''),
  pet_species text not null
    check (pet_species in ('cat', 'dog', 'other')),
  title text not null
    check (char_length(title) between 1 and 80 and btrim(title) <> ''),
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  constraint courses_dates_check check (end_date >= start_date)
);

comment on table public.courses is 'Home treatment course of a pet: who owns it, the pet and the course dates.';

create index courses_owner_id_idx on public.courses (owner_id);

-- ---------------------------------------------------------------------------
-- course_members: who can see a course and in which role
-- ---------------------------------------------------------------------------
create table public.course_members (
  course_id uuid not null references public.courses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'helper')),
  primary key (course_id, user_id)
);

comment on table public.course_members is 'Members of a course: owner (added by trigger) and helpers (added via SQL/seed).';

create index course_members_user_id_idx on public.course_members (user_id);

-- The course owner becomes a member with role 'owner' automatically.
create function public.add_course_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.course_members (course_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (course_id, user_id) do nothing;
  return new;
end;
$$;

create trigger on_course_created
  after insert on public.courses
  for each row execute function public.add_course_owner();

-- ---------------------------------------------------------------------------
-- medications: one scheduled dose per row (same drug twice a day = two rows)
-- ---------------------------------------------------------------------------
create table public.medications (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  name text not null
    check (char_length(name) between 1 and 80 and btrim(name) <> ''),
  dose text not null
    check (char_length(dose) between 1 and 80 and btrim(dose) <> ''),
  dose_time time not null
);

comment on table public.medications is 'Medication of a course with its dose and daily time.';

create index medications_course_id_idx on public.medications (course_id);

-- ---------------------------------------------------------------------------
-- dose_marks: "given" marks; append-only, at most one per medication per Moscow day
-- ---------------------------------------------------------------------------
create table public.dose_marks (
  id uuid primary key default gen_random_uuid(),
  medication_id uuid not null references public.medications (id) on delete cascade,
  -- The day is counted in Moscow time, not in the server's UTC (DECISIONS.md, spec 006).
  taken_on date not null default ((now() at time zone 'Europe/Moscow')::date),
  taken_at timestamptz not null default now(),
  -- Null only after the marking user was deleted: the mark itself is kept.
  marked_by uuid default auth.uid() references public.profiles (id) on delete set null,
  constraint dose_marks_once_per_day unique (medication_id, taken_on)
);

comment on table public.dose_marks is 'Fact that a dose was given: day, exact time and who marked it. Never updated or deleted.';
