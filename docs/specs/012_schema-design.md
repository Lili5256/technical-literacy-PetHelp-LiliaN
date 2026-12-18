# 012 — Схема данных под утверждённый макет

Что: новая миграция `design_schema`: питомцы, поля приёма и рекомендаций в курсе, этапы плана, вид и заметка препарата, статус отметки «принято / пропущено», новые `create_course` и `update_course`. Плюс минимальная правка кода, чтобы текущие экраны (`/courses`, `/courses/new`, `/courses/[id]`, `/courses/[id]/edit`, `/today`) работали до вёрстки по макету.
Для кого: владелец и помощник — через будущие экраны макета (карта — `docs/specs/011_figma-map.md`, раздел 4); сейчас — через текущие экраны.
Сценарий: владелец создаёт курс текущей формой → в базе появляются питомец, курс, один этап на весь курс и препараты этого этапа → «Сегодня» показывает приёмы как раньше. Существующие курсы после миграции выглядят так же: у каждого появился свой питомец и один этап.

Дано / Когда / Тогда:
- Дано курс «Лечение Барсика» до миграции. Когда миграция выполнена. Тогда у курса есть питомец «Барсик» (`cat`) и один этап 1…N дней, все препараты в этом этапе, отметки на месте, `/courses` и `/today` показывают то же, что до миграции.
- Дано владелец на `/courses/new`. Когда сохраняет форму. Тогда создан питомец с кличкой и видом из формы, курс привязан к нему, создан один этап на весь курс.
- Дано владелец правит курс с одним этапом. Когда меняет даты. Тогда этап растягивается на новую длину курса, отметки сохраняются.
- Дано у курса больше одного этапа (появится в seed 013). Когда владелец открывает старую форму правки и сохраняет. Тогда — сообщение «Курс с этапами пока правится только через SQL: форма по макету появится позже», ничего не меняется.
- Дано пользователь other. Когда читает `pets`. Тогда видит только своих питомцев (`[]`).
- Дано helper участник курса. Когда читает питомца этого курса. Тогда видит строку; меняет её — 0 строк.
- Дано owner. Когда создаёт курс с `pet_id` не своего питомца. Тогда 403 (`42501`).
- Дано helper. Когда создаёт этап в общем курсе. Тогда 403 (`42501`).
- Дано helper. Когда отмечает приём со статусом не из списка. Тогда 400 (`23514`).
- Дано RPC получает пересекающиеся этапы, этап за концом курса, ни одного этапа или препарата, убирает этап или препарат с отметками. Тогда — свой код PH00x и русское сообщение в форме.

Чего не делать: новых экранов и стилей; правки существующих миграций; применения миграции и seed к базе (делает человек в SQL Editor); изменения `package.json`, `.env*`, `.github/`; полного seed под Рони (это 013); отмены отметки (известное ограничение остаётся).

## Принятый план — до выполнения

### Файлы

| Файл | Что |
| --- | --- |
| `supabase/migrations/<время>_design_schema.sql` | Новый, через `npx supabase migration new design_schema`. Один файл, `begin; … commit;` |
| `lib/courses/types.ts` | `Course.petId`; остальное без изменений (`petName`, `petSpecies` теперь из `pets`) |
| `lib/courses/queries.ts` | Чтение клички и вида через вложенный `pets(id, name, species)` вместо `pet_name, pet_species` |
| `app/courses/actions.ts` | Создание: питомец → `create_course` с одним этапом; правка: питомец → `update_course` с тем же этапом (подробно ниже) |
| `lib/courses/db-errors.ts` | Имена ограничений `pets_*`, `course_stages_*`, коды PH004–PH009, сообщение про курс с этапами |
| `tests/unit/course-db-errors.test.ts` | Тесты на новые коды и ограничения; старые `courses_pet_*` заменить на `pets_*` |
| `tests/unit/fixtures/courses.ts` | `petId` в фикстурах |
| `supabase/seed.sql` | Починить под новую схему: тот же «Лечение Барсика», но через питомца и этап (полная версия — 013) |
| `scripts/security-check.sh` | Шаги 6.1–6.2 под новую схему, новые шаги 9.1–9.6 (ниже) |
| `docs/security.md` | Матрица доступа (`pets`, `course_stages`, статус отметки), таблица запросов; фактические ответы — после запуска человеком |
| `docs/schema.md` | Переписать под новую схему |
| эта спецификация | «Фактическая проверка» и текст записи для DECISIONS.md |

