# Стартовый проект · Техническая грамотность

Это содержимое GitHub template для индивидуального проекта по силлабусу. Работает без базы и ключей. Здесь намеренно нет готовой фичи, авторизации и LLM: их вы создаёте на занятиях.

## Первые пять минут
Node 24 LTS и git. Нажмите Use this template → создайте свой репозиторий. Склонируйте его, перейдите в папку:

```text
npm ci
npm run dev
```

Откройте адрес из терминала (обычно http://localhost:3000). PowerShell: при блокировке npm.ps1 используйте npm.cmd. Для Git откройте второй терминал. Измените заголовок в app/page.tsx и цвет --color-primary в app/globals.css руками.

## Установка с Supabase
Без Supabase открывается только экран входа. Чтобы работали вход, курсы и «Сегодня»:

1. **Проект.** На https://supabase.com/dashboard создайте проект. Его адрес — `https://<ref>.supabase.co`, где `<ref>` — 20 латинских букв из Project Settings → General.
2. **CLI.** Supabase CLI запускается через `npx`, в `package.json` его нет:
   ```text
   npx supabase login
   npx supabase link --project-ref <ref>
   ```
3. **Миграции.** Основной путь:
   ```text
   npx supabase db push --remote
   ```
   Запасной путь, если `db push` не подключается (из WSL падает с «Connection terminated unexpectedly»): откройте Dashboard → SQL Editor и выполните файлы из `supabase/migrations/` по очереди, по времени в имени:
   1. `20261217172402_create_core_schema.sql`;
   2. `20261217172405_rls_policies.sql`;
   3. `20261217190631_course_rpc.sql`.

   Затем проверьте в Table Editor, что есть 5 таблиц (`profiles`, `courses`, `course_members`, `medications`, `dose_marks`) и у всех включён RLS.
4. **Пользователи.** В Dashboard → Authentication → Users → Add user → Create new user создайте `owner@pethelp.test`, `helper@pethelp.test` и `other@pethelp.test`, каждому с отмеченным **Auto Confirm User**. Пароли придумайте сами и не записывайте в репозиторий. Имя в профиле (его видят другие участники курса) — часть почты до `@` (`owner`, `helper`) или `display_name` из User Metadata, если задать его при создании.
5. **Демо-данные.** После пользователей выполните `supabase/seed.sql` в SQL Editor. Он создаёт курс «Лечение Барсика» владельца owner, три препарата и helper как помощника. other остаётся без курсов — это «чужой» пользователь для проверки доступа. Повторный запуск ничего не дублирует.
6. **Ключи.** Скопируйте `.env.example` в `.env.local` и впишите значения:
   - URL проекта вида `https://<ref>.supabase.co`;
   - publishable key (`sb_publishable_…`) из Project Settings → API Keys.

   Secret key (`sb_secret_…`, `service_role`) приложению не нужен — не вписывайте его никуда. `.env.local` в git не попадает (`.gitignore`: `.env*`, кроме `.env.example`).
7. **Запуск.** `npm run dev` → http://localhost:3000, войдите как owner.

Проверка доступа в обход интерфейса — `scripts/security-check.sh`, как запускать — в [docs/security.md](docs/security.md).

### Переменные окружения
| Переменная | Где задаётся | Для чего |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local`, переменные хостинга | адрес проекта `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env.local`, переменные хостинга | publishable key (публичный, права ограничены RLS) |
| `OWNER_PASSWORD`, `HELPER_PASSWORD`, `OTHER_PASSWORD` | только в терминале перед `scripts/security-check.sh` | пароли тестовых пользователей; в файлы не записывать |
| `SCREENS_URL` | необязательно, в терминале перед `npm run screens` | снимать скриншоты с уже запущенного приложения |
| `CI` | выставляет CI сам | повторы и свой сервер в Playwright |

Без двух `NEXT_PUBLIC_SUPABASE_*` приложение собирается и проходит проверки (так работает CI), но войти нельзя.

## Проверки
```text
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

CI запускает эти же проверки на push/PR. E2E поднимает свой сервер на 3100. Smoke-тест — пример инструмента, не закрывает будущий сценарий КТ-4.

## Состояния экранов
Данные экранов — из Supabase (настройка — в «Установка с Supabase»). Все экраны, кроме /login, открываются только после входа: без сессии они и стартовая / ведут на /login.

Без параметра `state` экран показывает то, что вернула база: список, пустое состояние или ошибку загрузки. Параметр `?state=loading|empty|error` включает **демонстрационное** состояние: база не запрашивается, на «Сегодня» шапка — демо-курс «Лечение Барсика». Неизвестное или пустое значение `state` — обычный экран с данными из базы.

| Экран | Адрес | Что показывает |
| --- | --- | --- |
| Вход | /login | почта и пароль; ошибки полей и «Неверная почта или пароль» |
| Мои курсы | /courses | курсы пользователя из базы с ролью («Вы — владелец / помощник»), «День N из M» и ближайший приём; без курсов — «Курсов пока нет» и «Новый курс» |
| Мои курсы | /courses?state=loading · empty · error | демонстрационные загрузка, пусто, ошибка |
| Новый курс | /courses/new | форма курса и препаратов; сохраняется одной транзакцией |
| Курс | /courses/&lt;id&gt; | курс и препараты; владельцу — «Изменить» и «Удалить»; чужой или несуществующий — «Курс не найден» |
| Изменить курс | /courses/&lt;id&gt;/edit | та же форма, заполненная; только владельцу |
| Сегодня | /today?course=&lt;id&gt; | приёмы курса по времени и отметки за сегодня (день по Москве); «Дал» → «Дано в ЧЧ:ММ · вы», уже отмеченный — «Уже дано в ЧЧ:ММ · &lt;имя&gt;» без кнопки |
| Сегодня | /today | то же для курса с самой ранней датой начала; без курсов — «Курсов пока нет» и «Мои курсы» |
| Сегодня | /today?state=loading · empty · error | демонстрационные загрузка, пусто, ошибка |

`npm run screens` пока не входит в приложение, поэтому вместо экранов после входа снимает экран входа. Вход тестовым пользователем в скрипт ещё не добавлен (спека 007).

Скриншоты всех состояний — в папке [docs/screens/](docs/screens/), имена `<экран>-<состояние>-<ширина>.png` (today — 375, 768, 1440; courses — 375, успех ещё 768 и 1440). Пересъёмка:

```text
npm run screens                                    # сам соберёт и запустит приложение, потом остановит
SCREENS_URL=http://localhost:3000 npm run screens  # снять с уже запущенного (npm run dev)
```

Скрипт `scripts/screenshots.mjs` завершается с ошибкой, если на странице есть горизонтальный скролл или контент уходит под таббар. Дата на «Сегодня» — день съёмки.

## Карта
- app/page.tsx — старт; app/api/health/route.ts — серверный маршрут для Network.
- components/course-card.tsx — компонент с props для МЗ-2, не button.tsx.
- components/ui/button.tsx — локальная адаптация shadcn/ui на Radix с asChild.
- app/globals.css — токены Tailwind 4 через @theme.
- PRODUCT.md, CLAUDE.md, DESIGN.md, DECISIONS.md — заполнить под свой продукт.
- tests/unit и tests/e2e, .github/workflows/ci.yml — работающие примеры проверок.
- docs и supabase/migrations — заготовки следующей работы.

Не коммитить реальные .env, ключи и тестовые пароли. .env.example содержит только имена. Публикация репозитория на GitHub не заменяет деплой на Vercel. Баллы и сроки — по выданному силлабусу.

[Карта пяти пар](docs/course-map.md) · [Результат проверки исходной заготовки](docs/verification.md).
## Что понадобилось при запуске (Windows + WSL Ubuntu)
- Node 24 ставить через nvm (`nvm install 24`), а не через `apt`: в apt старая версия, а package.json требует Node 24.
- Если `git clone` по HTTPS падает с ошибкой `gnutls_handshake() failed`, клонировать по SSH: `git clone git@github.com:Lili5256/technical-literacy-PetHelp-LiliaN.git`.
- Первая фича продукта: http://localhost:3000/today.