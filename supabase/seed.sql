-- Demo data from the Figma design (spec 013): pets Рони and Муза of owner@pethelp.test,
-- course «Лечение Рони» (3 stages, medications and feedings) with helper@pethelp.test as helper,
-- three past vet visits of Рони (medical card) and dose marks for yesterday and today.
-- other@pethelp.test stays without pets and courses (the "foreign" user of scripts/security-check.sh).
--
-- Needs the design_schema migration. Users must already exist in auth.users.
-- Run in SQL Editor: auth.uid() is empty there, so owner_id and marked_by are set explicitly.
-- Safe to run again: demo rows (fixed uuids d0000000-…) are deleted and created again,
-- dates move to the day of the run (Moscow day, as dose_marks.taken_on):
--   visit — the day before yesterday, course — from yesterday for 10 days (today is day 2 of 10).
-- Also removes the old course «Лечение Барсика» of owner and its pet (the seed before spec 013).
do $$
declare
  v_owner_id uuid;
  v_helper_id uuid;
  v_other_id uuid;
  v_email text;

  v_today date := (now() at time zone 'Europe/Moscow')::date;
  v_yesterday date := (now() at time zone 'Europe/Moscow')::date - 1;
  v_visit date := (now() at time zone 'Europe/Moscow')::date - 2;
  v_months text[] := array[
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
  ];

  -- Fixed demo ids.
  c_pet_roni constant uuid := 'd0000000-0000-4000-8000-000000000001';
  c_pet_muza constant uuid := 'd0000000-0000-4000-8000-000000000002';
  c_course constant uuid := 'd0000000-0000-4000-8000-000000000011';
  c_past_1 constant uuid := 'd0000000-0000-4000-8000-000000000012';
  c_past_2 constant uuid := 'd0000000-0000-4000-8000-000000000013';
  c_past_3 constant uuid := 'd0000000-0000-4000-8000-000000000014';
  c_stage_1 constant uuid := 'd0000000-0000-4000-8000-000000000021';
  c_stage_2 constant uuid := 'd0000000-0000-4000-8000-000000000022';
  c_stage_3 constant uuid := 'd0000000-0000-4000-8000-000000000023';

  c_food constant text := 'Royal Canin Gastrointestinal Low Fat';
  v_visit_notes text;
  v_old_pets uuid[];
