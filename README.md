# Стартовый проект · Техническая грамотность

Это содержимое GitHub template для индивидуального проекта по силлабусу. Работает без базы и ключей. Здесь намеренно нет готовой фичи, авторизации и LLM: их вы создаёте на занятиях.

## Первые пять минут
Node 24 LTS и git. Нажмите Use this template → создайте свой репозиторий. Склонируйте его, перейдите в папку:

```text
npm ci
npm run dev
```

Откройте адрес из терминала (обычно http://localhost:3000). PowerShell: при блокировке npm.ps1 используйте npm.cmd. Для Git откройте второй терминал. Измените заголовок в app/page.tsx и цвет --color-primary в app/globals.css руками.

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
Состояние экрана выбирается параметром `state` в адресе (данные — моки). Неизвестное или пустое значение показывает успех.

«Сегодня» и «Мои курсы» открываются только после входа (/login): без сессии оба адреса и стартовая / ведут на /login. Поэтому `npm run screens` сейчас снимает вместо них экран входа — вход в скрипт добавится позже (спека 007).

| Экран | Состояние | Адрес |
| --- | --- | --- |
| Сегодня | успех (список приёмов) | /today |
| Сегодня | загрузка | /today?state=loading |
| Сегодня | пусто | /today?state=empty |
| Сегодня | ошибка | /today?state=error |
| Мои курсы | успех (список курсов) | /courses |
| Мои курсы | загрузка | /courses?state=loading |
| Мои курсы | пусто | /courses?state=empty |
| Мои курсы | ошибка | /courses?state=error |

Состояний, которых у экрана нет по смыслу, сейчас нет: у обоих экранов есть все четыре. Кнопка «Новый курс» в пустом состоянии «Моих курсов» ведёт на /courses/new — этот экран появится позже (КТ-3), пока там 404.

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