# PetHelp — правила для агента

## 1. Продукт
PetHelp — помощник владельца собаки или кошки на время домашнего лечения: курс назначений в одном месте, чтобы не дать лекарство дважды и не пропустить приём.
Ключевой сценарий: курс по выписке врача (без дозы и срока курс не запускается) → экран «Сегодня» → «Принято»; помощник видит «Уже принято в 9:04 · <имя>» и не может отметить повторно. Критерии — в `docs/acceptance.md`.
Подробности — в PRODUCT.md.

## 2. Стек
- Next.js 16 (App Router; dev/build с `--webpack`) — перед кодом читать `node_modules/next/dist/docs/` (см. AGENTS.md)
- React 19, TypeScript
- Tailwind 4, дизайн-токены в `app/globals.css` через `@theme`
- shadcn/ui-стиль: локальные компоненты в `components/ui/`, из Radix подключён только `@radix-ui/react-slot`; `class-variance-authority`, `clsx`, `tailwind-merge`
- Supabase: `@supabase/supabase-js` + `@supabase/ssr` (сессия в cookies: `proxy.ts`, `lib/supabase/server.ts`), Supabase CLI через `npx supabase`, миграции в `supabase/migrations/`
- Vitest (`tests/unit`), Playwright (`tests/e2e`, свой сервер на порту 3100)
- Node 24

## 3. Запуск и проверка
Команды npm — ровно `scripts` из `package.json`:
```text
npm ci               # установка зависимостей по package-lock.json
npm run dev          # next dev --webpack — локально, обычно http://localhost:3000
npm run build        # next build --webpack — продакшен-сборка
npm run start        # next start — запуск собранного приложения
npm run typecheck    # tsc --noEmit
npm test             # vitest run
npm run test:watch   # vitest — тесты в режиме наблюдения
npm run test:e2e     # playwright test (один раз: npx playwright install chromium; свой сервер на 3100; key-scenario.spec.ts требует E2E_* — см. README)
npm run screens      # node scripts/screenshots.mjs — скриншоты состояний в docs/screens/
```
В PowerShell при блокировке npm.ps1 — `npm.cmd`. CI (`.github/workflows/ci.yml`) гоняет те же проверки.

Supabase CLI (не в `package.json`, запускается через `npx`):
```text
npx supabase login                          # вход в аккаунт Supabase (токен доступа)
npx supabase link --project-ref <ref>       # привязка папки к проекту https://<ref>.supabase.co
npx supabase migration new <имя>            # новый файл supabase/migrations/<время>_<имя>.sql — агент может сам
npx supabase db push --remote               # применить миграции к привязанному проекту — только человек или с его одобрения
```
Запасной путь, если `db push` не подключается (из WSL падает с «Connection terminated unexpectedly»): человек выполняет файлы `supabase/migrations/*.sql` по очереди (по времени в имени), затем `supabase/seed.sql`, в Supabase Dashboard → SQL Editor, и проверяет таблицы в Table Editor (DECISIONS.md).

## 4. Цикл фичи
1. Спецификация: `docs/specs/<фича>.md` по `docs/specs/feature-template.md` (Что / Для кого / Сценарий / Дано-Когда-Тогда / Чего не делать).
2. План: раздел «Принятый план» — файлы, команды, проверки.
3. Жду подтверждения человека. Без него код не пишу.
4. Выполнение строго по плану; отклонения — сначала согласовать.
5. Проверка: запуск проверок из п. 3, результат дописывается в «Фактическая проверка» той же спецификации.

## 5. Коммиты
- Формат заголовка: `feat: …`, `fix: …`, `docs: …`; в теле — зачем сделано изменение.
- Коммиты делает только человек. Агент может предложить текст сообщения.

## 6. Ограничения агента (каждое проверяется по diff)
Агент делает сам:
- читает код и документацию проекта;
- пишет код, тесты и файлы миграций (`npx supabase migration new`);
- запускает `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`.

Только после одобрения человека:
- применение миграций к базе (`npx supabase db push`, SQL Editor);
- удаление данных в базе;
- изменение политик RLS и grant (и тогда — только новой миграцией);
- установка и удаление пакетов — без одобрения `package.json` и `package-lock.json` не меняются;
- изменение `.github/workflows/`.

Нельзя:
- читать и выводить файлы `.env*`;
- использовать secret key (`sb_secret_…`, `service_role`) — в коде, скриптах и запросах только URL проекта и publishable key;
- отправлять в модель содержимое таблиц с пользовательскими данными (клички, назначения, отметки приёма, выписки);
- коммитить и пушить: `git commit`, `git push`, а также `git revert`, `git reset`.

Правила кода:
- Схема базы меняется только новой миграцией в `supabase/migrations/`; существующие миграции не редактируются.
- Не писать цвета, размеры шрифта и радиусы прямо в компонентах — только токены из `app/globals.css`.
- Отметки приёма лекарства не удаляются и не перезаписываются — только новая запись или пометка «отменено» (отмена пока не реализована — DECISIONS.md, известное ограничение).
- Вызов API модели — только в серверном коде `app/api/`, никогда в клиентских компонентах (`"use client"`).

## 7. Язык
Общение и документация — на русском. Код и комментарии в коде — на английском.
