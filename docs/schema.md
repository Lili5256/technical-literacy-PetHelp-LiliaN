# Схема данных PetHelp

Миграции (применяются по порядку времени в имени):
- `supabase/migrations/20261217172402_create_core_schema.sql` — таблицы и триггеры;
- `20261217172405_rls_policies.sql` — RLS, политики, grant;
- `20261217190631_course_rpc.sql` — первые функции создания и изменения курса (заменены в `design_schema`);
- `20261218092348_design_schema.sql` — питомцы, поля приёма и рекомендаций, этапы плана, вид и заметка препарата, статус отметки, новые `create_course` / `update_course` (спецификация 012, карта макета — `docs/specs/011_figma-map.md`).

Демо-данные — `supabase/seed.sql`. Спецификации — `docs/specs/006_schema.md`, `docs/specs/012_schema-design.md`. ER-диаграмма — FigJam «PetHelp — ER-диаграмма» (нарисована до 012: без `pets` и `course_stages`).

## Таблицы

| Таблица | Что хранит | Поля и связи |
| --- | --- | --- |
| `profiles` | Профиль пользователя — имя, которое видят другие участники курса. | `id uuid` PK → `auth.users.id` (on delete cascade); `display_name text`; `created_at timestamptz`. Строка создаётся триггером `on_auth_user_created` при регистрации. |
| `pets` | Питомец — карточка, к которой привязаны курсы. | `id uuid` PK; `owner_id uuid` → `profiles.id` (cascade, по умолчанию `auth.uid()`); `name text` 1–40; `species text` ∈ `cat`, `dog`, `other`; `breed text` до 60, необязательно; `birth_date date`, необязательно (возраст вычисляется); `sex text` ∈ `male`, `female`, необязательно; `created_at timestamptz`; unique (`id`, `owner_id`). Вместо фото — буква клички (DECISIONS). |
| `courses` — **основная** | Курс лечения питомца: владелец, питомец, сроки, данные приёма у врача, описание плана, рекомендации. | `id uuid` PK; `owner_id uuid` → `profiles.id` (cascade, по умолчанию `auth.uid()`); `pet_id uuid` — (`pet_id`, `owner_id`) → `pets (id, owner_id)` (on delete no action: питомца с курсами удалить нельзя; курс — только на питомца своего владельца); `title text` 1–80; `start_date date`, `end_date date` (`end_date >= start_date`); необязательные: `visit_date date`, `doctor_name` до 100, `clinic_name` до 100, `visit_notes` (текст выписки) до 5000, `plan_description` до 2000, `recommendations` до 3000, `warning_signs` («когда срочно к врачу») до 1000, `follow_up` (контрольный осмотр) до 1000; `created_at timestamptz`. |
| `course_members` | Кто видит курс и в какой роли. | PK (`course_id`, `user_id`); `course_id` → `courses.id` (cascade); `user_id` → `profiles.id` (cascade); `role text` ∈ `owner`, `helper`. Владелец добавляется триггером `on_course_created`, помощник — через SQL/seed. |
| `course_stages` | Этап плана: дни курса «с — по» и заметка. | `id uuid` PK; `course_id` → `courses.id` (cascade); `day_from int`, `day_to int` (`1 <= day_from <= day_to`); `note text` до 500, необязательно; unique (`course_id`, `day_from`) — проверка в конце транзакции; unique (`id`, `course_id`). Даты этапа вычисляются: `start_date + day − 1`. |
| `medications` | Препарат или кормление этапа: доза и время. Один приём в день — одна строка (тот же препарат дважды в день — две строки). | `id uuid` PK; `course_id` → `courses.id` (cascade); `stage_id uuid` — (`stage_id`, `course_id`) → `course_stages (id, course_id)` (on delete no action: этап только своего курса, этап с препаратами не удалить); `name text` 1–80; `dose text` 1–80; `dose_time time`; `kind text` ∈ `medication`, `feeding` (по умолчанию `medication`); `note text` до 200, необязательно («натощак», «с интервалом 12 часов»). |
| `dose_marks` | Отметка приёма: принято или пропущено, день, точное время, кто отметил. Не меняется и не удаляется. | `id uuid` PK; `medication_id` → `medications.id` (cascade); `status text` ∈ `taken`, `skipped` (по умолчанию `taken`); `taken_on date` (по умолчанию — сегодня по Москве; для пропуска — тоже день отметки); `taken_at timestamptz` (по умолчанию `now()`); `marked_by uuid` → `profiles.id` (on delete set null, по умолчанию `auth.uid()`); unique (`medication_id`, `taken_on`) — не больше одной отметки в день. |

