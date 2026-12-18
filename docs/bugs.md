# Журнал бага

Название: «Создать курс» на /courses/new не создаёт курс — «Курс не найден или у вас нет прав…».

Шаги воспроизведения:
1. Войти как owner.
2. Открыть `/courses/new`.
3. Заполнить кличку, вид, название курса, даты (вчера — завтра), один препарат с дозой и временем.
4. Нажать «Создать курс».

Ожидалось / получилось:
- Ожидалось: курс создан, переход на `/courses/<id>`.
- Получилось: адрес остался `/courses/new`, над формой ошибка «Курс не найден или у вас нет прав его менять. Откройте его заново из «Мои курсы»» (код базы 42501, `lib/courses/db-errors.ts`). Ошибки у полей нет — проверка полей прошла. Нашёл e2e `tests/e2e/key-scenario.spec.ts` (падает на ожидании адреса `/courses/<uuid>`).

Гипотеза: `createCourse` создаёт питомца как `pets.insert(...).select("id").single()` — это `INSERT … RETURNING`, и для возвращаемой строки база проверяет политику `pets_select_owner_or_member`. Она вызывает `can_read_pet(id)` — функцию `stable security definer`, которая работает на снимке до вставки и не видит новую строку, поэтому `owner_id = auth.uid()` не находится, и вставка отклоняется с 42501. Не подтверждено прямым запросом к базе; подтверждается тем, что тест зеленеет после правки.

Не менять ничего кроме: `app/courses/actions.ts` (схема, RLS, миграции, тест, seed — без изменений).

Проверка до и после:
- До: `npm run test:e2e` с `E2E_*` (и в CI на ветке `fix/new-course-pet`) — `key-scenario.spec.ts` красный на создании курса; `start.spec.ts` зелёный.
- После: тот же `key-scenario.spec.ts` зелёный; `npm run typecheck`, `npm test`, `npm run build` — без ошибок.

Ветка / PR: `fix/new-course-pet`; красный прогон CI до фикса: https://github.com/Lili5256/technical-literacy-PetHelp-LiliaN/actions/runs/50355510210; зелёный после: https://github.com/Lili5256/technical-literacy-PetHelp-LiliaN/actions/runs/50357555322 .
