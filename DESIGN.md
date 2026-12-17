# Визуальные правила PetHelp

Источник: Figma-файл **Pethelp** — https://www.figma.com/design/fwPXVZyiwUaThmDnZrIuuF/Pethelp, фрейм **Ui-kit** (блок «UI kit v1»), версия «Этап 4 — имена отступов» (17.12.2026). Коллекции переменных: Primitives (сырые значения, скрыты из пикеров) и Semantic (алиасы, их имена в коде). Все токены объявлены в `app/globals.css` через `@theme`; CSS-имена совпадают с WEB code syntax переменных Semantic.

## Цвета

| Токен (Tailwind) | Значение | Переменная UI-kit | Где используется |
| --- | --- | --- | --- |
| `canvas` | #1A1A1A | color/canvas | фон экранов, плашка выбранного дня |
| `ink` | #000000 | color/ink | основной текст на светлом, иконки, линии |
| `secondary` | #000000 60% | color/text/secondary | вторичный текст на светлом, неактивные вкладки |
| `surface` | #FFFFFF | color/surface | белые карточки и кнопки, белый текст на тёмном фоне |
| `on-canvas-muted` | #FFFFFF 60% | color/text/on-canvas-muted | вторичный текст на тёмном фоне («День 2 из 10») |
| `muted` | #F6F6F8 | color/muted | светлые панели, карточка питомца, неактивная кнопка |
| `neutral` | #E1E1E1 | color/neutral | серый блок, заглушки |
| `primary` | #EF9D42 | color/primary | оранжевые кнопки, активная вкладка, акцентный текст |
| `accent` | #F8E297 | color/accent | жёлтые карточки, кнопка «План лечения» |
| `accent-strong` | #F1D472 | color/accent-strong | кнопка «Пропущено» |
| `accent-ink` | #6B5A1E | color/accent-ink | текст и линии на жёлтом |
| `info-soft` | #D4DDF5 | color/info-soft | карточки стопки |
| `info` | #BBCAF1 | color/info | голубые блоки, обводки карточек |
| `info-ink` | #3E4C78 | color/info-ink | текст и линии на голубом и в белых карточках |
| `danger-soft` | #EF8888 | color/danger-soft | фон предупреждения |
| `danger` | #DC4646 | color/danger | обводка предупреждения |
| `success` | #8DD17A | color/success | галочка «Принято», точки календаря |
| `scrim` | #000000 60% | color/bg/scrim | затемнение под шторками |
| `on-primary` | = `ink` | — (алиас шаблона) | текст на оранжевой кнопке |
| `line` | = `info` | — (алиас шаблона) | обводки карточек и полей |

## Радиусы, отступы, тень

| Токен | Значение | Переменная / стиль UI-kit |
| --- | --- | --- |
| `rounded-control` | 7px | radius/control — поля, мелкие элементы |
| `rounded-button` | 12px | radius/button — прямоугольные кнопки |
| `rounded-card` | 20px | radius/card — карточки и блоки |
| `rounded-sheet` | 24px | radius/sheet — только верхние углы шторок |
| `rounded-pill` | 9999px | radius/pill — чипы, сегмент, таббар, круглые кнопки, аватары |
| `*-2` | 8px | spacing/8 → `var(--spacing-2)` |
| `*-4` | 16px | spacing/16 → `var(--spacing-4)` |
| `*-6` | 24px | spacing/24 → `var(--spacing-6)` |
| `*-8` | 32px | spacing/32 → `var(--spacing-8)` |
| `shadow-card` | 0 4px 4px #B5C2E5 | эффект-стиль Shadow/Card |

## Типографика

| Классы | Размер / межстрочный | Текстовый стиль UI-kit |
| --- | --- | --- |
| `font-display text-display` | 48 / 56, Unbounded | Display |
| `text-title font-bold` | 32 / 40, Inter Bold | Title |
| `font-display text-heading` | 24 / 32, Unbounded | Heading |
| `font-display text-heading-s` | 20 / 28, Unbounded | Heading S |
| `font-display text-label` | 16 / 20, Unbounded | Label |
| `font-display text-label-s` | 13 / 16, Unbounded | Label S |
| `text-body` | 16 / 24, Inter | Body |
| `text-body font-bold` | 16 / 24, Inter Bold | Body Strong |
| `text-caption` | 12 / 16, Inter | Caption |
| `text-caption font-semibold` | 12 / 16, Inter Semi Bold | Caption Strong |
| `font-mono text-mono` | 13 / 18, JetBrains Mono | Mono |

Шрифты подключены через `next/font/google` в `app/layout.tsx` (латиница + кириллица); `font-sans` = Inter (по умолчанию в `body`).

## Правила
- Фон приложения — `canvas`. Текст прямо на нём — `text-surface`, вторичный — `text-on-canvas-muted`. В `body` цвет текста белый.
- Внутри белых и светлых карточек текст задаётся явно: `text-ink` на карточке, вторичный — `text-secondary`. На наследование от `body` не полагаться.
- Hover кнопок — opacity 90% (`hover:opacity-90`), отдельных цветов наведения и нажатия нет.
- Прозрачность — только через токены (`secondary`, `on-canvas-muted`, `scrim`), не через `opacity-*` у текста и фонов (исключение — hover кнопок).
- Отступы — только шкала 8/16/24/32 (`2/4/6/8`). Зона нажатия — не меньше 44×44 (`min-h-11`).
- Контраст текста ≥ 4.5:1: `secondary` на белом 5.7:1, `on-canvas-muted` на `canvas` 6.9:1, `primary` на `canvas` 7.9:1, `accent-ink` на `accent` 5.3:1, `info-ink` на `info` 5.1:1.

