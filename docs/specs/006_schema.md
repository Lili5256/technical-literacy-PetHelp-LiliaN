# Фича: схема данных и права доступа (КТ-3, часть 1)
Что: миграции Supabase с таблицами profiles, courses (основная), course_members, medications, dose_marks; RLS на всех таблицах, функции-помощники, политики и явные grant; seed с демо-курсом; описание в docs/schema.md.
Для кого: владелец питомца (создаёт и ведёт курс) и помощник (видит курс и отмечает «Дал»); разработчик — следующий шаг подключает экраны к базе.
Сценарий: владелец регистрируется → у него появляется профиль → создаёт курс и становится его участником с ролью owner → добавляет препараты → помощник, добавленный в курс через SQL, видит курс и отмечает приём → повторно отметить тот же приём в тот же день нельзя.

Дано: пользователь регистрируется в Supabase Auth.
Когда: создаётся строка в auth.users.
Тогда: триггер создаёт строку profiles с тем же id; display_name — из метаданных или часть email до «@».

Дано: вошедший пользователь.
Когда: создаёт курс с owner_id = своему id.
Тогда: курс создан, триггер добавил его в course_members с role='owner'; курс сразу виден ему (в том числе в ответе на insert).

Дано: вошедший пользователь.
Когда: создаёт курс с чужим owner_id, или pet_name длиннее 40 символов, или pet_species не cat/dog/other, или end_date раньше start_date.
Тогда: вставка отклонена (политика или check).

Дано: помощник курса.
Когда: пытается изменить или удалить курс, добавить препарат или вставить/изменить строку course_members (в том числе назначить себе role='owner').
Тогда: отказ — нет grant и политики; роли через API не меняются.

Дано: участник курса (owner или helper).
Когда: вставляет dose_marks, передав только medication_id препарата своего курса.
Тогда: отметка создана, taken_on (сегодня по Москве), taken_at (now()) и marked_by (auth.uid()) взяты из default; вторая отметка того же препарата в тот же день отклоняется unique (medication_id, taken_on).

Дано: любой вошедший пользователь.
Когда: пытается UPDATE или DELETE в dose_marks или при вставке передаёт taken_on, taken_at или marked_by.
Тогда: отказ — UPDATE/DELETE не выданы, insert разрешён только в колонку medication_id; политика insert дополнительно проверяет marked_by = auth.uid() и taken_on = сегодня по Москве.

Дано: пользователь не участник курса.
Когда: читает courses, course_members, medications, dose_marks этого курса или профиль владельца.
Тогда: строки не возвращаются.

Дано: запрос без входа (роль anon).
Когда: любое обращение к таблицам public.
Тогда: отказ — у anon нет grant.

Дано: в auth.users есть owner@pethelp.test и helper@pethelp.test.
Когда: выполнен supabase/seed.sql.
Тогда: у owner курс «Лечение Барсика» (cat, 10 дней с сегодняшнего дня по Москве), 3 препарата — Синулокс 09:00, Мелоксидил 14:00, Синулокс 21:00; helper — участник с role='helper'. Повторный запуск ничего не дублирует; если пользователей нет — notice, без ошибки.

Решения:
- День отметки считается по Москве: default taken_on = (now() at time zone 'Europe/Moscow')::date, то же выражение в политике insert dose_marks. Иначе отметка после 00:00 по Москве (21:00 UTC) попадала бы во вчерашний день по UTC.
- В политике insert dose_marks — условие taken_on = сегодня по Москве: нельзя обойти «дважды за день», подставив другую дату.
- Insert в dose_marks выдан только на колонку medication_id (`grant insert (medication_id)`): день, время и автор отметки берутся только из default, клиент не может подставить своё время (иначе помощник увидел бы «Уже дано в 9:04» с выдуманным временем).
- Удаление пользователя: courses.owner_id и course_members.user_id — on delete cascade; dose_marks.marked_by — on delete set null (отметки остаются).
- update у courses и medications выдан только на колонки содержимого: owner_id и course_id через API не меняются.
- Известное ограничение (вне масштаба): ошибочную отметку отменить нельзя — UPDATE/DELETE запрещены, а unique (medication_id, taken_on) не даёт добавить вторую запись. Записано в DECISIONS.md.

Чего не делать: не применять миграции к базе (ни db push, ни db reset); не читать .env* и ключи; не перезаписывать supabase/config.jsonc; не ставить пакеты; не давать UPDATE/DELETE на dose_marks; не давать insert/update/delete на course_members через API; не коммитить.

## Принятый план — до выполнения
Файлы:
- `supabase/migrations/<ts>_create_core_schema.sql` — таблицы, check, индексы, триггеры handle_new_user и add_course_owner, заполнение profiles для уже зарегистрированных.
- `supabase/migrations/<ts>_rls_policies.sql` — функции-помощники, RLS, политики, revoke/grant.
- `supabase/seed.sql` — демо-курс owner + helper.
- `docs/schema.md` — таблица → что хранит → поля и связи; матрица доступа.
- `DECISIONS.md` — решение по схеме и известное ограничение.

Команды: `npx supabase migration new create_core_schema`, `npx supabase migration new rls_policies`, `npm run typecheck`, `npm test`.

Проверки:
- миграции созданы командой CLI, лежат в `supabase/migrations/`, к базе не применялись;
- в SQL: RLS включён на всех 5 таблицах; у anon нет grant; у authenticated нет update/delete на dose_marks и insert/update/delete на course_members; все security definer функции с `set search_path = ''`;
- typecheck и test зелёные (код приложения не затронут);
- SQL показан человеку целиком.

## Фактическая проверка — после выполнения
Действия и результат (17.12.2026):
- `npx supabase migration new create_core_schema` → `20261217172402_create_core_schema.sql`; `npx supabase migration new rls_policies` → `20261217172405_rls_policies.sql`. К базе не применялись (`db push`/`db reset` не запускались).
- Отклонение от плана: добавлена четвёртая функция-помощник `shares_course_with(user_id)` — для политики чтения profiles («участники общих курсов») без рекурсии через course_members.
- Проверка SQL по тексту: RLS включён на 5 таблицах; `revoke all … from anon, authenticated`, затем grant только перечисленных операций; у dose_marks только select и insert (medication_id); у course_members только select; у всех 6 функций `security definer` + `set search_path = ''`; execute функций снят с public/anon, триггерные функции недоступны через API.
- SQL не выполнялся ни на одной базе (локальных Postgres/Docker нет) — синтаксис и политики проверяются при применении в части 2.
- `npm run typecheck` — без ошибок; `npm test` — 14 тестов прошли.
- Правка после ревью человека: grant на dose_marks заменён на `grant select` + `grant insert (medication_id)` в `20261217172405_rls_policies.sql` (миграция ещё не применялась и не закоммичена, поэтому изменена на месте, а не новой миграцией). Политики не менялись.