Компоненты экранов, `components/course-form.tsx`, `lib/courses/validate-course.ts`, `lib/today/*` не меняются: форма по-прежнему отдаёт кличку, вид, название, даты и препараты.

### Миграция `design_schema` (порядок внутри одной транзакции)

**1. `pets`**
- `id uuid pk default gen_random_uuid()`, `owner_id uuid not null default auth.uid() → profiles(id) on delete cascade`, `name text not null` (`pets_name_check`: 1–40, не пустая после `btrim`), `species text not null` (`pets_species_check`: `cat`, `dog`, `other`), `breed text` (`pets_breed_check`: до 60), `birth_date date`, `sex text` (`pets_sex_check`: `male`, `female`), `created_at timestamptz not null default now()`.
- `unique (id, owner_id)` — цель составного ключа из курса (ниже). Индекс по `owner_id`.

**2. Перенос питомцев из курсов**
- `courses.pet_id uuid` (пока без `not null`).
- Для каждого курса — питомец с тем же `id`, что у курса: `insert into pets (id, owner_id, name, species) select id, owner_id, pet_name, pet_species from courses`, затем `update courses set pet_id = id`. Совпадение id — только способ сопоставить строки при переносе, дальше id независимы.
- `pet_id set not null`; внешний ключ `courses_pet_fk (pet_id, owner_id) → pets (id, owner_id)` — курс можно привязать только к питомцу своего владельца на любом пути, в том числе из SQL Editor. Индекс по `pet_id`.
- `drop column pet_name, pet_species` (их ограничения уходят вместе с ними).

**Отклонение от формулировки задачи (прошу подтвердить):** удаление питомца с курсами запрещено правилом `on delete no action`, а не `restrict`. Для прямого `delete` из `pets` результат тот же — ошибка `23503`. Разница: `restrict` проверяется сразу и ломает каскад при удалении пользователя (каскадом удаляются и его питомцы, и его курсы — порядок не гарантирован); `no action` проверяется в конце команды, когда курсы уже удалены.

**3. Новые поля `courses`** (все необязательные; ограничение — `char_length <= N`, имя `courses_<колонка>_check`):

| Колонка | Тип | Предел | Пример из макета |
| --- | --- | --- | --- |
| `visit_date` | date | — | 2026-12-08 |
| `doctor_name` | text | 100 | Гущина Елена Витальевна |
| `clinic_name` | text | 100 | Ветпрофи |
| `visit_notes` | text | 5000 | текст выписки |
| `plan_description` | text | 2000 | «Назначено амбулаторное лечение…» |
| `recommendations` | text | 3000 | основной текст рекомендаций |
| `warning_signs` | text | 1000 | красный блок «При возобновлении рвоты…» |
| `follow_up` | text | 1000 | «Контрольный осмотр назначен…» |

**4. `course_stages`**
- `id uuid pk`, `course_id uuid not null → courses(id) on delete cascade`, `day_from int not null`, `day_to int not null`, `note text` (до 500), `course_stages_days_check: 1 <= day_from and day_from <= day_to`.
- `course_stages_course_day_from_key unique (course_id, day_from) deferrable initially deferred` — отложенная проверка, чтобы `update_course` мог сдвигать этапы (например, поменять местами начала) без ложной ошибки посреди транзакции. Пересечения ловит сама функция раньше.
- `unique (id, course_id)` — цель составного ключа из `medications`.
- Перенос: каждому курсу — один этап `day_from = 1`, `day_to = end_date - start_date + 1`.

**5. `medications`**
- `stage_id uuid` → заполнить этапом своего курса → `not null`; внешний ключ `medications_stage_fk (stage_id, course_id) → course_stages (id, course_id) on delete no action`: этап только из того же курса; удалить этап, пока в нём есть препараты, нельзя — препараты с отметками не стираются каскадом. При удалении всего курса каскад проходит: и этапы, и препараты удаляются одной командой, проверка `no action` — в её конце.
- `kind text not null default 'medication'` (`medications_kind_check`: `medication`, `feeding`), `note text` (`medications_note_check`: до 200). Индекс по `stage_id`.

