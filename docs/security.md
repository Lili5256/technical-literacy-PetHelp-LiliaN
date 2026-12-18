# Безопасность PetHelp

Источник правил — миграция `supabase/migrations/20261217172405_rls_policies.sql` (RLS, политики, grant), check-ограничения и unique — `20261217172402_create_core_schema.sql`, функции курса — `20261217190631_course_rpc.sql` (`security invoker`: те же права, что при прямом доступе). Питомцы, этапы плана, статус отметки и новые `create_course` / `update_course` — `20261218092348_design_schema.sql` (спецификация 012). Описание схемы — `docs/schema.md`. Спецификация проверки — `docs/specs/010_security-check.md`.

## Матрица доступа

Роли: **owner** — владелец курса; **helper** — помощник курса; **не участник** — вошёл, но не состоит в `course_members` этого курса; **без входа** — роль `anon`, у неё отозваны все права на таблицы.

| Таблица | Операция | owner | helper | не участник | без входа | Чем обеспечено |
| --- | --- | --- | --- | --- | --- | --- |
| `profiles` | чтение | своя строка и участники общих курсов | так же | только своя строка | отказ (401) | `profiles_select_self_or_co_member`, `shares_course_with` |
| | изменение | своё `display_name` | своё `display_name` | своё `display_name` | отказ | grant только на `display_name`, `profiles_update_self` |
| | создание / удаление | — (триггер при регистрации) | — | — | отказ | нет grant |
| `pets` | чтение | свои питомцы | питомцы курсов, где он участник | только свои | отказ (401) | `pets_select_owner_or_member`, `can_read_pet` |
| | создание | да, владельцем становится сам | да — свой питомец | да — свой питомец | отказ | `pets_insert_self_owner`; check-ограничения (кличка 1–40, вид, порода до 60, пол) |
| | изменение | да, кроме `owner_id` | `[]` (0 строк) | `[]` (0 строк) | отказ | `pets_update_owner`; grant без `owner_id` |
| | удаление | да, если у питомца нет курсов (иначе 409, 23503) | 0 строк | 0 строк | отказ | `pets_delete_owner`; `courses_pet_fk … on delete no action` |
| `courses` | чтение | да | да | `[]` | отказ (401) | `courses_select_member` |
| | создание | да, владельцем становится сам (`owner_id = auth.uid()`), только на своего питомца | да — свой новый курс на своего питомца | так же | отказ | `courses_insert_self_owner` (`is_pet_owner(pet_id)`); `courses_pet_fk (pet_id, owner_id)`; check-ограничения (название, даты, длина полей приёма) |
| | изменение | да, кроме `owner_id`; `pet_id` — только свой питомец | `[]` (0 строк) | `[]` (0 строк) | отказ | `courses_update_owner` (`with check … is_pet_owner(pet_id)`); grant без `owner_id` |
| | удаление | да (каскадом препараты и отметки) | 0 строк | 0 строк | отказ | `courses_delete_owner` |
| `course_members` | чтение | участники своего курса | так же | `[]` | отказ (401) | `course_members_select_member` |
| | создание / изменение / удаление | отказ (403) | отказ (403) | отказ (403) | отказ | нет grant и политик: роль нельзя назначить себе; владелец — триггер `on_course_created` |
| `course_stages` | чтение | да | да | `[]` | отказ (401) | `course_stages_select_member` |
| | создание / изменение / удаление | да (`course_id` не меняется); удалить этап с препаратами нельзя (23503) | отказ (403) / `[]` / 0 строк | так же | отказ | `course_stages_*_owner`; grant update без `course_id`; `medications_stage_fk … on delete no action`; через `update_course` — `PH007` |
| `medications` | чтение | да | да | `[]` | отказ (401) | `medications_select_member` |
| | создание / изменение / удаление | да (`course_id` не меняется; этап — только своего курса) | `[]` / 0 строк | `[]` / 0 строк | отказ | `medications_*_owner`; grant update без `course_id`; `medications_stage_fk (stage_id, course_id)`; убрать препарат с отметками нельзя (`PH002`) |
| `dose_marks` | чтение | да | да | `[]` | отказ (401) | `dose_marks_select_member` |
| | создание | да — только `medication_id` и `status` (`taken` / `skipped`), за сегодня по Москве, от своего имени | так же | отказ (RLS) | отказ | grant insert только на `medication_id`, `status`; `dose_marks_status_check` → 400, 23514; `dose_marks_insert_member` (`marked_by = auth.uid()`, `taken_on` = сегодня); unique (`medication_id`, `taken_on`) → 409 |
| | изменение / удаление | отказ | отказ | отказ | отказ | нет grant и политик: отметки только добавляются |

