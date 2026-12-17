-- PetHelp access rules: helper functions, RLS policies and explicit grants.
-- anon gets nothing; authenticated gets only the operations listed below.

-- ---------------------------------------------------------------------------
-- Helper functions. security definer: they read course_members bypassing RLS,
-- so policies that call them do not recurse into course_members policies.
-- ---------------------------------------------------------------------------
create function public.is_course_member(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.course_members cm
    where cm.course_id = p_course_id
      and cm.user_id = (select auth.uid())
  );
$$;

create function public.is_course_owner(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.course_members cm
    where cm.course_id = p_course_id
      and cm.user_id = (select auth.uid())
      and cm.role = 'owner'
  );
$$;

-- Member of the course that the medication belongs to (owner or helper).
create function public.can_mark_medication(p_medication_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.medications m
    join public.course_members cm on cm.course_id = m.course_id
    where m.id = p_medication_id
      and cm.user_id = (select auth.uid())
  );
$$;

-- True if both users are members of at least one common course.
create function public.shares_course_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.course_members mine
    join public.course_members theirs on theirs.course_id = mine.course_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id = p_user_id
  );
$$;

revoke execute on function public.is_course_member(uuid) from public, anon;
revoke execute on function public.is_course_owner(uuid) from public, anon;
revoke execute on function public.can_mark_medication(uuid) from public, anon;
revoke execute on function public.shares_course_with(uuid) from public, anon;
grant execute on function public.is_course_member(uuid) to authenticated;
grant execute on function public.is_course_owner(uuid) to authenticated;
grant execute on function public.can_mark_medication(uuid) to authenticated;
grant execute on function public.shares_course_with(uuid) to authenticated;

-- Trigger functions are not meant to be called through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.add_course_owner() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RLS on every table
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.course_members enable row level security;
alter table public.medications enable row level security;
alter table public.dose_marks enable row level security;

-- ---------------------------------------------------------------------------
-- Grants: start from nothing, then allow only what the policies cover.
-- ---------------------------------------------------------------------------
revoke all on table
  public.profiles, public.courses, public.course_members, public.medications, public.dose_marks
  from anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;

grant select, insert, delete on table public.courses to authenticated;
-- owner_id is not updatable: a course cannot be handed over to another user.
grant update (pet_name, pet_species, title, start_date, end_date) on table public.courses to authenticated;

-- Read only: owners are added by trigger, helpers via SQL/seed.
grant select on table public.course_members to authenticated;

grant select, insert, delete on table public.medications to authenticated;
-- course_id is not updatable: a medication cannot be moved to another course.
grant update (name, dose, dose_time) on table public.medications to authenticated;

-- Append-only: no update, no delete (CLAUDE.md).
-- Insert only medication_id: taken_on, taken_at and marked_by always come from defaults.
grant select on table public.dose_marks to authenticated;
grant insert (medication_id) on table public.dose_marks to authenticated;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create policy profiles_select_self_or_co_member
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or public.shares_course_with(id));

create policy profiles_update_self
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- courses
-- ---------------------------------------------------------------------------
-- owner_id check is needed for INSERT ... RETURNING: the owner membership row
-- is added by an AFTER trigger, i.e. after the returned row is checked.
create policy courses_select_member
  on public.courses for select
  to authenticated
  using (owner_id = (select auth.uid()) or public.is_course_member(id));

create policy courses_insert_self_owner
  on public.courses for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy courses_update_owner
  on public.courses for update
  to authenticated
  using (public.is_course_owner(id))
  with check (public.is_course_owner(id));

create policy courses_delete_owner
  on public.courses for delete
  to authenticated
  using (public.is_course_owner(id));

-- ---------------------------------------------------------------------------
-- course_members (no insert/update/delete policies: roles cannot be self-assigned)
-- ---------------------------------------------------------------------------
create policy course_members_select_member
  on public.course_members for select
  to authenticated
  using (public.is_course_member(course_id));

-- ---------------------------------------------------------------------------
-- medications
-- ---------------------------------------------------------------------------
create policy medications_select_member
  on public.medications for select
  to authenticated
  using (public.is_course_member(course_id));

create policy medications_insert_owner
  on public.medications for insert
  to authenticated
  with check (public.is_course_owner(course_id));

create policy medications_update_owner
  on public.medications for update
  to authenticated
  using (public.is_course_owner(course_id))
  with check (public.is_course_owner(course_id));

create policy medications_delete_owner
  on public.medications for delete
  to authenticated
  using (public.is_course_owner(course_id));

-- ---------------------------------------------------------------------------
-- dose_marks (no update/delete policies)
-- ---------------------------------------------------------------------------
create policy dose_marks_select_member
  on public.dose_marks for select
  to authenticated
  using (public.can_mark_medication(medication_id));

-- Owner or helper marks for themselves, only for today's Moscow day.
create policy dose_marks_insert_member
  on public.dose_marks for insert
  to authenticated
  with check (
    public.can_mark_medication(medication_id)
    and marked_by = (select auth.uid())
    and taken_on = (now() at time zone 'Europe/Moscow')::date
  );
