-- Einladungen: «Weiss noch nicht» als eigene Antwort, damit man später entscheidet
alter table public.invitations drop constraint if exists invitations_status_check;
alter table public.invitations add constraint invitations_status_check
  check (status in ('open', 'going', 'maybe', 'declined'));
notify pgrst, 'reload schema';
