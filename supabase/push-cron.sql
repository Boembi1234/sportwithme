-- Zeitplan für die Mitteilungen. Einmal ausführen, wenn die Funktion «push»
-- steht. Jede Minute schaut die Datenbank selbst nach; die Funktion ruft sie
-- nur auf, wenn etwas fällig ist oder das Schlüsselpaar noch fehlt.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function private.push_tick() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.push_plan();
  if exists (select 1 from private.push_queue where sent_at is null and due_at <= now()) or not exists (select 1 from private.push_keys) then
    perform net.http_post(
      url := 'https://hkbvawepjbmgpghdtaro.supabase.co/functions/v1/push',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := '{"action": "tick"}'::jsonb
    );
  end if;
end $$;
revoke all on function private.push_tick() from public, anon, authenticated;

create or replace function private.push_clean() returns void
language sql security definer set search_path = '' as $$
  delete from private.push_queue where coalesce(sent_at, created_at) < now() - interval '30 days';
  -- Ein Gerät, das ein Vierteljahr nicht mehr gestartet hat, ist weg
  delete from private.push_devices where seen_at < now() - interval '90 days';
  -- Das Protokoll des Zeitplans wächst sonst um 1440 Zeilen am Tag
  delete from cron.job_run_details where end_time < now() - interval '7 days';
$$;
revoke all on function private.push_clean() from public, anon, authenticated;

select cron.schedule('mitteilungen', '* * * * *', 'select private.push_tick()');
select cron.schedule('mitteilungen-aufraeumen', '47 3 * * *', 'select private.push_clean()');