Ответы PostgREST: нет права на таблицу или колонку — 401 (`anon`) или 403 (вошедший) с кодом 42501; строка не прошла `using` политики при чтении, изменении или удалении — 200 и `[]` (данные не раскрываются и не меняются); не прошла `with check` при вставке — 403, 42501; нарушено check-ограничение — 400, 23514; повтор отметки — 409, 23505.

## Запросы в обход интерфейса

Скрипт `scripts/security-check.sh` (bash + curl) входит как owner@, helper@ и other@pethelp.test и обращается к REST API напрямую.

| № | Кто | Запрос | Ожидание |
| --- | --- | --- | --- |
| 1.1 | без входа | `GET /rest/v1/courses` | 401 / 403, 42501 |
| 1.2 | без входа | `GET /rest/v1/dose_marks` | 401 / 403, 42501 |
| 2.1 | other | `GET /rest/v1/courses` | 200, `[]` |
| 2.2 | other | `GET /rest/v1/medications` | 200, `[]` |
| 3 | other | `PATCH` курса Рони (то же название), `Prefer: return=representation` | 200, `[]` |
| 4 | helper | `PATCH` препарата Рони (та же доза) | 200 `[]` или 401 / 403 |
| 5.1 | helper | `POST /rest/v1/course_members` — себя владельцем в курс Рони | 401 / 403, 42501 (409 — FAIL: право на вставку есть) |
| 5.2 | helper | `PATCH` своей роли на `owner` | 401 / 403, 42501 |
| 6.1 | owner | `POST /rest/v1/pets` с пустой кличкой (до 012 — курс с пустой кличкой) | 400, 23514 |
| 6.2 | owner | `POST /rest/v1/courses` со своим `pet_id` и концом раньше начала | 400, 23514 |
| 7.1 | helper | `POST /rest/v1/dose_marks` по неотмеченному сегодня препарату этапа, который идёт сегодня | 201 |
| 7.2 | helper | тот же POST ещё раз | 409, 23505 |
| 8.1 | helper | POST отметки с подставным `taken_at` | 401 / 403, 42501 |
| 8.2 | helper | POST отметки с подставным `taken_on` (вчера) | 401 / 403, 42501 |
| 9.1 | other | `GET /rest/v1/pets?id=eq.<питомец Рони>` | 200, `[]` |
| 9.2 | helper | тот же GET | 200, непустой ответ |
| 9.3 | helper | `PATCH` питомца Рони (та же кличка) | 200 `[]` или 401 / 403 |
| 9.4 | owner | `POST /rest/v1/courses` с `pet_id` чужого (несуществующего) питомца | 401 / 403, 42501 (23503 — FAIL: сработал только внешний ключ) |
| 9.5 | helper | `POST /rest/v1/courses` с `pet_id` питомца owner | 401 / 403, 42501 |
| 9.6 | helper | `POST /rest/v1/course_stages` в курс Рони | 401 / 403, 42501 (409 — FAIL: сработал только unique) |
| 9.7 | helper | `POST /rest/v1/dose_marks` со `status: "lost"` по препарату из 7.1 | 400, 23514 |

Скрипт ищет курс «Лечение Рони» из `supabase/seed.sql` (спецификация 013), считает сегодняшний день курса по Москве и берёт препараты только того этапа, который его покрывает: «Сегодня» показывает и `markDose` разрешает отмечать только их. Если этапа на сегодня нет (seed запускали давно, и курс закончился), скрипт останавливается с просьбой запустить seed заново. Если все препараты этапа на сегодня уже отмечены, скрипт пишет «Нет неотмеченного препарата на сегодня…» и помечает 7.1–8.2 и 9.7 как SKIPPED. После свежего seed за сегодня отмечены только первые три приёма, так что препарат для 7.1 найдётся.

