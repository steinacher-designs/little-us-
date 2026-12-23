-- Realtime (respektiert RLS) und privater Fotospeicher
alter publication supabase_realtime add table public.events, public.step_days, public.workouts;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', false, 5242880, array['image/jpeg']) on conflict (id) do nothing;
create policy "fotos lesen" on storage.objects for select to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select public.my_world())::text);
create policy "fotos schreiben" on storage.objects for insert to authenticated with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select public.my_world())::text and (storage.foldername(name))[2] = (select auth.uid())::text);
create policy "eigene fotos loeschen" on storage.objects for delete to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select public.my_world())::text and (storage.foldername(name))[2] = (select auth.uid())::text);
