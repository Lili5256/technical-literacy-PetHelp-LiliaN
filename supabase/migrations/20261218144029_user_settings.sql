-- Personal settings of the profile screen (docs/specs/019_profile.md, Figma frame 71:373):
-- phone, notifications switch (only the choice is stored, nothing is sent) and email for reports.
-- Only the user reads and changes their own row. Plus a length limit for profiles.display_name.

begin;

-- ---------------------------------------------------------------------------
-- 1. user_settings: one row per user, created on the first save (upsert by user_id)
-- ---------------------------------------------------------------------------
create table public.user_settings (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  phone text,
  notifications_enabled boolean not null default false,
  report_email text,
  updated_at timestamptz not null default now(),
  constraint user_settings_phone_check check (char_length(phone) <= 20),
  constraint user_settings_report_email_check check (char_length(report_email) <= 254)
);

comment on table public.user_settings is
  'Private settings of a user: phone, notifications choice, email for reports. Visible only to the user.';
comment on column public.user_settings.notifications_enabled is
  'The user''s choice only; no notifications are sent yet.';

-- Keeps updated_at current on every change.
create function public.touch_user_settings()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger on_user_settings_updated
  before update on public.user_settings
  for each row execute function public.touch_user_settings();

revoke execute on function public.touch_user_settings() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. RLS and grants: own row only, no delete (the row goes with the user by cascade)
-- ---------------------------------------------------------------------------
alter table public.user_settings enable row level security;

revoke all on table public.user_settings from anon, authenticated;

grant select on table public.user_settings to authenticated;
grant insert (user_id, phone, notifications_enabled, report_email) on table public.user_settings to authenticated;
-- user_id is not updatable: a row cannot be handed over to another user.
grant update (phone, notifications_enabled, report_email) on table public.user_settings to authenticated;

create policy user_settings_select_self
  on public.user_settings for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy user_settings_insert_self
  on public.user_settings for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy user_settings_update_self
  on public.user_settings for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 3. profiles.display_name: at most 60 characters for new and changed names
-- ---------------------------------------------------------------------------
-- not valid: existing rows (names taken from the email before «@») are not checked.
alter table public.profiles
  add constraint profiles_display_name_check check (char_length(display_name) <= 60) not valid;

commit;
