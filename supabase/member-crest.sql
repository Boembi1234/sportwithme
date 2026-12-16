-- Wer im Team spielt, darf ein fehlendes Wappen hochladen (ersetzen bleibt Admins vorbehalten)
create policy "Mitglieder laden ein fehlendes Wappen hoch" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'team-crests'
    and private.plays_for((storage.foldername(name))[1])
    and exists (select 1 from public.teams t where t.id::text = (storage.foldername(name))[1] and t.crest_url is null)
  );