**6. `dose_marks.status`** — `text not null default 'taken'`, `dose_marks_status_check`: `taken`, `skipped`. Существующие отметки получают `taken`.

**7. Функции, RLS и grant** (изменение политик одобрено в задаче)
- Новые функции `security definer`, `stable`, `search_path = ''`, execute — только `authenticated`:
  - `is_pet_owner(p_pet_id)` — питомец принадлежит `auth.uid()`;
  - `can_read_pet(p_pet_id)` — владелец питомца или участник любого курса этого питомца.
- `pets`: RLS включён; select — `can_read_pet(id)`; insert — `with check (owner_id = auth.uid())`; update — владелец (`using` и `with check`); delete — владелец. Grant: `select, insert, delete`; `update (name, species, breed, birth_date, sex)` — `owner_id` не меняется.
- `courses`: `alter policy courses_insert_self_owner … with check (owner_id = auth.uid() and is_pet_owner(pet_id))`; `alter policy courses_update_owner … with check (is_course_owner(id) and is_pet_owner(pet_id))`. Grant update дополнить: `pet_id` и восемь новых полей.
- `course_stages`: RLS; select — участник (`is_course_member(course_id)`), insert / update / delete — владелец (`is_course_owner(course_id)`), как у `medications`. Grant: `select, insert, delete`; `update (day_from, day_to, note)` — `course_id` не меняется.
- `medications`: grant update дополнить `stage_id, kind, note` (переход в другой этап того же курса; чужой этап не даст составной ключ).
- `dose_marks`: grant insert — `(medication_id, status)`; политика вставки не меняется.
- `anon` — без прав на новые таблицы (`revoke all … from anon, authenticated`, затем только перечисленное).

**8. Новые `create_course` и `update_course`**
- Старые функции удаляются (`drop function create_course(text, text, text, date, date, jsonb)` и `update_course(uuid, text, text, text, date, date, jsonb)`).
- `create_course(p_pet_id uuid, p_title text, p_start_date date, p_end_date date, p_stages jsonb, p_visit_date date default null, p_doctor_name text default null, p_clinic_name text default null, p_visit_notes text default null, p_plan_description text default null, p_recommendations text default null, p_warning_signs text default null, p_follow_up text default null) returns uuid`.
- `update_course(p_course_id uuid, <те же параметры>) returns void`.
- `p_stages`: `[{"id"?: uuid, "day_from": int, "day_to": int, "note"?: text, "medications": [{"id"?: uuid, "name", "dose", "dose_time": "HH:MM", "kind"?: "medication"|"feeding", "note"?: text}]}]`.
- `security invoker` — работают RLS и column grant вызывающего, как сейчас.
- Проверки до любых записей (по входным данным):

| Код | Имя | Когда | Сообщение в форме (`db-errors.ts`) |
| --- | --- | --- | --- |
| PH001 | `medications_required` | во всех этапах вместе нет ни одного препарата | «Добавьте хотя бы один препарат» (как сейчас) |
| PH004 | `stages_required` | `p_stages` не массив или пустой | «Добавьте хотя бы один этап лечения» |
| PH005 | `stages_overlap` | два этапа пересекаются по дням; `detail` — «1–3 и 3–5» | «Этапы пересекаются по дням: …. Исправьте дни этапов» |
| PH006 | `stage_out_of_range` | `day_to` больше длины курса; `detail` — дни этапа и длина | «Этап … выходит за конец курса (… дней). Исправьте дни этапа или даты курса» |
| PH008 | `pet_not_found` | питомец не найден или не принадлежит вызывающему | «Питомец не найден или у вас нет прав. Выберите своего питомца» |

  `day_from < 1` или `day_from > day_to` ловит ограничение `course_stages_days_check` (`23514`) → «Дни этапа: начало от 1 и не позже конца».
- Только в `update_course`, после изменения курса:

| Код | Имя | Когда | Сообщение |
| --- | --- | --- | --- |
| PH003 | `course_not_found` | курс не найден или не свой | как сейчас |
| PH007 | `stage_has_marks` | убираемый этап содержит препарат с отметками, который никуда не перенесён; `detail` — «1–3» | «Нельзя удалить этап «дни …»: по его препаратам уже есть отметки приёма. Верните этап» |
| PH002 | `medication_has_marks` | убираемый препарат с отметками; `detail` — название | как сейчас |
| PH009 | `plan_item_not_found` | `id` этапа или препарата не из этого курса | «Этап или препарат не найден. Откройте курс заново» |

