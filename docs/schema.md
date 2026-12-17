# Схема данных PetHelp

Миграции: `supabase/migrations/20261217172402_create_core_schema.sql` (таблицы, триггеры), `20261217172405_rls_policies.sql` (RLS, политики, grant) и `20261217190631_course_rpc.sql` (функции создания и изменения курса). Демо-данные — `supabase/seed.sql`. Спецификация — `docs/specs/006_schema.md`. ER-диаграмма — FigJam «PetHelp — ER-диаграмма».

## Таблицы

| Таблица | Что хранит | Поля и связи |
| --- | --- | --- |
| `profiles` | Профиль пользователя — имя, которое видят другие участники курса. | `id uuid` PK → `auth.users.id` (on delete cascade); `display_name text`; `created_at timestamptz`. Строка создаётся триггером `on_auth_user_created` при регистрации. |
| `courses` — **основная** | Курс лечения одного питомца: владелец, питомец, сроки. | `id uuid` PK; `owner_id uuid` → `profiles.id` (cascade, по умолчанию `auth.uid()`); `pet_name text` 1–40; `pet_species text` ∈ `cat`, `dog`, `other`; `title text` 1–80; `start_date date`, `end_date date` (`end_date >= start_date`); `created_at timestamptz`. |
| `course_members` | Кто видит курс и в какой роли. | PK (`course_id`, `user_id`); `course_id` → `courses.id` (cascade); `user_id` → `profiles.id` (cascade); `role text` ∈ `owner`, `helper`. Владелец добавляется триггером `on_course_created`, помощник — через SQL/seed. |
| `medications` | Препарат курса: доза и время приёма. Один приём в день — одна строка (тот же препарат дважды в день — две строки). | `id uuid` PK; `course_id` → `courses.id` (cascade); `name text` 1–80; `dose text` 1–80; `dose_time time`. |
| `dose_marks` | Факт приёма «Дал»: день, точное время, кто отметил. Не меняется и не удаляется. | `id uuid` PK; `medication_id` → `medications.id` (cascade); `taken_on date` (по умолчанию — сегодня по Москве); `taken_at timestamptz` (по умолчанию `now()`); `marked_by uuid` → `profiles.id` (on delete set null, по умолчанию `auth.uid()`); unique (`medication_id`, `taken_on`) — не больше одной отметки в день. |

Связи: profiles 1—∞ courses (владелец); courses 1—∞ medications; medications 1—∞ dose_marks; profiles ∞—∞ courses через course_members.

## Доступ (RLS)

RLS включён на всех таблицах. `anon` — без прав. `authenticated` — только перечисленное:

| Таблица | Чтение | Создание | Изменение | Удаление |
| --- | --- | --- | --- | --- |
| profiles | своя строка и участники общих курсов | — (триггер) | своё `display_name` | — |
| courses | участники (и владелец сразу после вставки) | вошедший, `owner_id = auth.uid()` | владелец; `owner_id` не меняется | владелец |
| course_members | участники курса | — | — | — |
| medications | участники | владелец | владелец; `course_id` не меняется | владелец |
| dose_marks | участники | участник (owner/helper), `marked_by = auth.uid()`, `taken_on` = сегодня по Москве | — | — |

Функции-помощники (`security definer`, `search_path = ''`): `is_course_member`, `is_course_owner`, `can_mark_medication`, `shares_course_with` — читают `course_members` в обход RLS, чтобы политики не уходили в рекурсию.

## Функции для экранов (RPC)

| Функция | Что делает | Права |
| --- | --- | --- |
| `create_course(p_pet_name, p_pet_species, p_title, p_start_date, p_end_date, p_medications jsonb) → uuid` | Создаёт курс и его препараты одной транзакцией; без препаратов — ошибка `PH001`. | `security invoker` (RLS пользователя), execute — только `authenticated`. |
| `update_course(p_course_id, …, p_medications jsonb) → void` | Меняет курс; препараты с `id` правит, без `id` — добавляет, убранные удаляет. Убрать препарат с отметками нельзя (`PH002`, в `detail` — название). Чужой или несуществующий курс — `PH003`. | То же. |

`p_medications` — массив `{"id"?: uuid, "name", "dose", "dose_time": "HH:MM"}`. Ошибки переводятся в русские сообщения в `lib/courses/db-errors.ts`.

## Известные ограничения
- Ошибочную отметку приёма отменить нельзя: UPDATE/DELETE запрещены, а unique (`medication_id`, `taken_on`) не даёт добавить вторую запись. Вне масштаба курса (DECISIONS.md).
- День отметки считается по Москве (`Europe/Moscow`) для всех пользователей.
- Удаление курса владельцем удаляет каскадом его препараты и все отметки приёма (предупреждение в подтверждении; DECISIONS.md).
