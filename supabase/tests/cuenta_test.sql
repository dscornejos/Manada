begin;
-- Borrar la cuenta propia: qué se va, qué se queda y cuándo no se puede.
create schema t;
grant usage on schema t to authenticated, anon;
create function t.igual(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;
create function t.falla(what text, want text) returns void language plpgsql as $$
begin
  begin perform public.delete_my_account();
  exception when others then
    if sqlerrm not like want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, sqlerrm; end if;
    return;
  end;
  raise exception 'FALLA %: no dio error', what;
end $$;
create function t.soy(who int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || who, true) $$;
create function t.id(who int) returns uuid language sql as
  $$ select ('00000000-0000-0000-0000-00000000000' || who)::uuid $$;

-- 1 Ana, 2 Beto, 3 Caro
insert into auth.users (id) select t.id(n) from generate_series(1, 3) n;
select t.soy(1);
create temp table p as
  select public.create_pet('Sola', 'cat') as sola, public.create_pet('Luna', 'dog') as luna;
select t.soy(2);
create temp table ajena as select public.create_pet('Ajena', 'dog') as id;
grant select on p, ajena to authenticated;
insert into public.pet_members select luna, t.id(2), 'caregiver' from p;
insert into public.pet_members select id, t.id(1), 'caregiver' from ajena;

-- Lo que Ana anotó en Luna, y un cuidado que le toca en la mascota de Beto.
select t.soy(1);
set local role authenticated;
insert into public.expenses (pet_id, amount, category, spent_on, paid_by)
  select luna, 50, 'vet', current_date, t.id(1) from p;
insert into public.weights (pet_id, weighed_on, kg) select sola, current_date, 4 from p;
insert into public.care_plans (pet_id, kind, title, starts_on, repeat_every, repeat_unit, assigned_to)
  select luna, 'bath', 'Baño', current_date, 1, 'week', t.id(1) from p;
insert into public.care_plans (pet_id, kind, title, starts_on, repeat_every, repeat_unit, assigned_to)
  select id, 'bath', 'Baño', current_date, 1, 'week', t.id(1) from ajena;
select public.complete_care_event(id) from public.care_events
  where pet_id = (select luna from p) order by due_on limit 1;
select public.register_push_subscription('https://push.example/ana', 'a', 'b');

-- Única dueña de una mascota compartida: no se borra nada.
select t.falla('única dueña', 'last_owner');
select t.igual('sigue todo', (select count(*)::int from public.pets), 3);

-- Con otra persona dueña ya puede, pero no si quedan archivos de la mascota que se borra.
update public.pet_members set role = 'owner' where pet_id = (select luna from p) and user_id = t.id(2);
insert into storage.objects (bucket_id, name) select 'pets', sola || '/foto.jpg' from p;
select t.falla('quedan archivos', 'files_remaining');
delete from storage.objects;
-- Los archivos de una mascota compartida se quedan con ella.
insert into storage.objects (bucket_id, name) select 'pets', luna || '/foto.jpg' from p;
select public.delete_my_account();
reset role;

select t.igual('sin cuenta', (select count(*)::int from auth.users where id = t.id(1)), 0);
select t.igual('sin perfil', (select count(*)::int from public.profiles where id = t.id(1)), 0);
select t.igual('sin dispositivos', (select count(*)::int from public.push_subscriptions), 0);
select t.igual('Sola se borró', (select count(*)::int from public.pets where id = (select sola from p)), 0);
select t.igual('y su peso', (select count(*)::int from public.weights), 0);
select t.igual('Luna y Ajena siguen', (select count(*)::int from public.pets), 2);
select t.igual('Luna queda con Beto', (select array_agg(user_id) from public.pet_members
  where pet_id = (select luna from p)), array[t.id(2)]);
select t.igual('el gasto se conserva, sin nombre', (select count(*)::int from public.expenses
  where amount = 50 and paid_by is null and created_by is null), 1);
select t.igual('lo hecho se conserva, sin nombre', (select count(*)::int from public.care_events
  where status = 'done' and done_by is null), 1);
select t.igual('nada queda a su cargo', (select count(*)::int from public.care_events where assigned_to is not null)
  + (select count(*)::int from public.care_plans where assigned_to is not null), 0);
select t.igual('el archivo de Luna sigue', (select count(*)::int from storage.objects), 1);

-- Otra persona sin mascotas también puede; repetir no afecta a nadie más.
select t.soy(3);
set local role authenticated;
select public.delete_my_account();
select public.delete_my_account();
reset role;
select t.igual('queda solo Beto', (select array_agg(id) from auth.users), array[t.id(2)]);

-- Sin sesión, no.
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
select t.falla('sin sesión', '%permission denied%');
rollback;
