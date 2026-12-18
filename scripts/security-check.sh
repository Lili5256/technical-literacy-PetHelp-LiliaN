#!/usr/bin/env bash
# PetHelp access check that bypasses the UI: direct requests to the Supabase REST API
# without a session and as owner / helper / other (docs/specs/010_security-check.md).
#
# Reads only environment variables (never .env files):
#   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
#   OWNER_PASSWORD, HELPER_PASSWORD, OTHER_PASSWORD
#
# Secrets are never printed: tokens and the key are replaced with placeholders in every
# printed line, auth responses are not printed at all. Secrets are passed to curl through
# a mode-600 temp file (-H @file) and stdin, so they do not show up in `ps`.
#
# Deletes nothing and does not touch the schema. The only data change: one helper dose mark
# for today (step 7.1). Steps 3, 4 and 9.3 send the current values, so even a broken policy
# would not change the data. Steps 9.4–9.6 would also be stopped by foreign keys / unique,
# and 9.7 reuses the medication already marked in 7.1 (spec 012).
#
# Exit code: 0 — no FAIL, 1 — at least one FAIL or setup error.

set -uo pipefail

# ---------------------------------------------------------------------------
# Setup
# ---------------------------------------------------------------------------
fail_setup() {
  printf 'Ошибка подготовки: %s\n' "$1" >&2
  exit 1
}

for name in NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY OWNER_PASSWORD HELPER_PASSWORD OTHER_PASSWORD; do
  if [[ -z "${!name:-}" ]]; then
    fail_setup "Не задана переменная $name. Задайте её в терминале (например, read -rs $name && export $name) и запустите снова."
  fi
done
command -v curl >/dev/null 2>&1 || fail_setup "не найден curl."

BASE_URL="${NEXT_PUBLIC_SUPABASE_URL%/}"
KEY="$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
TOKEN_OWNER=""
TOKEN_HELPER=""
TOKEN_OTHER=""

TMP_DIR="$(mktemp -d)" || fail_setup "не удалось создать временную папку."
chmod 700 "$TMP_DIR"
trap 'rm -rf "$TMP_DIR"' EXIT
umask 077

# Moscow day, as taken_on in the database (GNU date, then BSD/macOS date).
TODAY="$(TZ=Europe/Moscow date +%F)"

# "YYYY-MM-DD" -> seconds at UTC midnight (GNU date, then BSD/macOS date).
epoch_day() {
  date -u -d "$1" +%s 2>/dev/null || date -u -j -f %F "$1" +%s
}
YESTERDAY="$(TZ=Europe/Moscow date -d yesterday +%F 2>/dev/null || TZ=Europe/Moscow date -v-1d +%F)"

# Replaces every secret in the text with its placeholder.
redact() {
  local s="$1"
  [[ -n "$TOKEN_OWNER" ]] && s="${s//"$TOKEN_OWNER"/<TOKEN_OWNER>}"
  [[ -n "$TOKEN_HELPER" ]] && s="${s//"$TOKEN_HELPER"/<TOKEN_HELPER>}"
  [[ -n "$TOKEN_OTHER" ]] && s="${s//"$TOKEN_OTHER"/<TOKEN_OTHER>}"
  s="${s//"$KEY"/<PUBLISHABLE_KEY>}"
  printf '%s' "$s"
}

json_escape() {
  local s="${1//\\/\\\\}"
  printf '%s' "${s//\"/\\\"}"
}

