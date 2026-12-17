-- Create / update a course together with its medications in one transaction.
-- security invoker: the caller's RLS policies and column grants apply as for direct table access.
--
-- p_medications: jsonb array of {"id"?: uuid, "name": text, "dose": text, "dose_time": "HH:MM"}.
-- Custom errors (SQLSTATE, mapped to Russian messages in lib/courses/db-errors.ts):
--   PH001 medications_required  — no medications passed
--   PH002 medication_has_marks  — a removed medication already has dose marks (detail = its name)
--   PH003 course_not_found      — no course with this id that the caller may update

create function public.create_course(
  p_pet_name text,
  p_pet_species text,
  p_title text,
  p_start_date date,
  p_end_date date,
  p_medications jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_course_id uuid;
begin
  if jsonb_typeof(p_medications) is distinct from 'array' or jsonb_array_length(p_medications) = 0 then
    raise exception 'medications_required' using errcode = 'PH001';
  end if;

  -- owner_id defaults to auth.uid(); the on_course_created trigger adds the owner membership.
  insert into public.courses (pet_name, pet_species, title, start_date, end_date)
  values (p_pet_name, p_pet_species, p_title, p_start_date, p_end_date)
  returning id into v_course_id;

  insert into public.medications (course_id, name, dose, dose_time)
  select v_course_id, m.name, m.dose, m.dose_time
  from jsonb_to_recordset(p_medications) as m (name text, dose text, dose_time time);

  return v_course_id;
end;
$$;

create function public.update_course(
  p_course_id uuid,
  p_pet_name text,
  p_pet_species text,
  p_title text,
  p_start_date date,
  p_end_date date,
  p_medications jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_kept_ids uuid[];
  v_marked_name text;
begin
  if jsonb_typeof(p_medications) is distinct from 'array' or jsonb_array_length(p_medications) = 0 then
    raise exception 'medications_required' using errcode = 'PH001';
  end if;

  -- RLS lets only the owner update; for anyone else (or a missing course) no row is touched.
  update public.courses
  set pet_name = p_pet_name,
      pet_species = p_pet_species,
      title = p_title,
      start_date = p_start_date,
      end_date = p_end_date
  where id = p_course_id;

  if not found then
    raise exception 'course_not_found' using errcode = 'PH003';
  end if;

  select coalesce(array_agg(m.id), '{}')
  into v_kept_ids
  from jsonb_to_recordset(p_medications) as m (id uuid)
  where m.id is not null;

  -- Dose marks are never deleted (CLAUDE.md): refuse to remove a medication that has marks.
  select med.name
  into v_marked_name
  from public.medications med
  where med.course_id = p_course_id
    and med.id <> all (v_kept_ids)
    and exists (select 1 from public.dose_marks d where d.medication_id = med.id)
  limit 1;

  if v_marked_name is not null then
    raise exception 'medication_has_marks' using errcode = 'PH002', detail = v_marked_name;
  end if;

  delete from public.medications med
  where med.course_id = p_course_id
    and med.id <> all (v_kept_ids);

  update public.medications med
  set name = m.name,
      dose = m.dose,
      dose_time = m.dose_time
  from jsonb_to_recordset(p_medications) as m (id uuid, name text, dose text, dose_time time)
  where m.id is not null
    and med.id = m.id
    and med.course_id = p_course_id;

  insert into public.medications (course_id, name, dose, dose_time)
  select p_course_id, m.name, m.dose, m.dose_time
  from jsonb_to_recordset(p_medications) as m (id uuid, name text, dose text, dose_time time)
  where m.id is null;
end;
$$;

revoke execute on function public.create_course(text, text, text, date, date, jsonb) from public, anon;
revoke execute on function public.update_course(uuid, text, text, text, date, date, jsonb) from public, anon;
grant execute on function public.create_course(text, text, text, date, date, jsonb) to authenticated;
grant execute on function public.update_course(uuid, text, text, text, date, date, jsonb) to authenticated;
