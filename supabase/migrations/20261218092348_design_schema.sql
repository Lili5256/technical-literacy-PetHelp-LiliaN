-- PetHelp schema for the approved Figma design (docs/specs/012_schema-design.md, map: 011_figma-map.md).
-- pets, visit and recommendation fields of a course, plan stages, medication kind and note,
-- dose mark status, access rules for the new tables, new create_course / update_course.
-- Existing data is moved: every course gets its own pet and one stage covering the whole course.

begin;

-- ---------------------------------------------------------------------------
-- 1. pets
-- ---------------------------------------------------------------------------
create table public.pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null,
  species text not null,
  breed text,
  birth_date date,
  sex text,
  created_at timestamptz not null default now(),
  constraint pets_name_check check (char_length(name) between 1 and 40 and btrim(name) <> ''),
  constraint pets_species_check check (species in ('cat', 'dog', 'other')),
  constraint pets_breed_check check (char_length(breed) <= 60),
  constraint pets_sex_check check (sex in ('male', 'female')),
  -- Target of the composite key from courses: a course may only use a pet of its own owner.
  constraint pets_id_owner_key unique (id, owner_id)
);

comment on table public.pets is 'Pet card: name, species, breed, birth date, sex. Courses belong to a pet.';

create index pets_owner_id_idx on public.pets (owner_id);

-- ---------------------------------------------------------------------------
-- 2. courses.pet_id: move pet_name / pet_species into pets
-- ---------------------------------------------------------------------------
alter table public.courses add column pet_id uuid;

-- One pet per existing course. The pet reuses the course id only to match rows here.
insert into public.pets (id, owner_id, name, species)
select c.id, c.owner_id, c.pet_name, c.pet_species
from public.courses c;

update public.courses set pet_id = id;

alter table public.courses alter column pet_id set not null;

-- no action (not restrict): a pet with courses cannot be deleted, but deleting a user still
-- cascades to both its pets and courses — the check runs at the end of the statement.
alter table public.courses
  add constraint courses_pet_fk foreign key (pet_id, owner_id)
  references public.pets (id, owner_id) on delete no action;

create index courses_pet_id_idx on public.courses (pet_id);

alter table public.courses drop column pet_name, drop column pet_species;

-- ---------------------------------------------------------------------------
-- 3. Visit, plan and recommendation fields of a course (all optional)
-- ---------------------------------------------------------------------------
alter table public.courses
  add column visit_date date,
  add column doctor_name text,
  add column clinic_name text,
  add column visit_notes text,
  add column plan_description text,
  add column recommendations text,
  add column warning_signs text,
  add column follow_up text,
  add constraint courses_doctor_name_check check (char_length(doctor_name) <= 100),
  add constraint courses_clinic_name_check check (char_length(clinic_name) <= 100),
  add constraint courses_visit_notes_check check (char_length(visit_notes) <= 5000),
  add constraint courses_plan_description_check check (char_length(plan_description) <= 2000),
  add constraint courses_recommendations_check check (char_length(recommendations) <= 3000),
  add constraint courses_warning_signs_check check (char_length(warning_signs) <= 1000),
  add constraint courses_follow_up_check check (char_length(follow_up) <= 1000);

comment on column public.courses.visit_date is 'Date of the vet visit (medical record card).';
comment on column public.courses.visit_notes is 'Discharge text written by the vet.';
comment on column public.courses.warning_signs is 'When to go to the vet urgently (red block of the recommendations sheet).';
comment on column public.courses.follow_up is 'Follow-up visit and tests.';

-- ---------------------------------------------------------------------------
-- 4. course_stages: plan stages, days "from — to" counted from the course start
-- ---------------------------------------------------------------------------
create table public.course_stages (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  day_from integer not null,
  day_to integer not null,
  note text,
  constraint course_stages_days_check check (day_from >= 1 and day_from <= day_to),
  constraint course_stages_note_check check (char_length(note) <= 500),
  -- Deferred: update_course may shift stages; overlaps are rejected by the function itself.
  constraint course_stages_course_day_from_key unique (course_id, day_from) deferrable initially deferred,
  -- Target of the composite key from medications: a medication stays within its course.
  constraint course_stages_id_course_key unique (id, course_id)
);

