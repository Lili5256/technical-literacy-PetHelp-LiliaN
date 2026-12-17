# Фича: дизайн-токены из UI-kit Figma
Что: перенести утверждённые в Figma (файл Pethelp, UI-kit) цвета, радиусы, шрифты, размеры текста, отступы и тень в `@theme` (`app/globals.css`), подключить шрифты Inter / Unbounded / JetBrains Mono и заменить прямые значения в `app/` и `components/` на токены.
Для кого: разработчик и агент, которые собирают экраны PetHelp; владелец питомца получает интерфейс в фирменном стиле (тёмный фон, белые карточки, оранжевый акцент).
Сценарий: открыть «/» и «/today» → фон тёмный (#1A1A1A), текст на фоне белый / белый 60%, карточки белые с чёрным текстом, заголовки карточек — Unbounded, кнопки оранжевые со скруглением 12 px и затемнением при наведении через прозрачность.

Дано: токены в `@theme` совпадают по именам и значениям с переменными Semantic в Figma (WEB code syntax).
Когда: открыта страница «/» или «/today».
Тогда: все цвета, радиусы, размеры текста, тени берутся из токенов; в компонентах нет hex, px и произвольных значений; контраст текста ≥ 4.5:1.

Дано: открыта «/today», приём не отмечен.
Когда: навести курсор на «Дал».
Тогда: кнопка становится прозрачнее (opacity 90%), отдельного цвета наведения нет.

Дано: шкала отступов UI-kit 8/16/24/32.
Когда: в разметке нужен отступ.
Тогда: используются только классы Tailwind `2/4/6/8`; `--spacing-*` в `@theme` не объявляются.

Чего не делать: не собирать экраны из Figma; не ставить и не удалять пакеты; не менять логику отметок приёма, моки и тесты по смыслу; не трогать `.env*`, миграции, workflows; не коммитить.

## Принятый план — до выполнения
Файлы:
- Figma: WEB code syntax `spacing/8,16,24,32` → `var(--spacing-2/4/6/8)` (версия «Этап 4 — имена отступов»).
- `app/globals.css` — `@theme`: 18 цветов из Figma + алиасы шаблона `--color-on-primary`, `--color-line`; `--color-primary-hover` удалён; радиусы control 7, button 12, card 20, sheet 24, pill 9999; шрифты `--font-sans/display/mono`; размеры текста с межстрочным; `--shadow-card`; body — canvas + белый текст.
- `app/layout.tsx` — `next/font/google` (Inter, Unbounded, JetBrains_Mono; latin + cyrillic), CSS-переменные на `<html>`.
- `components/ui/button.tsx` — `rounded-button`, hover через `opacity-90`, отступы по шкале.
- `components/dose-card.tsx`, `components/course-card.tsx` — `text-ink` в карточке, заголовок Unbounded, отступы по шкале.
- `app/page.tsx`, `app/today/page.tsx` — текст на canvas `text-surface` / `text-on-canvas-muted`, отступы по шкале.
- `DESIGN.md`, `DECISIONS.md`.

Команды:
- `npm run typecheck`
- `npm test`
- `npm run build`
- `npm run test:e2e`

Проверки:
- все четыре команды зелёные;
- `grep` по `app/` и `components/`: нет hex, `rgb(`, `[...px]`, off-scale отступов (`*-1`, `*-3`, `*-5`, `*-10`, `*-12`);
- визуально «/» и «/today» (скриншот Playwright): тёмный фон, читаемый текст, шрифты Inter/Unbounded.

## Фактическая проверка — после выполнения
Действия и результат (17.12.2026, агент):
- Figma: WEB code syntax `spacing/8,16,24,32` → `var(--spacing-2/4/6/8)`, версия «Этап 4 — имена отступов» сохранена.
- `npm run typecheck` — без ошибок.
- `npm test` — 2 файла, 5 тестов, зелёные.
- `npm run build` — успешно (шрифты next/font скачаны), маршруты `/`, `/today`, `/api/health`.
- `npm run test:e2e` — **не пройден по окружению**: Chromium установлен (`npx playwright install chromium`), но в WSL нет системных библиотек (`libnspr4.so`); нужен `sudo npx playwright install-deps chromium`. Код теста не менялся.
- Вместо браузера: `next start` → `/`, `/today`, `/api/health` отдают 200; в HTML `/today` классы `rounded-card … text-ink shadow-card`, кнопка `rounded-button … hover:opacity-90`, заголовок `text-title font-bold text-surface`; на `<html>` три класса next/font; в собранном CSS `--color-canvas:#1a1a1a`, `--color-secondary:#0009`, `--radius-button:12px`.
- grep по `app/` и `components/`: hex, `rgb(`, произвольных значений и отступов вне шкалы нет.
- Визуальная проверка (скриншоты) — за человеком после установки зависимостей браузера.
- Найдено попутно: `cn` (`tailwind-merge` без настройки) выбрасывает `text-body` у кнопки, оставляя `text-on-primary` — было и до этапа; записано в DESIGN.md → «Расхождения».