- Порядок `update_course`: проверки входа → `update courses` (0 строк → PH003) → PH007 → PH002 → удалить убранные препараты → по этапам: обновить или вставить этап, затем обновить или вставить его препараты (у перенесённых меняется `stage_id`) → удалить убранные этапы (препаратов в них уже нет).
- Прошлые курсы медкарты без плана (seed 013) вставляются в SQL Editor напрямую, не через RPC: требование «хотя бы один этап и препарат» — только у функций, в таблицах этапы не обязательны.

### Код (минимально)
- **Чтение** (`queries.ts`): `courses(id, title, start_date, end_date, pets(id, name, species), medications(…))`; `toCourse` берёт кличку и вид из `pets`. `Course` получает `petId`.
- **Создание** (`createCourse`): проверка формы как сейчас → `insert into pets (name, species)` и чтение `id` → `rpc("create_course", { p_pet_id, p_title, p_start_date, p_end_date, p_stages: [{ day_from: 1, day_to: <длина курса>, medications: [...] }] })`. Если RPC вернула ошибку — удалить только что созданного питомца (курсов у него нет, удаление разрешено) и показать ошибку. Если удалить не удалось — питомец остаётся без курсов; на текущих экранах он не виден. Ошибки `pets_*` показываются у полей «Кличка» и «Вид».
- **Правка** (`updateCourse`): прочитать `pet_id` и этапы курса. Больше одного этапа — сообщение формы (Дано/Когда/Тогда выше), без записей. Иначе — `update pets set name, species where id = pet_id`, затем `update_course` с `p_stages: [{ id: <тот же этап>, day_from: 1, day_to: <новая длина>, medications: [...] }]`. Две операции не атомарны: если RPC упадёт, кличка и вид питомца уже изменены. Для одного питомца на курс это безвредно — форма покажет ошибку с новыми значениями, повторное сохранение доведёт курс. Атомарно сделаем в шторке курса по макету.
- **Отметка «Дал»** (`app/today/actions.ts`) не меняется: `insert { medication_id }`, статус по умолчанию `taken`. Экран «Сегодня» пока не различает `skipped` — такие отметки появятся только из seed 013; учтём при вёрстке «Сегодня».

### `scripts/security-check.sh`
Курс по-прежнему «Лечение Барсика» (переход на Рони — 013). Дополнительно читаются `pet_id` курса. В `matches` новое правило тела `nonempty` (200 и непустой массив).

| № | Кто | Запрос | Ожидание |
| --- | --- | --- | --- |
| 6.1 | owner | `POST /pets` с пустой кличкой | 400, 23514 (было: курс с пустой кличкой — колонки больше нет) |
| 6.2 | owner | `POST /courses` со своим `pet_id`, конец раньше начала | 400, 23514 |
| 9.1 | other | `GET /pets?id=eq.<питомец Барсика>` | 200, `[]` |
| 9.2 | helper | `GET /pets?id=eq.<питомец Барсика>` | 200, непустой |
| 9.3 | helper | `PATCH /pets?id=eq.…` (та же кличка) | 200 `[]` или 401 / 403 |
| 9.4 | owner | `POST /courses` с `pet_id` случайного uuid (чужой / несуществующий питомец) | 403, 42501 (политика срабатывает раньше внешнего ключа) |
| 9.5 | helper | `POST /courses` с `pet_id` питомца owner | 403, 42501 |
| 9.6 | helper | `POST /course_stages` в курс Барсика `{day_from: 1, day_to: 1}` | 403, 42501 |
| 9.7 | helper | `POST /dose_marks` с `status: "lost"` по уже отмеченному в 7.1 препарату | 400, 23514 (check срабатывает раньше unique) |

Ни один новый шаг не меняет данные при правильных правилах; при сломанных 9.4–9.6 запись не пройдёт и по внешним ключам или unique — мусора не будет. 9.7 при отсутствии неотмеченного препарата — SKIPPED.

### Команды
```text
npx supabase migration new design_schema
npm run typecheck
npm test
npm run build
npm run test:e2e
bash -n scripts/security-check.sh        # синтаксис скрипта; сам скрипт запускает человек после миграции
```
Миграцию и seed применяет человек в SQL Editor: сначала `<время>_design_schema.sql`, затем `supabase/seed.sql`; потом `scripts/security-check.sh`.