comment on table public.course_stages is 'Stage of a treatment plan: days from-to of the course and an optional note.';

-- One stage covering the whole course for every existing course.
insert into public.course_stages (course_id, day_from, day_to)
select c.id, 1, c.end_date - c.start_date + 1
from public.courses c;

-- ---------------------------------------------------------------------------
-- 5. medications: stage, kind, note
-- ---------------------------------------------------------------------------
alter table public.medications
  add column stage_id uuid,
  add column kind text not null default 'medication',
  add column note text,
  add constraint medications_kind_check check (kind in ('medication', 'feeding')),
  add constraint medications_note_check check (char_length(note) <= 200);

update public.medications m
set stage_id = s.id
from public.course_stages s
where s.course_id = m.course_id;

alter table public.medications alter column stage_id set not null;

-- no action: a stage with medications cannot be deleted, so medications with dose marks are
-- never wiped out by deleting their stage. Deleting the whole course still cascades.
alter table public.medications
  add constraint medications_stage_fk foreign key (stage_id, course_id)
  references public.course_stages (id, course_id) on delete no action;

create index medications_stage_id_idx on public.medications (stage_id);

-- ---------------------------------------------------------------------------
-- 6. dose_marks.status
-- ---------------------------------------------------------------------------
alter table public.dose_marks
  add column status text not null default 'taken',
  add constraint dose_marks_status_check check (status in ('taken', 'skipped'));

comment on column public.dose_marks.status is 'taken — given, skipped — intentionally not given. Never changed.';

-- ---------------------------------------------------------------------------
-- 7. Helper functions, RLS, grants
-- ---------------------------------------------------------------------------
create function public.is_pet_owner(p_pet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.pets p
    where p.id = p_pet_id
      and p.owner_id = (select auth.uid())
  );
$$;