Связи: profiles 1—∞ pets; pets 1—∞ courses; profiles 1—∞ courses (владелец); courses 1—∞ course_stages 1—∞ medications; medications 1—∞ dose_marks; profiles ∞—∞ courses через course_members.

Завершённый курс медкарты — вычисляется: `end_date` раньше сегодняшнего дня по Москве; медкарта — курсы питомца по `visit_date`. Отдельного статуса курса нет.

## Доступ (RLS)

RLS включён на всех таблицах. `anon` — без прав. `authenticated` — только перечисленное:

| Таблица | Чтение | Создание | Изменение | Удаление |
| --- | --- | --- | --- | --- |
| profiles | своя строка и участники общих курсов | — (триггер) | своё `display_name` | — |
| pets | владелец и участники курсов этого питомца | вошедший, `owner_id = auth.uid()` | владелец; `owner_id` не меняется | владелец (если нет курсов) |
| courses | участники (и владелец сразу после вставки) | вошедший, `owner_id = auth.uid()`, питомец свой | владелец; `owner_id` не меняется; `pet_id` — только свой питомец | владелец |
| course_members | участники курса | — | — | — |
| course_stages | участники | владелец | владелец; `course_id` не меняется | владелец |
| medications | участники | владелец | владелец; `course_id` не меняется | владелец |
| dose_marks | участники | участник (owner/helper): только `medication_id` и `status`, `marked_by = auth.uid()`, `taken_on` = сегодня по Москве | — | — |

Функции-помощники (`security definer`, `search_path = ''`): `is_course_member`, `is_course_owner`, `can_mark_medication`, `shares_course_with`, `is_pet_owner`, `can_read_pet` — читают таблицы в обход RLS, чтобы политики не уходили в рекурсию.

## Функции для экранов (RPC)

| Функция | Что делает | Права |
| --- | --- | --- |
| `create_course(p_pet_id, p_title, p_start_date, p_end_date, p_stages jsonb, p_visit_date?, p_doctor_name?, p_clinic_name?, p_visit_notes?, p_plan_description?, p_recommendations?, p_warning_signs?, p_follow_up?) → uuid` | Создаёт курс, этапы и препараты одной транзакцией. | `security invoker` (RLS пользователя), execute — только `authenticated`. |
| `update_course(p_course_id, <те же параметры>) → void` | Меняет курс. Этапы и препараты с `id` правит (препарат может перейти в другой этап), без `id` — добавляет, убранные удаляет. Необязательные поля, не переданные в вызове, становятся пустыми. | То же. |
| `validate_course_plan(p_stages, p_start_date, p_end_date) → void` | Проверки плана без обращения к таблицам; вызывается обеими функциями. | execute — только `authenticated`. |

`p_stages` — массив `{"id"?: uuid, "day_from": int, "day_to": int, "note"?: text, "medications": [{"id"?: uuid, "name", "dose", "dose_time": "HH:MM", "kind"?: "medication" | "feeding", "note"?: text}]}`.

Коды ошибок (переводятся в русские сообщения в `lib/courses/db-errors.ts`):

| Код | Когда |
| --- | --- |
| `PH001` | ни в одном этапе нет препаратов |
| `PH002` | убираемый препарат уже с отметками (`detail` — название) |
| `PH003` | курс не найден или не свой (`update_course`) |
| `PH004` | нет этапов |
| `PH005` | этапы пересекаются по дням (`detail` — «1–3 и 3–5») |
| `PH006` | этап заканчивается после конца курса (`detail` — «8–12; 10») |
| `PH007` | убираемый этап содержит препарат с отметками (`detail` — «1–3») |
| `PH008` | питомец не найден или не свой |
| `PH009` | `id` этапа или препарата не из этого курса |

Требование «хотя бы один этап и препарат» — только у функций: прошлые курсы медкарты без плана можно вставить напрямую (seed).

Текущая форма курса (`/courses/new`, `/courses/[id]/edit`) создаёт питомца для каждого нового курса и передаёт один этап на весь курс; курс с несколькими этапами старая форма не правит (спецификация 012).

## Известные ограничения
- Ошибочную отметку приёма отменить нельзя: UPDATE/DELETE запрещены, а unique (`medication_id`, `taken_on`) не даёт добавить вторую запись. Вне масштаба курса (DECISIONS.md).
- День отметки считается по Москве (`Europe/Moscow`) для всех пользователей.
- Удаление курса владельцем удаляет каскадом его этапы, препараты и все отметки приёма (предупреждение в подтверждении; DECISIONS.md). Питомец при этом остаётся.
- Пересечение этапов и выход за длину курса проверяют функции, а не ограничения таблицы: прямой `PATCH` дат курса или этапа владельцем может оставить план некорректным.
- Экран «Сегодня» до вёрстки по макету не отличает `skipped` от `taken`.
