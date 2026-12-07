-- UNDERGROUND — allow the Valve Room theme (assets/themes/valve-room) next to Monochrome Modular.
-- Run in Supabase SQL Editor after deploying the matching application code. Safe to re-run.
-- Only widens the allow-list; the active theme stays whatever the admin last applied.
create or replace function public.ug_theme_id_ok(p_id text)
returns boolean
language sql
immutable
set search_path = ''
as $fn$
  select p_id in ('monochrome-modular', 'valve-room');
$fn$;
revoke all on function public.ug_theme_id_ok(text) from public, anon, service_role;
grant execute on function public.ug_theme_id_ok(text) to authenticated;