-- Owner of the pet or a member (owner/helper) of any course of this pet.
create function public.can_read_pet(p_pet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.pets p
    where p.id = p_pet_id
      and p.owner_id = (select auth.uid())
  )
  or exists (
    select 1
    from public.courses c
    join public.course_members cm on cm.course_id = c.id
    where c.pet_id = p_pet_id
      and cm.user_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_pet_owner(uuid) from public, anon;
revoke execute on function public.can_read_pet(uuid) from public, anon;
grant execute on function public.is_pet_owner(uuid) to authenticated;
grant execute on function public.can_read_pet(uuid) to authenticated;

alter table public.pets enable row level security;
alter table public.course_stages enable row level security;

revoke all on table public.pets, public.course_stages from anon, authenticated;

-- pets
grant select, insert, delete on table public.pets to authenticated;
-- owner_id is not updatable: a pet cannot be handed over to another user.
grant update (name, species, breed, birth_date, sex) on table public.pets to authenticated;

create policy pets_select_owner_or_member
  on public.pets for select
  to authenticated
  using (public.can_read_pet(id));

create policy pets_insert_self_owner
  on public.pets for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy pets_update_owner
  on public.pets for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy pets_delete_owner
  on public.pets for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- courses: a course can be attached only to the caller's own pet.
alter policy courses_insert_self_owner
  on public.courses
  with check (owner_id = (select auth.uid()) and public.is_pet_owner(pet_id));

alter policy courses_update_owner
  on public.courses
  using (public.is_course_owner(id))
  with check (public.is_course_owner(id) and public.is_pet_owner(pet_id));

grant update (
  pet_id, visit_date, doctor_name, clinic_name, visit_notes,
  plan_description, recommendations, warning_signs, follow_up
) on table public.courses to authenticated;

-- course_stages: same rules as medications
grant select, insert, delete on table public.course_stages to authenticated;
-- course_id is not updatable: a stage cannot be moved to another course.
grant update (day_from, day_to, note) on table public.course_stages to authenticated;

create policy course_stages_select_member
  on public.course_stages for select
  to authenticated
  using (public.is_course_member(course_id));

create policy course_stages_insert_owner
  on public.course_stages for insert
  to authenticated
  with check (public.is_course_owner(course_id));

create policy course_stages_update_owner
  on public.course_stages for update
  to authenticated
  using (public.is_course_owner(course_id))
  with check (public.is_course_owner(course_id));

create policy course_stages_delete_owner
  on public.course_stages for delete
  to authenticated
  using (public.is_course_owner(course_id));

-- medications: may move to another stage of the same course (composite key).
grant update (stage_id, kind, note) on table public.medications to authenticated;

-- dose_marks: status is the only extra column a user may send.
grant insert (status) on table public.dose_marks to authenticated;

-- ---------------------------------------------------------------------------
-- 8. create_course / update_course with stages
-- ---------------------------------------------------------------------------
-- p_stages: jsonb array of
--   {"id"?: uuid, "day_from": int, "day_to": int, "note"?: text,
--    "medications": [{"id"?: uuid, "name", "dose", "dose_time": "HH:MM",
--                     "kind"?: "medication" | "feeding", "note"?: text}]}
-- Custom errors (SQLSTATE, mapped to Russian messages in lib/courses/db-errors.ts):
--   PH001 medications_required — no medication in any stage
--   PH002 medication_has_marks — a removed medication has dose marks (detail = its name)
--   PH003 course_not_found     — no course with this id that the caller may update
--   PH004 stages_required      — p_stages is not a non-empty array
--   PH005 stages_overlap       — two stages share a day (detail = "1–3 и 3–5")
--   PH006 stage_out_of_range   — a stage ends after the course (detail = "8–12; 10")
--   PH007 stage_has_marks      — a removed stage holds a medication with marks (detail = "1–3")
--   PH008 pet_not_found        — the pet does not exist or is not the caller's
--   PH009 plan_item_not_found  — a stage or medication id is not from this course

drop function public.create_course(text, text, text, date, date, jsonb);
drop function public.update_course(uuid, text, text, text, date, date, jsonb);

-- Checks of the plan that need no table access: stages present, medications present,
-- no overlaps, every stage within the course length.
create function public.validate_course_plan(p_stages jsonb, p_start_date date, p_end_date date)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_detail text;
  v_length integer;
begin
  if jsonb_typeof(p_stages) is distinct from 'array' or jsonb_array_length(p_stages) = 0 then
    raise exception 'stages_required' using errcode = 'PH004';
  end if;

  if not exists (
    select 1
    from jsonb_array_elements(p_stages) s
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(s -> 'medications') = 'array' then s -> 'medications' else '[]'::jsonb end
    ) m
  ) then
    raise exception 'medications_required' using errcode = 'PH001';
  end if;

  select format('%s–%s и %s–%s', a.s ->> 'day_from', a.s ->> 'day_to', b.s ->> 'day_from', b.s ->> 'day_to')
  into v_detail
  from jsonb_array_elements(p_stages) with ordinality as a (s, ord)
  join jsonb_array_elements(p_stages) with ordinality as b (s, ord) on a.ord < b.ord
  where (a.s ->> 'day_from')::integer <= (b.s ->> 'day_to')::integer
    and (b.s ->> 'day_from')::integer <= (a.s ->> 'day_to')::integer
  limit 1;

  if v_detail is not null then
    raise exception 'stages_overlap' using errcode = 'PH005', detail = v_detail;
  end if;

  -- With end < start the courses_dates_check constraint reports the error instead.
  if p_start_date is not null and p_end_date is not null and p_end_date >= p_start_date then
    v_length := p_end_date - p_start_date + 1;

    select format('%s–%s; %s', s ->> 'day_from', s ->> 'day_to', v_length)
    into v_detail
    from jsonb_array_elements(p_stages) s
    where (s ->> 'day_to')::integer > v_length
    limit 1;

    if v_detail is not null then
      raise exception 'stage_out_of_range' using errcode = 'PH006', detail = v_detail;
    end if;
  end if;
end;
$$;

