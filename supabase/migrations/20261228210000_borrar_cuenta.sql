-- Cada persona puede borrar su propia cuenta.
--   Mascotas que cuida sola: se borran con todo su historial.
--   Mascotas compartidas: siguen con los demás; lo que anotó queda como "Exmiembro".
--   Si es la única dueña de una mascota compartida, antes nombra a otra: aquí no se decide por ella.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  solas uuid[];
begin
  if me is null then raise exception 'not_authenticated' using errcode = '42501'; end if;

  -- Con sus mascotas bloqueadas, nadie entra ni cambia de rol mientras tanto.
  perform 1 from public.pets
    where id in (select pet_id from public.pet_members where user_id = me)
    order by id for update;

  if exists (
    select 1 from public.pet_members mio
    where mio.user_id = me and mio.role = 'owner'
      and exists (select 1 from public.pet_members o
                  where o.pet_id = mio.pet_id and o.user_id <> me)
      and not exists (select 1 from public.pet_members o
                      where o.pet_id = mio.pet_id and o.user_id <> me and o.role = 'owner')
  ) then
    raise exception 'last_owner' using errcode = 'P0001';
  end if;

  select coalesce(array_agg(mio.pet_id), '{}') into solas from public.pet_members mio
    where mio.user_id = me
      and not exists (select 1 from public.pet_members o
                      where o.pet_id = mio.pet_id and o.user_id <> me);

  -- Los archivos se borran antes, desde la app: después nadie tendría permiso sobre ellos.
  if exists (select 1 from storage.objects
             where bucket_id = 'pets' and split_part(name, '/', 1) = any (solas::text[])) then
    raise exception 'files_remaining' using errcode = 'P0001';
  end if;

  delete from public.pets where id = any (solas);
  delete from public.pet_members where user_id = me;
  delete from auth.users where id = me;
end $$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