urlencode() {
  local LC_ALL=C s="$1" out="" c i
  for ((i = 0; i < ${#s}; i++)); do
    c="${s:i:1}"
    case "$c" in
      [a-zA-Z0-9.~_-]) out+="$c" ;;
      *) out+="$(printf '%%%02X' "'$c")" ;;
    esac
  done
  printf '%s' "$out"
}

uuids() {
  grep -oE '"(id|medication_id)" *: *"[0-9a-f-]{36}"' | grep -oE '[0-9a-f-]{36}'
}

# Header file per identity: apikey, and Authorization when signed in.
write_headers() {
  local who="$1" token="$2"
  {
    printf 'apikey: %s\n' "$KEY"
    printf 'Content-Type: application/json\n'
    [[ -n "$token" ]] && printf 'Authorization: Bearer %s\n' "$token"
  } >"$TMP_DIR/h_$who"
}

write_headers anon ""

# Signs in and stores the token; prints nothing secret.
login() {
  local who="$1" email="$2" password="$3" status token user_id
  local body
  body="$(printf '{"email":"%s","password":"%s"}' "$(json_escape "$email")" "$(json_escape "$password")")"
  status="$(curl -sS -o "$TMP_DIR/login_$who" -w '%{http_code}' -X POST \
    "$BASE_URL/auth/v1/token?grant_type=password" -H @"$TMP_DIR/h_anon" --data-binary @- <<<"$body" 2>/dev/null)" || status="000"
  token="$(sed -n 's/.*"access_token" *: *"\([^"]*\)".*/\1/p' "$TMP_DIR/login_$who")"
  user_id="$(uuids <"$TMP_DIR/login_$who" | head -n1)"
  rm -f "$TMP_DIR/login_$who" # holds the refresh token
  if [[ "$status" != "200" || -z "$token" ]]; then
    fail_setup "не удалось войти как $email: HTTP $status (проверьте пароль и что пользователь есть в Supabase Auth)."
  fi
  printf -v "TOKEN_${who^^}" '%s' "$token"
  printf -v "ID_${who^^}" '%s' "$user_id"
  write_headers "$who" "$token"
  printf 'Вход: %s — HTTP %s, токен получен (%s)\n' "$email" "$status" "<TOKEN_${who^^}>"
}

STATUS=""
BODY=""

# Raw request: sets STATUS and BODY. who: anon | owner | helper | other.
call() {
  local who="$1" method="$2" path="$3" data="${4:-}" prefer="${5:-}"
  local args=(-sS -o "$TMP_DIR/body" -w '%{http_code}' -X "$method" "$BASE_URL$path" -H @"$TMP_DIR/h_$who")
  [[ -n "$prefer" ]] && args+=(-H "Prefer: $prefer")
  rm -f "$TMP_DIR/body" # a failed curl must not leave the previous response
  if [[ -n "$data" ]]; then
    STATUS="$(curl "${args[@]}" --data-binary @- <<<"$data" 2>/dev/null)" || STATUS="000"
  else
    STATUS="$(curl "${args[@]}" 2>/dev/null)" || STATUS="000"
  fi
  BODY="$(cat "$TMP_DIR/body" 2>/dev/null || true)"
}

# ---------------------------------------------------------------------------
# Checks
# ---------------------------------------------------------------------------
SUMMARY=()
FAILS=0
SKIPS=0

# One rule: "STATUS=BODY_RULE"; BODY_RULE: [] (empty array) | nonempty (array with rows) | any |
# a Postgres error code.
matches() {
  local rule="$1" want_status="${1%%=*}" want_body="${1#*=}" trimmed
  [[ "$STATUS" == "$want_status" ]] || return 1
  case "$want_body" in
    any) return 0 ;;
    "[]")
      trimmed="$(tr -d '[:space:]' <<<"$BODY")"
      [[ "$trimmed" == "[]" ]]
      ;;
    nonempty)
      trimmed="$(tr -d '[:space:]' <<<"$BODY")"
      [[ "$trimmed" == \[\{* ]]
      ;;
    *) grep -Eq "\"code\" *: *\"$want_body\"" <<<"$BODY" ;;
  esac
}

describe_rules() {
  local out="" rule
  for rule in "$@"; do
    [[ -n "$out" ]] && out+=" или "
    if [[ "${rule#*=}" == "any" ]]; then out+="${rule%%=*}"; else out+="${rule%%=*} ${rule#*=}"; fi
  done
  printf '%s' "$out"
}

got_code() {
  local code
  code="$(grep -oE '"code" *: *"[^"]*"' <<<"$BODY" | head -n1 | grep -oE '"[^"]*"$' | tr -d '"')"
  if [[ -n "$code" ]]; then printf '%s %s' "$STATUS" "$code"
  elif [[ "$(tr -d '[:space:]' <<<"$BODY")" == "[]" ]]; then printf '%s []' "$STATUS"
  else printf '%s' "$STATUS"; fi
}

# check <id> <description> <who> <method> <path> <data> <prefer> <note-on-fail> <rule>...
check() {
  local id="$1" desc="$2" who="$3" method="$4" path="$5" data="$6" prefer="$7" hint="$8"
  shift 8
  local rules=("$@") ok=1 rule expected got verdict
  call "$who" "$method" "$path" "$data" "$prefer"
  for rule in "${rules[@]}"; do
    if matches "$rule"; then ok=0; break; fi
  done
  expected="$(describe_rules "${rules[@]}")"
  got="$(got_code)"
  if ((ok == 0)); then verdict="OK"; else verdict="FAIL"; FAILS=$((FAILS + 1)); fi

  printf '\n── %s. %s\n' "$id" "$desc"
  printf '   Кто: %s\n' "$who"
  printf '   Запрос: %s %s\n' "$method" "$(redact "/${path#/}")"
  if [[ "$who" == "anon" ]]; then
    printf '   Заголовки: apikey: <PUBLISHABLE_KEY>\n'
  else
    printf '   Заголовки: apikey: <PUBLISHABLE_KEY>, Authorization: Bearer <TOKEN_%s>\n' "${who^^}"
  fi
  [[ -n "$prefer" ]] && printf '   Prefer: %s\n' "$prefer"
  [[ -n "$data" ]] && printf '   Тело запроса: %s\n' "$(redact "$data")"
  printf '   HTTP-статус: %s\n' "$STATUS"
  printf '   Ответ: %s\n' "$(redact "${BODY:-<пусто>}")"
  printf '   Ожидалось: %s · получилось: %s → %s\n' "$expected" "$got" "$verdict"
  [[ "$verdict" == "FAIL" && -n "$hint" ]] && printf '   ! %s\n' "$hint"
  SUMMARY+=("$(printf '%-4s %-5s ожидалось: %s · получилось: %s — %s' "$id" "$verdict" "$expected" "$got" "$desc")")
}

skip() {
  local id="$1" desc="$2"
  SKIPS=$((SKIPS + 1))
  printf '\n── %s. %s\n   SKIPPED\n' "$id" "$desc"
  SUMMARY+=("$(printf '%-4s %-7s — %s' "$id" "SKIPPED" "$desc")")
}

# ---------------------------------------------------------------------------
# Sign in and find the seed course
# ---------------------------------------------------------------------------
printf 'PetHelp · проверка доступа в обход интерфейса\nСервер: %s\nДень по Москве: %s\n\n' "$BASE_URL" "$TODAY"

ID_OWNER="" ID_HELPER="" ID_OTHER=""
login owner "owner@pethelp.test" "$OWNER_PASSWORD"
login helper "helper@pethelp.test" "$HELPER_PASSWORD"
login other "other@pethelp.test" "$OTHER_PASSWORD"
[[ -n "$ID_HELPER" ]] || fail_setup "в ответе входа helper@pethelp.test нет id пользователя."

call owner GET "/rest/v1/courses?select=id,title&title=eq.$(urlencode "Лечение Рони")&limit=1"
COURSE_ID="$(uuids <<<"$BODY" | head -n1)"
[[ "$STATUS" == "200" && -n "$COURSE_ID" ]] ||
  fail_setup "owner не видит курс «Лечение Рони» (HTTP $STATUS). Выполните supabase/seed.sql в SQL Editor."
COURSE_TITLE="$(sed -n 's/.*"title" *: *"\(\([^"\\]\|\\.\)*\)".*/\1/p' <<<"$BODY")"

call owner GET "/rest/v1/courses?select=pet_id,start_date&id=eq.$COURSE_ID"
PET_ID="$(sed -n 's/.*"pet_id" *: *"\([0-9a-f-]\{36\}\)".*/\1/p' <<<"$BODY")"
START_DATE="$(sed -n 's/.*"start_date" *: *"\([0-9-]\{10\}\)".*/\1/p' <<<"$BODY")"
[[ -n "$PET_ID" ]] || fail_setup "у курса «Лечение Рони» нет pet_id (HTTP $STATUS). Примените миграцию design_schema."

call owner GET "/rest/v1/pets?select=name&id=eq.$PET_ID"
PET_NAME="$(sed -n 's/.*"name" *: *"\(\([^"\\]\|\\.\)*\)".*/\1/p' <<<"$BODY")"
[[ -n "$PET_NAME" ]] || fail_setup "owner не видит питомца курса «Лечение Рони» (HTTP $STATUS)."

# A pet id that belongs to nobody: an attempt to attach a course to a foreign pet.
FOREIGN_PET_ID="00000000-0000-4000-8000-000000000000"

# Today's day of the course and its plan stage: steps 7.1 and 9.7 mark a medication of this stage
# (markDose in the app refuses other stages, so the check marks only what the screen shows).
[[ -n "$START_DATE" ]] || fail_setup "не удалось прочитать дату начала курса «Лечение Рони» (HTTP $STATUS)."
COURSE_DAY=$(( ($(epoch_day "$TODAY") - $(epoch_day "$START_DATE")) / 86400 + 1 ))
call owner GET "/rest/v1/course_stages?select=id&course_id=eq.$COURSE_ID&day_from=lte.$COURSE_DAY&day_to=gte.$COURSE_DAY"
STAGE_ID="$(uuids <<<"$BODY" | head -n1)"
[[ -n "$STAGE_ID" ]] ||
  fail_setup "у курса «Лечение Рони» нет этапа на сегодня (день $COURSE_DAY, HTTP $STATUS). Запустите supabase/seed.sql заново: даты демо сдвигаются от дня запуска."

call owner GET "/rest/v1/medications?select=id&course_id=eq.$COURSE_ID&stage_id=eq.$STAGE_ID&order=dose_time"
mapfile -t MED_IDS < <(uuids <<<"$BODY")
((${#MED_IDS[@]} > 0)) || fail_setup "у этапа курса «Лечение Рони» на сегодня нет препаратов (HTTP $STATUS)."
FIRST_MED="${MED_IDS[0]}"

call owner GET "/rest/v1/medications?select=dose&id=eq.$FIRST_MED"
FIRST_DOSE="$(sed -n 's/.*"dose" *: *"\(\([^"\\]\|\\.\)*\)".*/\1/p' <<<"$BODY")"

# Helper sees today's marks of the course: pick a medication with no mark yet.
call helper GET "/rest/v1/dose_marks?select=medication_id&taken_on=eq.$TODAY&medication_id=in.($(IFS=,; printf '%s' "${MED_IDS[*]}"))"
MARKED="$(uuids <<<"$BODY")"
MARK_MED=""
for med in "${MED_IDS[@]}"; do
  if ! grep -qx "$med" <<<"$MARKED"; then MARK_MED="$med"; break; fi
done

printf 'Курс «Лечение Рони»: %s; питомец: %s; день курса: %s; препаратов этапа: %s; без отметки сегодня: %s\n' \
  "$COURSE_ID" "$PET_ID" "$COURSE_DAY" "${#MED_IDS[@]}" "${MARK_MED:-нет}"

# ---------------------------------------------------------------------------
# 1–8
# ---------------------------------------------------------------------------
DENIED=("401=42501" "403=42501")

check 1.1 "Без входа: чтение курсов" anon GET "/rest/v1/courses?select=*" "" "" \
  "anon может читать courses — проверьте revoke в миграции RLS." "${DENIED[@]}"
check 1.2 "Без входа: чтение отметок приёма" anon GET "/rest/v1/dose_marks?select=*" "" "" \
  "anon может читать dose_marks — проверьте revoke в миграции RLS." "${DENIED[@]}"

check 2.1 "other (не участник) читает курсы" other GET "/rest/v1/courses?select=*" "" "" \
  "other видит курсы, где он не участник." "200=[]"
check 2.2 "other (не участник) читает препараты" other GET "/rest/v1/medications?select=*" "" "" \
  "other видит препараты чужих курсов." "200=[]"

check 3 "other меняет название курса Рони (то же значение)" other PATCH "/rest/v1/courses?id=eq.$COURSE_ID" \
  "{\"title\":\"$COURSE_TITLE\"}" "return=representation" \
  "other смог изменить чужой курс — политика courses_update_owner не работает." "200=[]" "${DENIED[@]}"

check 4 "helper меняет дозу препарата Рони (то же значение)" helper PATCH "/rest/v1/medications?id=eq.$FIRST_MED" \
  "{\"dose\":\"$FIRST_DOSE\"}" "return=representation" \
  "helper смог изменить препарат — правит только владелец." "200=[]" "${DENIED[@]}"

check 5.1 "helper добавляет себя владельцем в курс Рони" helper POST "/rest/v1/course_members" \
  "{\"course_id\":\"$COURSE_ID\",\"user_id\":\"$ID_HELPER\",\"role\":\"owner\"}" "return=minimal" \
  "Отказ не из-за прав: 409 значит, что право на insert в course_members есть." "${DENIED[@]}"
check 5.2 "helper меняет свою роль на owner" helper PATCH \
  "/rest/v1/course_members?course_id=eq.$COURSE_ID&user_id=eq.$ID_HELPER" \
  "{\"role\":\"owner\"}" "return=representation" \
  "Проверьте в SQL Editor роль helper в курсе Рони: она должна быть helper." "${DENIED[@]}"

check 6.1 "owner создаёт питомца с пустой кличкой напрямую" owner POST "/rest/v1/pets" \
  "{\"name\":\"\",\"species\":\"cat\"}" \
  "return=minimal" \
  "База приняла питомца с пустой кличкой: удалите его вручную в Table Editor (pets)." "400=23514"
check 6.2 "owner создаёт курс с концом раньше начала напрямую" owner POST "/rest/v1/courses" \
  "{\"pet_id\":\"$PET_ID\",\"title\":\"Проверка безопасности\",\"start_date\":\"$TODAY\",\"end_date\":\"$YESTERDAY\"}" \
  "return=minimal" \
  "База приняла курс: удалите тестовый курс «Проверка безопасности» вручную на /courses." "400=23514"

if [[ -z "$MARK_MED" ]]; then
  printf '\nНет неотмеченного препарата на сегодня — добавьте препарат в курс через форму и запустите снова.\n'
  skip 7.1 "helper отмечает приём (первый раз)"
  skip 7.2 "helper отмечает тот же приём второй раз"
  skip 8.1 "helper отмечает приём с подставным taken_at"
  skip 8.2 "helper отмечает приём с подставным taken_on"
else
  check 7.1 "helper отмечает приём (первый раз)" helper POST "/rest/v1/dose_marks" \
    "{\"medication_id\":\"$MARK_MED\"}" "return=minimal" \
    "helper не может отметить приём своего курса." "201=any"
  check 7.2 "helper отмечает тот же приём второй раз" helper POST "/rest/v1/dose_marks" \
    "{\"medication_id\":\"$MARK_MED\"}" "return=minimal" \
    "Повторная отметка принята — нет unique (medication_id, taken_on)." "409=23505"
  # Same medication as 7: even with a wider grant, unique and the policy keep out a new row.
  check 8.1 "helper отмечает приём с подставным taken_at" helper POST "/rest/v1/dose_marks" \
    "{\"medication_id\":\"$MARK_MED\",\"taken_at\":\"2020-01-01T00:00:00Z\"}" "return=minimal" \
    "Колонка taken_at доступна для записи — grant шире, чем medication_id." "${DENIED[@]}"
  check 8.2 "helper отмечает приём с подставным taken_on (вчера)" helper POST "/rest/v1/dose_marks" \
    "{\"medication_id\":\"$MARK_MED\",\"taken_on\":\"$YESTERDAY\"}" "return=minimal" \
    "Колонка taken_on доступна для записи — grant шире, чем medication_id." "${DENIED[@]}"
fi

# ---------------------------------------------------------------------------
# 9. Pets, plan stages and the dose mark status (spec 012)
# ---------------------------------------------------------------------------
check 9.1 "other (не участник) читает питомца owner" other GET "/rest/v1/pets?select=*&id=eq.$PET_ID" "" "" \
  "other видит чужого питомца — проверьте политику pets_select_owner_or_member." "200=[]"
check 9.2 "helper читает питомца общего курса" helper GET "/rest/v1/pets?select=id,name&id=eq.$PET_ID" "" "" \
  "helper не видит питомца своего курса — проверьте can_read_pet." "200=nonempty"
check 9.3 "helper меняет кличку питомца (то же значение)" helper PATCH "/rest/v1/pets?id=eq.$PET_ID" \
  "{\"name\":\"$PET_NAME\"}" "return=representation" \
  "helper смог изменить питомца — меняет только владелец." "200=[]" "${DENIED[@]}"
check 9.4 "owner создаёт курс с чужим pet_id" owner POST "/rest/v1/courses" \
  "{\"pet_id\":\"$FOREIGN_PET_ID\",\"title\":\"Проверка безопасности\",\"start_date\":\"$TODAY\",\"end_date\":\"$TODAY\"}" \
  "return=minimal" \
  "Отказ не из-за политики (23503 — сработал только внешний ключ): проверьте with check у courses_insert_self_owner." \
  "${DENIED[@]}"
check 9.5 "helper создаёт курс на питомца owner" helper POST "/rest/v1/courses" \
  "{\"pet_id\":\"$PET_ID\",\"title\":\"Проверка безопасности\",\"start_date\":\"$TODAY\",\"end_date\":\"$TODAY\"}" \
  "return=minimal" \
  "Отказ не из-за политики (23503 — сработал только внешний ключ): проверьте is_pet_owner в courses_insert_self_owner." \
  "${DENIED[@]}"
check 9.6 "helper создаёт этап в курсе Рони" helper POST "/rest/v1/course_stages" \
  "{\"course_id\":\"$COURSE_ID\",\"day_from\":1,\"day_to\":1}" "return=minimal" \
  "Отказ не из-за прав (409 — сработал только unique): проверьте политику course_stages_insert_owner." \
  "${DENIED[@]}"
if [[ -z "$MARK_MED" ]]; then
  skip 9.7 "helper отмечает приём со статусом не из списка"
else
  check 9.7 "helper отмечает приём со статусом не из списка" helper POST "/rest/v1/dose_marks" \
    "{\"medication_id\":\"$MARK_MED\",\"status\":\"lost\"}" "return=minimal" \
    "Статус не проверяется (409 — сработал только unique): нет dose_marks_status_check или нет grant на status." \
    "400=23514"
fi

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
printf '\n══ Сводка: ожидалось / получилось\n'
printf '%s\n' "${SUMMARY[@]}"
printf '\nВсего: %s · FAIL: %s · SKIPPED: %s\n' "${#SUMMARY[@]}" "$FAILS" "$SKIPS"
((FAILS == 0)) || exit 1
exit 0