### Проверки
- Все четыре команды npm проходят; новые unit-тесты на PH004–PH009, `pets_*`, `course_stages_days_check`.
- Перечитать миграцию: нет правок старых файлов; `begin/commit`; у новых функций `search_path = ''`; у новых таблиц RLS и `revoke` для `anon`.
- После применения человеком: `/courses`, `/courses/new`, правка и `/today` работают на Барсике; `security-check.sh` — без FAIL; ответы записываются в `docs/security.md`.

### Текст записи для DECISIONS.md (вписывает человек)
```text
## 18.12.2026 · Схема под макет: питомцы, этапы, статус отметки
Решение: питомец — таблица pets, курс ссылается на него составным ключом (pet_id, owner_id); поля приёма и рекомендаций — колонки courses; план — таблица course_stages (дни «с — по», заметка), препарат принадлежит этапу того же курса (составной ключ); отметка — status taken / skipped. Удалить питомца с курсами и этап с препаратами нельзя (on delete no action). create_course / update_course принимают этапы с препаратами; новые коды PH004–PH009.
Отклонённая альтернатива: on delete restrict (ломает каскад при удалении пользователя); исключающее ограничение на пересечение этапов (нужно расширение btree_gist) — пересечения проверяет функция.
Предложил: схему по карте макета — агент (Claude Code); поля и правила доступа — человек в задаче 012.
Исход: …
Почему: одна основная сущность (курс) и не больше 5 экранов; данные макета Рони помещаются без отдельной таблицы визитов.
Проверка: docs/specs/012_schema-design.md, scripts/security-check.sh (шаги 9.x).
```

## Фактическая проверка — после выполнения
Действия и результат (18.12.2026, агент):
- `npx supabase migration new design_schema` → `supabase/migrations/20261218092348_design_schema.sql`. Старые миграции не менялись.
- `npm run typecheck` — без ошибок.
- `npm test` — 10 файлов, 100 тестов, все прошли. Новые: PH004–PH009 (в том числе: без `detail` и с сырым текстом базы в `detail` — сообщение без подробностей и без текста базы), `pets_name_check`, `pets_species_check`, `medications_note_check`, `course_stages_days_check`, `course_stages_note_check`.
- `npm run build` — собрано, 9 маршрутов.
- `npm run test:e2e` — 2 из 2.
- `bash -n scripts/security-check.sh` — синтаксис в порядке; разбор `pet_id`, клички и правило `nonempty` проверены на образцах ответов.

**Не проверено агентом:** миграция и seed не выполнялись ни на одной базе — локального Postgres и Docker в среде нет, к рабочей базе агент не подключается. SQL перечитан вручную (сигнатуры в `grant`/`revoke`, `alter policy`, порядок каскадов при удалении курса и пользователя). Проверяет человек:
1. SQL Editor: `20261218092348_design_schema.sql`, затем `supabase/seed.sql` (для уже перенесённого Барсика seed напишет «already exists» — так и должно быть).
2. Table Editor: у каждого курса есть `pet_id` и один этап; у всех препаратов есть `stage_id`; у отметок `status = taken`.
3. Вход как owner: `/courses`, `/courses/<id>`, правка (смена дат и клички), создание нового курса, `/today` и «Дал».
4. `bash scripts/security-check.sh` — ожидается 21 шаг без FAIL; вывод — в `docs/security.md`.

Отклонения от плана (уточнения при выполнении):
- Добавлена функция `validate_course_plan(p_stages, p_start_date, p_end_date)` — общие проверки PH001, PH004–PH006 для обеих RPC; execute — только `authenticated`, к таблицам не обращается.
- `update_course` записывает все необязательные поля курса, поэтому старая форма перед вызовом читает их, а также `kind` и `note` препаратов, и передаёт без изменений — иначе правка в старой форме стирала бы данные приёма и сбрасывала кормления в препараты.
- Если правка питомца при обновлении курса затронула 0 строк (не владелец), форма сразу показывает «Курс не найден или у вас нет прав…», `update_course` не вызывается.
- При удалении курса питомец остаётся (удалить его можно будет в шторке питомца по макету).
