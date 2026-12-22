-- Stündlich die fälligen Kalender abgleichen (jedes Team alle sechs Stunden).
-- Läuft zuletzt, wenn die Funktion «calendar» steht. Der Aufruf braucht keinen
-- Schlüssel: Er stösst nur an, was ohnehin fällig ist.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('kalender-abgleich', '17 * * * *', $$
  select net.http_post(
    url := 'https://hkbvawepjbmgpghdtaro.supabase.co/functions/v1/calendar',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{"action": "tick"}'::jsonb
  )
$$);