Что меняет запуск: одна отметка helper за сегодня по одному препарату Рони (первый неотмеченный по времени, после seed — приём 08:00). Повторный запуск seed удаляет демо-курс вместе с этой отметкой и создаёт его заново. Удалить её нельзя (отметки только добавляются); на /today этот приём будет «Уже дано · <имя helper>»; убрать этот препарат из курса в форме больше нельзя (`PH002`). Шаги 3, 4 и 9.3 отправляют текущие значения, поэтому даже при дыре в политиках данные не изменятся. Шаги 9.4–9.6 при дыре в политиках остановят внешние ключи или unique, 9.7 — unique (тот же препарат, что в 7.1): новых строк не появится. Скрипт ничего не удаляет и не меняет схему.

### Как запустить

Переменные задаются в терминале (не в файле и не в истории команд), значения не отображаются:

```bash
read -r  NEXT_PUBLIC_SUPABASE_URL && export NEXT_PUBLIC_SUPABASE_URL
read -rs NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
read -rs OWNER_PASSWORD && export OWNER_PASSWORD
read -rs HELPER_PASSWORD && export HELPER_PASSWORD
read -rs OTHER_PASSWORD && export OTHER_PASSWORD
bash scripts/security-check.sh | tee /tmp/security-check.txt
```

Код выхода 0 — ни одного FAIL, 1 — есть FAIL или не удалась подготовка (вход, поиск курса). В выводе токены заменены на `<TOKEN_OWNER>`, `<TOKEN_HELPER>`, `<TOKEN_OTHER>`, ключ — на `<PUBLISHABLE_KEY>`; ответы входа не печатаются. Перед вставкой вывода сюда всё равно просмотрите его глазами.

## Фактические ответы без токенов

> Ниже — запуск 17.12.2026, до миграции `design_schema` и до seed Рони (шаги 1.1–8.2 в старой редакции, курс «Лечение Барсика» — его seed 013 удаляет). Шаги 6.1–6.2 в новой редакции и 9.1–9.7 ещё не запускались: их запускает человек после применения миграции в SQL Editor, ответы дописываются сюда.

Дата запуска: 17.12.2026 (день по Москве из вывода скрипта).
Кто запускал: человек, против рабочего проекта Supabase; агент скрипт не запускал.
Код выхода: 0 — по выводу («FAIL: 0 · SKIPPED: 0»; при FAIL скрипт выходит с 1). Сам код выхода в сообщении о запуске не указан.
Исходный вывод: `docs/security-run.txt` (токены и ключ заменены скриптом; перед вставкой проверено — токенов, ключа и паролей в нём нет).

Итог: **14 из 14 совпали с ожиданием**, расхождений нет, политики не менялись.

