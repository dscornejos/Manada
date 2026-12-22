-- Fotos y adjuntos. Cada archivo vive en la carpeta de su mascota: <pet_id>/<archivo>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pets', 'pets', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

create policy pets_files_select on storage.objects for select to authenticated
  using (bucket_id = 'pets' and (storage.foldername(name))[1] in
    (select id::text from private.my_pets('{owner,caregiver,viewer}') as id));
create policy pets_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'pets' and (storage.foldername(name))[1] in
    (select id::text from private.my_pets('{owner,caregiver}') as id));
create policy pets_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'pets' and (
    (storage.foldername(name))[1] in (select id::text from private.my_pets('{owner}') as id)
    or (owner_id = (select auth.uid())::text and (storage.foldername(name))[1] in
      (select id::text from private.my_pets('{caregiver}') as id))));
-- Sin política de update: un archivo no se sobrescribe, se sube otro.
