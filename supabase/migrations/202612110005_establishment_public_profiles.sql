alter table public.establishments
  add column if not exists tagline text not null default '' check (char_length(tagline) <= 120),
  add column if not exists city text not null default '' check (char_length(city) <= 100),
  add column if not exists address text not null default '' check (char_length(address) <= 180),
  add column if not exists opening_hours text not null default '' check (char_length(opening_hours) <= 180);

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('establishment-assets', 'establishment-assets', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "public reads establishment assets" on storage.objects;
create policy "public reads establishment assets" on storage.objects
  for select to anon, authenticated using (bucket_id = 'establishment-assets');

drop policy if exists "members upload establishment assets" on storage.objects;
create policy "members upload establishment assets" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'establishment-assets'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.can_manage_establishment(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "members update establishment assets" on storage.objects;
create policy "members update establishment assets" on storage.objects
  for update to authenticated using (
    bucket_id = 'establishment-assets'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.can_manage_establishment(((storage.foldername(name))[1])::uuid)
  ) with check (
    bucket_id = 'establishment-assets'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.can_manage_establishment(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "members delete establishment assets" on storage.objects;
create policy "members delete establishment assets" on storage.objects
  for delete to authenticated using (
    bucket_id = 'establishment-assets'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.can_manage_establishment(((storage.foldername(name))[1])::uuid)
  );

notify pgrst, 'reload schema';