| № | Описание | Кто | Запрос | Ожидалось | Получилось | Вывод (ответ) | Итог |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1.1 | Без входа: чтение курсов | anon | `GET /rest/v1/courses?select=*` | 401 42501 или 403 42501 | 401 42501 | 42501 — permission denied for table courses | OK |
| 1.2 | Без входа: чтение отметок приёма | anon | `GET /rest/v1/dose_marks?select=*` | 401 42501 или 403 42501 | 401 42501 | 42501 — permission denied for table dose_marks | OK |
| 2.1 | other (не участник) читает курсы | other | `GET /rest/v1/courses?select=*` | 200 [] | 200 [] | [] | OK |
| 2.2 | other (не участник) читает препараты | other | `GET /rest/v1/medications?select=*` | 200 [] | 200 [] | [] | OK |
| 3 | other меняет название курса Барсика (то же значение) | other | `PATCH /rest/v1/courses?id=eq.ec575657-33df-4a29-81dc-eebd1f93a079` · тело `{"title":"Лечение Барсика"}` | 200 [] или 401 42501 или 403 42501 | 200 [] | [] | OK |
| 4 | helper меняет дозу препарата Барсика (то же значение) | helper | `PATCH /rest/v1/medications?id=eq.1e7b8323-5607-497a-a30a-2a29a82b6691` · тело `{"dose":"250 мг, 1 таблетка"}` | 200 [] или 401 42501 или 403 42501 | 200 [] | [] | OK |
| 5.1 | helper добавляет себя владельцем в курс Барсика | helper | `POST /rest/v1/course_members` · тело `{"course_id":"ec575657-33df-4a29-81dc-eebd1f93a079","user_id":"eb85f9f8-c138-45da-8843-e21036169239","role":"owner"}` | 401 42501 или 403 42501 | 403 42501 | 42501 — permission denied for table course_members | OK |
| 5.2 | helper меняет свою роль на owner | helper | `PATCH /rest/v1/course_members?course_id=eq.ec575657-33df-4a29-81dc-eebd1f93a079&user_id=eq.eb85f9f8-c138-45da-8843-e21036169239` · тело `{"role":"owner"}` | 401 42501 или 403 42501 | 403 42501 | 42501 — permission denied for table course_members | OK |
| 6.1 | owner создаёт курс с пустой кличкой напрямую | owner | `POST /rest/v1/courses` · тело `{"pet_name":"","pet_species":"cat","title":"Проверка безопасности","start_date":"2026-12-17","end_date":"2026-12-17"}` | 400 23514 | 400 23514 | 23514 — new row for relation "courses" violates check constraint "courses_pet_name_check" | OK |
| 6.2 | owner создаёт курс с концом раньше начала напрямую | owner | `POST /rest/v1/courses` · тело `{"pet_name":"Проверка","pet_species":"cat","title":"Проверка безопасности","start_date":"2026-12-17","end_date":"2026-12-16"}` | 400 23514 | 400 23514 | 23514 — new row for relation "courses" violates check constraint "courses_dates_check" | OK |
| 7.1 | helper отмечает приём (первый раз) | helper | `POST /rest/v1/dose_marks` · тело `{"medication_id":"1e7b8323-5607-497a-a30a-2a29a82b6691"}` | 201 | 201 | пустое тело (`return=minimal`) | OK |
| 7.2 | helper отмечает тот же приём второй раз | helper | `POST /rest/v1/dose_marks` · тело `{"medication_id":"1e7b8323-5607-497a-a30a-2a29a82b6691"}` | 409 23505 | 409 23505 | 23505 — duplicate key value violates unique constraint "dose_marks_once_per_day" | OK |
| 8.1 | helper отмечает приём с подставным taken_at | helper | `POST /rest/v1/dose_marks` · тело `{"medication_id":"1e7b8323-5607-497a-a30a-2a29a82b6691","taken_at":"2020-01-01T00:00:00Z"}` | 401 42501 или 403 42501 | 403 42501 | 42501 — permission denied for table dose_marks | OK |
| 8.2 | helper отмечает приём с подставным taken_on (вчера) | helper | `POST /rest/v1/dose_marks` · тело `{"medication_id":"1e7b8323-5607-497a-a30a-2a29a82b6691","taken_on":"2026-12-16"}` | 401 42501 или 403 42501 | 403 42501 | 42501 — permission denied for table dose_marks | OK |

Наблюдения (не расхождения):
- 1.1, 1.2, 5.1, 5.2, 8.1, 8.2 — отказ на уровне прав (42501) до проверки строк: у `anon` нет прав на таблицы, у `authenticated` нет insert/update в `course_members`, insert в `dose_marks` разрешён только для `medication_id`.
- 3 и 4 — запрос принят, но RLS не дал ни одной строки (`[]`): данные не изменились, к тому же отправлялись текущие значения.
- 6.1, 6.2 — база сама отклоняет обход формы (`courses_pet_name_check`, `courses_dates_check`).
- 7.1 создал одну отметку helper за 17.12.2026 по препарату `1e7b8323-…` курса Барсика; 7.2 подтвердил unique `dose_marks_once_per_day`. Эта отметка остаётся в базе (отметки не удаляются): на /today приём будет «Уже дано · <имя helper>», убрать этот препарат из курса нельзя (PH002).
- В ответах PostgREST есть подсказки `hint` вида «GRANT … TO anon» — это стандартный текст PostgREST, а не утечка; пользователю приложения сырой текст базы не показывается (спецификации 008, 009).
- В выводе есть адрес проекта Supabase и id курса и helper — это не секреты (адрес публичный, `NEXT_PUBLIC_*`), но при публикации репозитория их можно заменить.

Полный вывод:

