-- Demo data: one course of owner@pethelp.test with helper@pethelp.test as helper.
-- Users must already exist in auth.users (create them in Supabase Auth first).
-- Safe to run again: does nothing if the course already exists.
do $$
declare
  v_owner_id uuid;
  v_helper_id uuid;
  v_course_id uuid;
begin
  select id into v_owner_id from auth.users where email = 'owner@pethelp.test';
  select id into v_helper_id from auth.users where email = 'helper@pethelp.test';

  if v_owner_id is null or v_helper_id is null then
    raise notice 'seed skipped: owner@pethelp.test or helper@pethelp.test not found in auth.users';
    return;
  end if;

  if exists (
    select 1 from public.courses where owner_id = v_owner_id and title = 'Лечение Барсика'
  ) then
    raise notice 'seed skipped: course «Лечение Барсика» already exists';
    return;
  end if;

  -- The owner is added to course_members by the on_course_created trigger.
  insert into public.courses (owner_id, pet_name, pet_species, title, start_date, end_date)
  -- 10-day course starting today (Moscow day, as in dose_marks).
  values (
    v_owner_id, 'Барсик', 'cat', 'Лечение Барсика',
    (now() at time zone 'Europe/Moscow')::date,
    (now() at time zone 'Europe/Moscow')::date + 9
  )
  returning id into v_course_id;

  insert into public.medications (course_id, name, dose, dose_time) values
    (v_course_id, 'Синулокс', '250 мг, 1 таблетка', '09:00'),
    (v_course_id, 'Мелоксидил', '0,5 мл', '14:00'),
    (v_course_id, 'Синулокс', '250 мг, 1 таблетка', '21:00');

  insert into public.course_members (course_id, user_id, role)
  values (v_course_id, v_helper_id, 'helper');

  raise notice 'seed: course % created', v_course_id;
end;
$$;