begin
  -- 1. Users: stop with an error (nothing inserted) if one is missing.
  foreach v_email in array array['owner@pethelp.test', 'helper@pethelp.test', 'other@pethelp.test'] loop
    if not exists (select 1 from auth.users where email = v_email) then
      raise exception 'seed: нет пользователя % в auth.users. Создайте его в Authentication → Users и запустите seed снова', v_email;
    end if;
  end loop;
  select id into v_owner_id from auth.users where email = 'owner@pethelp.test';
  select id into v_helper_id from auth.users where email = 'helper@pethelp.test';
  select id into v_other_id from auth.users where email = 'other@pethelp.test';

  -- 2. Remove the previous demo. Stages, medications, dose marks and members go with the course (cascade).
  delete from public.courses
  where id in (c_course, c_past_1, c_past_2, c_past_3);
  delete from public.pets
  where id in (c_pet_roni, c_pet_muza);

  -- The seed before spec 013: course «Лечение Барсика» of owner and its pet (if it has no other courses).
  select coalesce(array_agg(pet_id), '{}') into v_old_pets
  from public.courses
  where owner_id = v_owner_id and title = 'Лечение Барсика';
  delete from public.courses
  where owner_id = v_owner_id and title = 'Лечение Барсика';
  delete from public.pets p
  where p.id = any(v_old_pets)
    and not exists (select 1 from public.courses c where c.pet_id = p.id);

  if exists (select 1 from public.pets where owner_id = v_other_id)
     or exists (select 1 from public.course_members where user_id = v_other_id) then
    raise notice 'seed: у other@pethelp.test есть питомцы или курсы — seed их не трогает, но проверка доступа ждёт, что их нет';
  end if;

  -- 3. Pets (cards of the home screen).
  insert into public.pets (id, owner_id, name, species, breed, birth_date, sex) values
    (c_pet_roni, v_owner_id, 'Рони', 'dog', 'Бернский зенненхунд', (v_today - interval '3 years')::date, 'male'),
    (c_pet_muza, v_owner_id, 'Муза', 'cat', 'Сиамская кошка', (v_today - interval '1 year')::date, 'female');

  -- 4. Current course. The owner is added to course_members by the on_course_created trigger.
  v_visit_notes := concat_ws(E'\n',
    'Рони, бернский зенненхунд, 3 года, 42 кг',
    format('Дата обращения: %s %s %s г.',
      extract(day from v_visit)::int, v_months[extract(month from v_visit)::int], extract(year from v_visit)::int),
    '',
    'Собака поступила с жалобами на многократную рвоту, отказ от корма и вялость. За сутки до обращения съела жирную свинину со стола.',
    '',
    'При осмотре: температура 39,2°C, умеренное обезвоживание, болезненность в краниальной части живота.',
    '',
    'В анализах крови: лейкоцитоз, повышение мочевины и креатинина, критически высокие триглицериды (4,2 ммоль/л), положительный тест cPL (350 мкг/л). На УЗИ — поджелудочная железа увеличена, гипоэхогенна, реактивные изменения в печени.',
    '',
    'Диагноз: Острый панкреатит легкой степени тяжести на фоне гиперлипидемии. Обезвоживание 5%. Преренальная азотемия.',
    '',
    'Лечение: Амбулаторное, 10 дней. Назначена строгая диета, рекомендован корм Royal Canin Gastrointestinal Low Fat, противорвотные, обезболивающие, гастропротекторы, антибиотики, гепатопротекторы.'
  );

  insert into public.courses (
    id, owner_id, pet_id, title, start_date, end_date,
    visit_date, doctor_name, clinic_name, visit_notes,
    plan_description, recommendations, warning_signs, follow_up
  ) values (
    c_course, v_owner_id, c_pet_roni, 'Лечение Рони', v_yesterday, v_yesterday + 9,
    v_visit, 'Гущина Елена Витальевна', 'Ветпрофи', v_visit_notes,
    'Назначено амбулаторное лечение сроком на 10 дней с учетом стабильного состояния пациента и возможности качественного ухода владельцем в домашних условиях.',
    'Строгое соблюдение диеты с низким содержанием жиров (менее 10% сухого вещества) минимум в течение 3-4 недель с последующим постепенным переходом на обычный рацион под контролем состояния. Категорический запрет на угощения со стола, жирные продукты, молочную продукцию. Обеспечить свободный доступ к свежей воде, контролировать потребление жидкости. Ограничить физическую нагрузку, прогулки только на поводке для отправления естественных надобностей. Ежедневный мониторинг аппетита, частоты рвоты, характера стула и общего состояния.',
    'При возобновлении рвоты, появлении крови в стуле или рвотных массах, отказе от воды более 12 часов, повышении температуры тела выше 39,5°C или резком ухудшении общего состояния необходимо немедленно обратиться в ветеринарную клинику.',
    'Контрольный осмотр назначен на 10-й день лечения для оценки динамики. Повторное биохимическое исследование крови с определением уровня триглицеридов рекомендовано через 30 дней для контроля метаболических показателей.'
  );

  insert into public.course_members (course_id, user_id, role)
  values (c_course, v_helper_id, 'helper');

  insert into public.course_stages (id, course_id, day_from, day_to, note) values
    (c_stage_1, c_course, 1, 3, null),
    (c_stage_2, c_course, 4, 6, 'При отсутствии рвоты и появлении аппетита отменить противорвотные и обезболивающие препараты.'),
    (c_stage_3, c_course, 7, 10, null);

  -- One row per dose of the day. Times not given in the design are invented (spec 013).
  insert into public.medications (id, course_id, stage_id, name, dose, dose_time, kind, note) values
    -- Days 1–3: 12 doses a day.
    ('d0000000-0000-4000-8000-000000000301', c_course, c_stage_1, 'Омепразол', '1 таблетка 20 мг', '07:00', 'medication', null),
    ('d0000000-0000-4000-8000-000000000302', c_course, c_stage_1, 'Трамадол', '1,5 мл подкожно', '07:00', 'medication', 'с интервалом 12 часов'),
    ('d0000000-0000-4000-8000-000000000303', c_course, c_stage_1, 'Маропитант', '4,2 мл подкожно', '07:30', 'medication', null),
    ('d0000000-0000-4000-8000-000000000304', c_course, c_stage_1, 'Амоксициллин', '250 мг перорально', '08:00', 'medication', 'с едой'),
    ('d0000000-0000-4000-8000-000000000305', c_course, c_stage_1, c_food, '50 гр', '08:00', 'feeding', null),
    ('d0000000-0000-4000-8000-000000000306', c_course, c_stage_1, c_food, '50 гр', '12:00', 'feeding', null),
    ('d0000000-0000-4000-8000-000000000307', c_course, c_stage_1, c_food, '50 гр', '16:00', 'feeding', null),
    ('d0000000-0000-4000-8000-000000000308', c_course, c_stage_1, 'Трамадол', '1,5 мл подкожно', '19:00', 'medication', 'с интервалом 12 часов'),
    ('d0000000-0000-4000-8000-000000000309', c_course, c_stage_1, c_food, '50 гр', '19:30', 'feeding', null),
    ('d0000000-0000-4000-8000-000000000310', c_course, c_stage_1, 'Амоксициллин', '250 мг перорально', '20:00', 'medication', 'с едой'),
    ('d0000000-0000-4000-8000-000000000311', c_course, c_stage_1, c_food, '50 гр', '22:00', 'feeding', null),
    ('d0000000-0000-4000-8000-000000000312', c_course, c_stage_1, c_food, '50 гр', '23:30', 'feeding', null),
    -- Days 4–6: 9 doses a day.
    ('d0000000-0000-4000-8000-000000000321', c_course, c_stage_2, 'Адеметионин', '400 мг перорально', '06:30', 'medication', 'натощак'),
    ('d0000000-0000-4000-8000-000000000322', c_course, c_stage_2, 'Омепразол', '1 таблетка 20 мг', '07:00', 'medication', null),
    ('d0000000-0000-4000-8000-000000000323', c_course, c_stage_2, 'Амоксициллин', '250 мг перорально', '08:00', 'medication', 'с едой'),
    ('d0000000-0000-4000-8000-000000000324', c_course, c_stage_2, c_food, '100 гр', '08:00', 'feeding', null),
    ('d0000000-0000-4000-8000-000000000325', c_course, c_stage_2, c_food, '100 гр', '12:00', 'feeding', null),
    ('d0000000-0000-4000-8000-000000000326', c_course, c_stage_2, c_food, '100 гр', '16:00', 'feeding', null),
    ('d0000000-0000-4000-8000-000000000327', c_course, c_stage_2, c_food, '100 гр', '19:30', 'feeding', null),
    ('d0000000-0000-4000-8000-000000000328', c_course, c_stage_2, 'Амоксициллин', '250 мг перорально', '20:00', 'medication', 'с едой'),
    ('d0000000-0000-4000-8000-000000000329', c_course, c_stage_2, c_food, '100 гр', '22:00', 'feeding', null),
    -- Days 7–10: 6 doses a day.
    ('d0000000-0000-4000-8000-000000000331', c_course, c_stage_3, 'Адеметионин', '400 мг перорально', '06:30', 'medication', 'натощак'),
    ('d0000000-0000-4000-8000-000000000332', c_course, c_stage_3, 'Омепразол', '1 таблетка 20 мг', '07:00', 'medication', null),
    ('d0000000-0000-4000-8000-000000000333', c_course, c_stage_3, 'FortiFlora', '1 пакетик', '08:00', 'medication', 'в корм'),
    ('d0000000-0000-4000-8000-000000000334', c_course, c_stage_3, c_food, '150 гр', '08:00', 'feeding', null),
    ('d0000000-0000-4000-8000-000000000335', c_course, c_stage_3, c_food, '150 гр', '14:00', 'feeding', null),
    ('d0000000-0000-4000-8000-000000000336', c_course, c_stage_3, c_food, '150 гр', '20:00', 'feeding', null);

  -- 5. Past visits of the medical card: finished one-day courses without a plan
  -- (stages are required only by create_course/update_course). Dates as in the design.
  insert into public.courses (id, owner_id, pet_id, title, start_date, end_date, visit_date, visit_notes) values
    (c_past_1, v_owner_id, c_pet_roni, 'Приём у ветеринара', '2025-09-28', '2025-09-28', '2025-09-28', 'Текст выписки не внесён.'),
    (c_past_2, v_owner_id, c_pet_roni, 'Приём у ветеринара', '2025-06-15', '2025-06-15', '2025-06-15', 'Текст выписки не внесён.'),
    (c_past_3, v_owner_id, c_pet_roni, 'Приём у ветеринара', '2024-05-24', '2024-05-24', '2024-05-24', 'Текст выписки не внесён.');

  -- 6. Dose marks (taken_at — 4 minutes after the dose, Moscow time).
  -- Yesterday (day 1): every dose of days 1–3; helper marked 12:00 and 16:00; the last feeding was skipped.
  insert into public.dose_marks (medication_id, status, taken_on, taken_at, marked_by)
  select m.id,
         case when m.dose_time = time '23:30' then 'skipped' else 'taken' end,
         v_yesterday,
         ((v_yesterday + m.dose_time) + interval '4 minutes') at time zone 'Europe/Moscow',
         case when m.dose_time in (time '12:00', time '16:00') then v_helper_id else v_owner_id end
  from public.medications m
  where m.stage_id = c_stage_1;

  -- Today (day 2): the first three doses — Омепразол 07:00 and Трамадол 07:00 by owner, Маропитант 07:30 by helper.
  -- taken_at is never in the future, even when the seed runs before 07:04.
  insert into public.dose_marks (medication_id, status, taken_on, taken_at, marked_by)
  select m.id,
         'taken',
         v_today,
         least(now(), ((v_today + m.dose_time) + interval '4 minutes') at time zone 'Europe/Moscow'),
         case when m.name = 'Маропитант' then v_helper_id else v_owner_id end
  from public.medications m
  where m.id in (
    'd0000000-0000-4000-8000-000000000301',
    'd0000000-0000-4000-8000-000000000302',
    'd0000000-0000-4000-8000-000000000303'
  );

  raise notice 'seed: Рони и Муза, курс «Лечение Рони» % – % (сегодня день 2 из 10), 3 прошлых приёма, отметки за % и %',
    v_yesterday, v_yesterday + 9, v_yesterday, v_today;
end;
$$;