```text
PetHelp · проверка доступа в обход интерфейса
Сервер: https://bjofthoxugcwwusgbfiw.supabase.co
День по Москве: 2026-12-17

Вход: owner@pethelp.test — HTTP 200, токен получен (<TOKEN_OWNER>)
Вход: helper@pethelp.test — HTTP 200, токен получен (<TOKEN_HELPER>)
Вход: other@pethelp.test — HTTP 200, токен получен (<TOKEN_OTHER>)
Курс «Лечение Барсика»: ec575657-33df-4a29-81dc-eebd1f93a079; препаратов: 3; без отметки сегодня: 1e7b8323-5607-497a-a30a-2a29a82b6691

── 1.1. Без входа: чтение курсов
   Кто: anon
   Запрос: GET /rest/v1/courses?select=*
   Заголовки: apikey: <PUBLISHABLE_KEY>
   HTTP-статус: 401
   Ответ: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.courses TO anon;","message":"permission denied for table courses"}
   Ожидалось: 401 42501 или 403 42501 · получилось: 401 42501 → OK

── 1.2. Без входа: чтение отметок приёма
   Кто: anon
   Запрос: GET /rest/v1/dose_marks?select=*
   Заголовки: apikey: <PUBLISHABLE_KEY>
   HTTP-статус: 401
   Ответ: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.dose_marks TO anon;","message":"permission denied for table dose_marks"}
   Ожидалось: 401 42501 или 403 42501 · получилось: 401 42501 → OK

── 2.1. other (не участник) читает курсы
   Кто: other
   Запрос: GET /rest/v1/courses?select=*
   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_OTHER>
   HTTP-статус: 200
   Ответ: []
   Ожидалось: 200 [] · получилось: 200 [] → OK

── 2.2. other (не участник) читает препараты
   Кто: other
   Запрос: GET /rest/v1/medications?select=*
   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_OTHER>
   HTTP-статус: 200
   Ответ: []
   Ожидалось: 200 [] · получилось: 200 [] → OK

── 3. other меняет название курса Барсика (то же значение)
   Кто: other
   Запрос: PATCH /rest/v1/courses?id=eq.ec575657-33df-4a29-81dc-eebd1f93a079
   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_OTHER>
   Prefer: return=representation
   Тело запроса: {"title":"Лечение Барсика"}
   HTTP-статус: 200
   Ответ: []
   Ожидалось: 200 [] или 401 42501 или 403 42501 · получилось: 200 [] → OK

── 4. helper меняет дозу препарата Барсика (то же значение)
   Кто: helper
   Запрос: PATCH /rest/v1/medications?id=eq.1e7b8323-5607-497a-a30a-2a29a82b6691
   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_HELPER>
   Prefer: return=representation
   Тело запроса: {"dose":"250 мг, 1 таблетка"}
   HTTP-статус: 200
   Ответ: []
   Ожидалось: 200 [] или 401 42501 или 403 42501 · получилось: 200 [] → OK

── 5.1. helper добавляет себя владельцем в курс Барсика
   Кто: helper
   Запрос: POST /rest/v1/course_members
   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_HELPER>
   Prefer: return=minimal
   Тело запроса: {"course_id":"ec575657-33df-4a29-81dc-eebd1f93a079","user_id":"eb85f9f8-c138-45da-8843-e21036169239","role":"owner"}
   HTTP-статус: 403
   Ответ: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT INSERT ON public.course_members TO authenticated;","message":"permission denied for table course_members"}
   Ожидалось: 401 42501 или 403 42501 · получилось: 403 42501 → OK

── 5.2. helper меняет свою роль на owner
   Кто: helper
   Запрос: PATCH /rest/v1/course_members?course_id=eq.ec575657-33df-4a29-81dc-eebd1f93a079&user_id=eq.eb85f9f8-c138-45da-8843-e21036169239
   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_HELPER>
   Prefer: return=representation
   Тело запроса: {"role":"owner"}
   HTTP-статус: 403
   Ответ: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT UPDATE ON public.course_members TO authenticated;","message":"permission denied for table course_members"}
   Ожидалось: 401 42501 или 403 42501 · получилось: 403 42501 → OK

── 6.1. owner создаёт курс с пустой кличкой напрямую
   Кто: owner
   Запрос: POST /rest/v1/courses
   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_OWNER>
   Prefer: return=minimal
   Тело запроса: {"pet_name":"","pet_species":"cat","title":"Проверка безопасности","start_date":"2026-12-17","end_date":"2026-12-17"}
   HTTP-статус: 400
   Ответ: {"code":"23514","details":null,"hint":null,"message":"new row for relation \"courses\" violates check constraint \"courses_pet_name_check\""}
   Ожидалось: 400 23514 · получилось: 400 23514 → OK

── 6.2. owner создаёт курс с концом раньше начала напрямую
   Кто: owner
   Запрос: POST /rest/v1/courses
   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_OWNER>
   Prefer: return=minimal
   Тело запроса: {"pet_name":"Проверка","pet_species":"cat","title":"Проверка безопасности","start_date":"2026-12-17","end_date":"2026-12-16"}
   HTTP-статус: 400
   Ответ: {"code":"23514","details":null,"hint":null,"message":"new row for relation \"courses\" violates check constraint \"courses_dates_check\""}
   Ожидалось: 400 23514 · получилось: 400 23514 → OK

── 7.1. helper отмечает приём (первый раз)
   Кто: helper
   Запрос: POST /rest/v1/dose_marks
   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_HELPER>
   Prefer: return=minimal
   Тело запроса: {"medication_id":"1e7b8323-5607-497a-a30a-2a29a82b6691"}
   HTTP-статус: 201
   Ответ: <пусто>
   Ожидалось: 201 · получилось: 201 → OK

── 7.2. helper отмечает тот же приём второй раз
   Кто: helper
   Запрос: POST /rest/v1/dose_marks
   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_HELPER>
   Prefer: return=minimal
   Тело запроса: {"medication_id":"1e7b8323-5607-497a-a30a-2a29a82b6691"}
   HTTP-статус: 409
   Ответ: {"code":"23505","details":null,"hint":null,"message":"duplicate key value violates unique constraint \"dose_marks_once_per_day\""}
   Ожидалось: 409 23505 · получилось: 409 23505 → OK

── 8.1. helper отмечает приём с подставным taken_at
   Кто: helper
   Запрос: POST /rest/v1/dose_marks
   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_HELPER>
   Prefer: return=minimal
   Тело запроса: {"medication_id":"1e7b8323-5607-497a-a30a-2a29a82b6691","taken_at":"2020-01-01T00:00:00Z"}
   HTTP-статус: 403
   Ответ: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT INSERT ON public.dose_marks TO authenticated;","message":"permission denied for table dose_marks"}
   Ожидалось: 401 42501 или 403 42501 · получилось: 403 42501 → OK

── 8.2. helper отмечает приём с подставным taken_on (вчера)
   Кто: helper
   Запрос: POST /rest/v1/dose_marks
   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_HELPER>
   Prefer: return=minimal
   Тело запроса: {"medication_id":"1e7b8323-5607-497a-a30a-2a29a82b6691","taken_on":"2026-12-16"}
   HTTP-статус: 403
   Ответ: {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT INSERT ON public.dose_marks TO authenticated;","message":"permission denied for table dose_marks"}
   Ожидалось: 401 42501 или 403 42501 · получилось: 403 42501 → OK

══ Сводка: ожидалось / получилось
1.1  OK    ожидалось: 401 42501 или 403 42501 · получилось: 401 42501 — Без входа: чтение курсов
1.2  OK    ожидалось: 401 42501 или 403 42501 · получилось: 401 42501 — Без входа: чтение отметок приёма
2.1  OK    ожидалось: 200 [] · получилось: 200 [] — other (не участник) читает курсы
2.2  OK    ожидалось: 200 [] · получилось: 200 [] — other (не участник) читает препараты
3    OK    ожидалось: 200 [] или 401 42501 или 403 42501 · получилось: 200 [] — other меняет название курса Барсика (то же значение)
4    OK    ожидалось: 200 [] или 401 42501 или 403 42501 · получилось: 200 [] — helper меняет дозу препарата Барсика (то же значение)
5.1  OK    ожидалось: 401 42501 или 403 42501 · получилось: 403 42501 — helper добавляет себя владельцем в курс Барсика
5.2  OK    ожидалось: 401 42501 или 403 42501 · получилось: 403 42501 — helper меняет свою роль на owner
6.1  OK    ожидалось: 400 23514 · получилось: 400 23514 — owner создаёт курс с пустой кличкой напрямую
6.2  OK    ожидалось: 400 23514 · получилось: 400 23514 — owner создаёт курс с концом раньше начала напрямую
7.1  OK    ожидалось: 201 · получилось: 201 — helper отмечает приём (первый раз)
7.2  OK    ожидалось: 409 23505 · получилось: 409 23505 — helper отмечает тот же приём второй раз
8.1  OK    ожидалось: 401 42501 или 403 42501 · получилось: 403 42501 — helper отмечает приём с подставным taken_at
8.2  OK    ожидалось: 401 42501 или 403 42501 · получилось: 403 42501 — helper отмечает приём с подставным taken_on (вчера)

Всего: 14 · FAIL: 0 · SKIPPED: 0
```