## Запреты
- Не писать в компонентах hex, `rgb()`, произвольные значения (`text-[15px]`, `rounded-[10px]`, `p-[13px]`) — только токены.
- Не создавать новый радиус, цвет или размер текста вне `@theme`; новый токен сначала появляется в UI-kit Figma.
- Не объявлять `--spacing-*` в `@theme`: это переопределит шкалу Tailwind (`mt-8` станет 8px вместо 32px).
- Не использовать отступы вне шкалы (`*-1`, `*-3`, `*-5`, `*-10`, `*-12`).
- Не делать кликабельный `div` с `onClick` — только `button` или `a`.
- Карточка питомца — только компонент PetCard (`components/pet-card.tsx`), копировать её разметку в экраны запрещено.

## Расхождения с UI-kit
- `on-primary` и `line` — имена шаблона, в Figma отдельных переменных нет: это алиасы `ink` и `info`.
- В Figma у Button типы Primary / Secondary / Secondary Strong / Tertiary; в коде пока варианты shadcn `default` (= Primary), `tertiary` (= Tertiary), `outline`, `ghost`, `destructive`. `outline`, `ghost` и `destructive` в UI-kit не описаны; Secondary и Secondary Strong в коде ещё не реализованы.
- Body Strong и Caption Strong — не отдельные токены, а `text-body`/`text-caption` + утилита веса.
- Disabled в коде — `opacity-50`, в Figma — фон `muted` и текст `secondary`.
- Компоненты Chip и Dose Card (состояния Upcoming / Current / Taken) в коде пока не собраны. Pet Card, Tab Bar и Error Message собраны (`components/pet-card.tsx`, `tab-bar.tsx`, `error-message.tsx`). Текущая `DoseCard` в коде отличается от UI-kit: другая раскладка и кнопка «Дал».
- Известная проблема: `cn` теряет кастомный размер текста рядом с классом цвета (например, `text-mono` у дозы) — исправление в КТ-4.
- Экран «Сегодня» (спека 003): пустое состояние — структура Error Message в нейтральном тоне (белый фон, обводка `line`), в UI-kit есть только красный вариант; таббар из 2 пунктов («Мои курсы», «Сегодня») вместо 3 — по экранам PRODUCT.md; вместо фото питомца — круг `primary` с первой буквой клички; в коде добавлен вариант Button `tertiary` (= Tertiary UI-kit), у Current-карточки кнопка «Дал» вместо «Принято / Пропущено»; стрелок переключения дня нет.
- Экран «Мои курсы» (спека 004), ориентир — фрейм «Главная»: карточка курса = PetCard (`bg-muted`) с жёлтым блоком курса внутри (`bg-accent`); в Figma жёлтый блок «Приём лекарств» — отдельная карточка с кнопками «Принято / Пропущено», в коде вместо кнопок название курса, «День N из M» и ближайший приём, а круглая стрелка декоративная — ссылкой служит вся карточка. Hover у карточки-ссылки нет (opacity-90 только у кнопок), есть focus-visible обводка `primary`. Название курса и строка приёма переносятся максимум на 2 строки (`line-clamp-2`), дальше многоточие; кличка и вид — в одну строку. Пустое состояние — Error Message в нейтральном тоне. Медкарта, календарь, опрос и «Сканировать выписку» из макета не перенесены (вне PRODUCT.md).
- Экран «Вход» (спека 007) собран без макета Figma: на `canvas` заголовок «PetHelp» (`font-display text-heading`) и «Вход» (`text-title`), форма — в карточке `bg-muted`. Ошибка поля — обводка `outline-danger` у поля и текст `text-caption font-semibold` (`text-ink`) под ним, без красного текста: контраст `danger` на `muted` в правилах не описан. Ошибка сервера — Error Message (danger). Кнопка «Выйти» на «Мои курсы» — Button `tertiary` рядом с заголовком; роль в курсе («Вы — владелец / помощник») — `text-caption font-semibold` в жёлтом блоке.
- Экраны «Курс», «Новый курс» и «Изменить курс» (спека 008) собраны без макета Figma из PetCard, Button и Error Message. Вид питомца — нативный `select` (стили полей из `globals.css`), даты и время — нативные `date`/`time`. Ссылка «← Мои курсы» над экраном — текстовая (`text-surface`, подчёркивание). Удаление курса — Button `destructive` (в UI-kit нет) и встроенное подтверждение в белой карточке с обводкой `danger`, без `window.confirm`. Время приёма в списке препаратов — `font-display text-label`, доза — `font-mono text-mono text-info-ink` на белой карточке.
- Экран «Сегодня» на живых данных (спека 009): Taken-карточка показывает автора отметки — «Дано в ЧЧ:ММ · вы» / «Уже дано в ЧЧ:ММ · <имя>» (`text-body font-semibold text-info-ink`), в UI-kit автора нет. Ошибка отметки — текст `text-caption font-semibold text-ink` с role="alert" внутри карточки, кнопка «Дал» остаётся (отдельного состояния Dose Card для ошибки в UI-kit нет). Пока запрос идёт, кнопка неактивна (`disabled`). Курс не начался или завершён — Error Message в нейтральном тоне со ссылкой «К курсу». Без курсов — «Курсов пока нет» (нейтральный тон). «Курс не найден» — та же раскладка, что у /courses/<id>.