-- security invoker: the caller's RLS policies and column grants apply as for direct table access.
create function public.create_course(
  p_pet_id uuid,
  p_title text,
  p_start_date date,
  p_end_date date,
  p_stages jsonb,
  p_visit_date date default null,
  p_doctor_name text default null,
  p_clinic_name text default null,
  p_visit_notes text default null,
  p_plan_description text default null,
  p_recommendations text default null,
  p_warning_signs text default null,
  p_follow_up text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_course_id uuid;
  v_stage jsonb;
  v_stage_id uuid;
begin
  perform public.validate_course_plan(p_stages, p_start_date, p_end_date);

  if p_pet_id is null or not public.is_pet_owner(p_pet_id) then
    raise exception 'pet_not_found' using errcode = 'PH008';
  end if;

  -- owner_id defaults to auth.uid(); the on_course_created trigger adds the owner membership.
  insert into public.courses (
    pet_id, title, start_date, end_date, visit_date, doctor_name, clinic_name,
    visit_notes, plan_description, recommendations, warning_signs, follow_up
  )
  values (
    p_pet_id, p_title, p_start_date, p_end_date, p_visit_date, p_doctor_name, p_clinic_name,
    p_visit_notes, p_plan_description, p_recommendations, p_warning_signs, p_follow_up
  )
  returning id into v_course_id;

  for v_stage in select value from jsonb_array_elements(p_stages)
  loop
    insert into public.course_stages (course_id, day_from, day_to, note)
    values (v_course_id, (v_stage ->> 'day_from')::integer, (v_stage ->> 'day_to')::integer, v_stage ->> 'note')
    returning id into v_stage_id;

    insert into public.medications (course_id, stage_id, name, dose, dose_time, kind, note)
    select v_course_id, v_stage_id, m.name, m.dose, m.dose_time, coalesce(m.kind, 'medication'), m.note
    from jsonb_to_recordset(coalesce(v_stage -> 'medications', '[]'::jsonb))
      as m (name text, dose text, dose_time time, kind text, note text);
  end loop;

  return v_course_id;
end;
$$;

create function public.update_course(
  p_course_id uuid,
  p_pet_id uuid,
  p_title text,
  p_start_date date,
  p_end_date date,
  p_stages jsonb,
  p_visit_date date default null,
  p_doctor_name text default null,
  p_clinic_name text default null,
  p_visit_notes text default null,
  p_plan_description text default null,
  p_recommendations text default null,
  p_warning_signs text default null,
  p_follow_up text default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_kept_stage_ids uuid[];
  v_kept_med_ids uuid[];
  v_new_stage_ids uuid[] := '{}';
  v_detail text;
  v_stage jsonb;
  v_stage_id uuid;
begin
  perform public.validate_course_plan(p_stages, p_start_date, p_end_date);

  if p_pet_id is null or not public.is_pet_owner(p_pet_id) then
    raise exception 'pet_not_found' using errcode = 'PH008';
  end if;

  -- RLS lets only the owner update; for anyone else (or a missing course) no row is touched.
  update public.courses
  set pet_id = p_pet_id,
      title = p_title,
      start_date = p_start_date,
      end_date = p_end_date,
      visit_date = p_visit_date,
      doctor_name = p_doctor_name,
      clinic_name = p_clinic_name,
      visit_notes = p_visit_notes,
      plan_description = p_plan_description,
      recommendations = p_recommendations,
      warning_signs = p_warning_signs,
      follow_up = p_follow_up
  where id = p_course_id;

  if not found then
    raise exception 'course_not_found' using errcode = 'PH003';
  end if;

  v_kept_stage_ids := array(
    select (s ->> 'id')::uuid
    from jsonb_array_elements(p_stages) s
    where s ->> 'id' is not null
  );

  v_kept_med_ids := array(
    select (m ->> 'id')::uuid
    from jsonb_array_elements(p_stages) s
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(s -> 'medications') = 'array' then s -> 'medications' else '[]'::jsonb end
    ) m
    where m ->> 'id' is not null
  );

  if exists (
    select 1 from unnest(v_kept_stage_ids) k (id)
    where not exists (
      select 1 from public.course_stages cs where cs.id = k.id and cs.course_id = p_course_id
    )
  ) or exists (
    select 1 from unnest(v_kept_med_ids) k (id)
    where not exists (
      select 1 from public.medications med where med.id = k.id and med.course_id = p_course_id
    )
  ) then
    raise exception 'plan_item_not_found' using errcode = 'PH009';
  end if;

  -- Dose marks are never deleted (CLAUDE.md): refuse to remove a stage or a medication with marks.
  select format('%s–%s', cs.day_from, cs.day_to)
  into v_detail
  from public.course_stages cs
  where cs.course_id = p_course_id
    and cs.id <> all (v_kept_stage_ids)
    and exists (
      select 1
      from public.medications med
      where med.stage_id = cs.id
        and med.id <> all (v_kept_med_ids)
        and exists (select 1 from public.dose_marks d where d.medication_id = med.id)
    )
  limit 1;

  if v_detail is not null then
    raise exception 'stage_has_marks' using errcode = 'PH007', detail = v_detail;
  end if;

  select med.name
  into v_detail
  from public.medications med
  where med.course_id = p_course_id
    and med.id <> all (v_kept_med_ids)
    and exists (select 1 from public.dose_marks d where d.medication_id = med.id)
  limit 1;

  if v_detail is not null then
    raise exception 'medication_has_marks' using errcode = 'PH002', detail = v_detail;
  end if;

  delete from public.medications med
  where med.course_id = p_course_id
    and med.id <> all (v_kept_med_ids);

  for v_stage in select value from jsonb_array_elements(p_stages)
  loop
    if v_stage ->> 'id' is null then
      insert into public.course_stages (course_id, day_from, day_to, note)
      values (p_course_id, (v_stage ->> 'day_from')::integer, (v_stage ->> 'day_to')::integer, v_stage ->> 'note')
      returning id into v_stage_id;
      v_new_stage_ids := v_new_stage_ids || v_stage_id;
    else
      v_stage_id := (v_stage ->> 'id')::uuid;
      update public.course_stages
      set day_from = (v_stage ->> 'day_from')::integer,
          day_to = (v_stage ->> 'day_to')::integer,
          note = v_stage ->> 'note'
      where id = v_stage_id
        and course_id = p_course_id;
    end if;

    -- Kept medications may move to this stage (stage_id changes within the same course).
    update public.medications med
    set stage_id = v_stage_id,
        name = m.name,
        dose = m.dose,
        dose_time = m.dose_time,
        kind = coalesce(m.kind, 'medication'),
        note = m.note
    from jsonb_to_recordset(coalesce(v_stage -> 'medications', '[]'::jsonb))
      as m (id uuid, name text, dose text, dose_time time, kind text, note text)
    where m.id is not null
      and med.id = m.id
      and med.course_id = p_course_id;

    insert into public.medications (course_id, stage_id, name, dose, dose_time, kind, note)
    select p_course_id, v_stage_id, m.name, m.dose, m.dose_time, coalesce(m.kind, 'medication'), m.note
    from jsonb_to_recordset(coalesce(v_stage -> 'medications', '[]'::jsonb))
      as m (id uuid, name text, dose text, dose_time time, kind text, note text)
    where m.id is null;
  end loop;

  -- Removed stages hold no medications any more: their medications were deleted or moved above.
  delete from public.course_stages cs
  where cs.course_id = p_course_id
    and cs.id <> all (v_kept_stage_ids || v_new_stage_ids);
end;
$$;

revoke execute on function public.validate_course_plan(jsonb, date, date) from public, anon;
revoke execute on function public.create_course(uuid, text, date, date, jsonb, date, text, text, text, text, text, text, text) from public, anon;
revoke execute on function public.update_course(uuid, uuid, text, date, date, jsonb, date, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.validate_course_plan(jsonb, date, date) to authenticated;
grant execute on function public.create_course(uuid, text, date, date, jsonb, date, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.update_course(uuid, uuid, text, date, date, jsonb, date, text, text, text, text, text, text, text) to authenticated;

commit;