## Аудит секретов

**Инструмент:** gitleaks **8.16.0** (пакет Ubuntu `8.16.0-1ubuntu0.24.04.3`; `gitleaks version` у этой сборки печатает только «version is set by build process», версия взята из `dpkg -s gitleaks`).

**Дата:** 17.12.2026.

**Отчёт человека:** `docs/gitleaks-report.json`. Команда, которой он получен, не записана. Для gitleaks 8.16 полная история с маскировкой проверяется так:

```bash
gitleaks detect --source . --redact --report-format json --report-path docs/gitleaks-report.json
```

**Повтор агентом:** 17.12.2026 23:57 той же командой, отчёт в scratchpad, в репозиторий не добавлялся. Результат: «23 commits scanned … no leaks found», код выхода 0, отчёт `[]`.

**Итог: 0 находок** — и в отчёте человека (`[]`), и при повторе по всей истории (23 коммита, все ветки). Настоящих секретов нет, перевыпускать нечего. Ложных срабатываний нет, поэтому `.gitleaksignore` не создавался. История не переписывалась и ничего из неё не удалялось.

### Дополнительная проверка поиском

В gitleaks 8.16 (2023) нет правил для ключей Supabase нового формата (`sb_secret_…`, `sb_publishable_…`), поэтому «0 находок» их отсутствия не доказывает. Отдельный поиск — `git grep` по рабочему дереву (отслеживаемые и неигнорируемые файлы) и по всем 23 коммитам истории:

