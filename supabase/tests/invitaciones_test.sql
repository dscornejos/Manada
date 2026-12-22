begin;
-- Quien deja de ser dueño no conserva links con los que podría volver a entrar.
create schema t;
create function t.igual(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;
create function t.soy(who int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || who, true) $$;
create function t.id(who int) returns uuid language sql as
  $$ select ('00000000-0000-0000-0000-00000000000' || who)::uuid $$;
create function t.sirve(link text) returns boolean language sql as
  $$ select exists (select 1 from public.preview_invitation(link)) $$;

insert into auth.users (id) select t.id(n) from generate_series(1, 4) n;
select t.soy(1);
create temp table p as select public.create_pet('Luna', 'dog') as id;
insert into public.pet_members select id, t.id(n), 'owner' from p, generate_series(2, 4) n;

create temp table l (quien int, link text);
insert into l select 1, token from public.create_invitation((select id from p), 'viewer');
select t.soy(2); insert into l select 2, token from public.create_invitation((select id from p), 'caregiver');
select t.soy(3); insert into l select 3, token from public.create_invitation((select id from p), 'caregiver');
select t.soy(4); insert into l select 4, token from public.create_invitation((select id from p), 'caregiver');
select t.igual('todos sirven', (select bool_and(t.sirve(link)) from l), true);

select t.soy(1);
delete from public.pet_members where user_id = t.id(2);
select t.igual('retirado: su link se anula', (select t.sirve(link) from l where quien = 2), false);
update public.pet_members set role = 'viewer' where user_id = t.id(3);
select t.igual('ya no es dueño: su link se anula', (select t.sirve(link) from l where quien = 3), false);
delete from auth.users where id = t.id(4);
select t.igual('cuenta borrada: su link se anula', (select t.sirve(link) from l where quien = 4), false);
select t.igual('los demás links siguen', (select t.sirve(link) from l where quien = 1), true);

-- Un link ya aceptado conserva su historia.
insert into auth.users (id) values (t.id(5));
select t.soy(5); select public.accept_invitation((select link from l where quien = 1));
select t.soy(1); update public.pet_members set role = 'owner' where user_id = t.id(5);
delete from public.pet_members where user_id = t.id(1);
select t.igual('lo aceptado no se marca anulado',
  (select revoked_at is null from public.pet_invitations where accepted_at is not null), true);

-- Borrar la mascota se lleva todo sin errores.
delete from public.pets;
select t.igual('sin restos', (select count(*)::int from public.pet_invitations), 0);
rollback;