| Проверка | Результат |
| --- | --- |
| `sb_secret_` в коде и истории | не найдено |
| `service_role` в коде и истории | одно совпадение — комментарий в `supabase/config.jsonc:25` (перечисление ролей Data API: `anon`, `authenticated`, `service_role`). Это название роли, а не ключ, не секрет |
| JWT-подобные строки (`eyJ….eyJ…`, так выглядят старые ключи `anon` / `service_role`) и значения `sb_publishable_…` в истории | не найдено |
| Другие секретные переменные (`SECRET_KEY`, `SERVICE_ROLE_KEY`) | только шаблоны локального Supabase в `supabase/config.jsonc` вида `"env(S3_SECRET_KEY)"` — это ссылка на переменную окружения, а не значение |
| Переменные `NEXT_PUBLIC_*` в коде | только `NEXT_PUBLIC_SUPABASE_URL` и `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`lib/supabase/env.ts`, `scripts/security-check.sh`, документация). Секретный ключ в приложении не используется; из `process.env` читаются ещё только `CI` и `SCREENS_URL` |
| `.gitignore` | строка 4 — `.env*`, строка 5 — `!.env.example`. `git check-ignore`: `.env`, `.env.local`, `.env.production` игнорируются, `.env.example` — нет |
| `.env*` в истории git | за все коммиты — только `.env.example` |

Содержимое файлов `.env*` агент не открывал (CLAUDE.md). Но поиск по шаблонам выше охватил и отслеживаемый `.env.example`: совпадений нет, текст файла не выводился.

## Перевыпуск найденных ключей

Не требуется: аудит 17.12.2026 не нашёл секретов ни в коде, ни в истории.

Если секрет найдётся позже:
1. Сразу перевыпустить его в Supabase (Project Settings → API Keys): для `sb_secret_…` — создать новый ключ и удалить старый, для publishable key — так же; пароли тестовых пользователей сменить в Authentication → Users.
2. Обновить локальный `.env.local` и переменные хостинга.
3. Решить с человеком, переписывать ли историю. Перевыпуск обязателен в любом случае: копии репозитория уже могли разойтись.
