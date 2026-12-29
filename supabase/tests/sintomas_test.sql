begin;
-- Bitácora de síntomas: quién anota, quién corrige y qué acepta la base.
create schema t;
grant usage on schema t to authenticated, anon;
create function t.igual(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;
create function t.falla(what text, stmt text, want text) returns void language plpgsql as $$
begin
  begin execute stmt;
  exception when others then
    if sqlstate = want then return; end if;
    raise exception 'FALLA %: esperaba %, obtuvo % %', what, want, sqlstate, sqlerrm;
  end;
  raise exception 'FALLA %: no dio error', what;
end $$;
create function t.filas(stmt text) returns int language plpgsql as $$
declare n int; begin execute stmt; get diagnostics n = row_count; return n; end $$;
create function t.soy(who int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || who, true) $$;
create function t.id(who int) returns uuid language sql as
  $$ select ('00000000-0000-0000-0000-00000000000' || who)::uuid $$;

-- 1 dueña, 2 cuidador, 3 solo lectura, 4 extraña con su propia mascota
insert into auth.users (id) select t.id(n) from generate_series(1, 4) n;
create temp table p (luna uuid, ajena uuid);
grant select on p to authenticated, anon;
select t.soy(4);
insert into p (ajena) select public.create_pet('Ajena', 'cat');
select t.soy(1);
update p set luna = public.create_pet('Luna', 'dog');
insert into public.pet_members select luna, t.id(2), 'caregiver' from p;
insert into public.pet_members select luna, t.id(3), 'viewer' from p;

set local role authenticated;
insert into public.symptoms (id, pet_id, kind, occurred_on, occurred_at, photo_path)
  select t.id(1), luna, 'vomit', '2026-12-28', '15:20', luna || '/' || gen_random_uuid() || '.jpg' from p;

select t.soy(2);
insert into public.symptoms (id, pet_id, kind, title, occurred_on)
  select t.id(2), luna, 'other', 'Estornudos', '2026-12-28' from p;
select t.igual('cuidador ve todo', (select count(*)::int from public.symptoms), 2);
select t.igual('queda quién anotó', (select created_by from public.symptoms where id = t.id(2)), t.id(2));
select t.igual('cuidador corrige lo suyo', t.filas($$update public.symptoms set note = 'x' where id = t.id(2)$$), 1);
select t.igual('cuidador no corrige lo ajeno', t.filas($$update public.symptoms set note = 'x' where id = t.id(1)$$), 0);
select t.igual('cuidador no borra lo ajeno', t.filas($$delete from public.symptoms where id = t.id(1)$$), 0);
select t.falla('no finge autor', $$insert into public.symptoms (pet_id, kind, occurred_on, created_by) select luna, 'vomit', '2026-12-28', t.id(1) from p$$, '42501');
select t.falla('no escribe en mascota ajena', $$insert into public.symptoms (pet_id, kind, occurred_on) select ajena, 'vomit', '2026-12-28' from p$$, '42501');
select t.falla('no mueve a otra mascota', $$update public.symptoms set pet_id = (select ajena from p)$$, '42501');

-- Lo que la app valida también lo exige la base.
select t.falla('otro sin nombre', $$insert into public.symptoms (pet_id, kind, occurred_on) select luna, 'other', '2026-12-28' from p$$, '23514');
select t.falla('nombre de más', $$insert into public.symptoms (pet_id, kind, title, occurred_on) select luna, 'vomit', 'x', '2026-12-28' from p$$, '23514');
select t.falla('fecha infinita', $$insert into public.symptoms (pet_id, kind, occurred_on) select luna, 'vomit', 'infinity' from p$$, '23514');
select t.falla('foto de otra mascota', $$insert into public.symptoms (pet_id, kind, occurred_on, photo_path) select luna, 'vomit', '2026-12-28', ajena || '/' || gen_random_uuid() || '.jpg' from p$$, '23514');
select t.falla('foto en PDF', $$insert into public.symptoms (pet_id, kind, occurred_on, photo_path) select luna, 'vomit', '2026-12-28', luna || '/' || gen_random_uuid() || '.pdf' from p$$, '23514');

select t.soy(3);
select t.igual('lectura ve todo', (select count(*)::int from public.symptoms), 2);
select t.falla('lectura no anota', $$insert into public.symptoms (pet_id, kind, occurred_on) select luna, 'vomit', '2026-12-28' from p$$, '42501');
select t.igual('lectura no cambia', t.filas($$update public.symptoms set note = 'x'$$), 0);
select t.igual('lectura no borra', t.filas('delete from public.symptoms'), 0);

select t.soy(4);
select t.igual('extraña no ve', (select count(*)::int from public.symptoms), 0);
reset role; set local role anon;
select t.falla('sin cuenta no lee', 'select * from public.symptoms', '42501');

reset role; set local role authenticated;
select t.soy(1);
select t.igual('dueña corrige lo ajeno', t.filas($$update public.symptoms set note = 'y' where id = t.id(2)$$), 1);
delete from public.pet_members where user_id = t.id(2);
select t.igual('se conserva al salir quien lo anotó', (select count(*)::int from public.symptoms), 2);
select t.soy(2);
select t.igual('quien salió ya no ve', (select count(*)::int from public.symptoms), 0);
select t.soy(1);
select t.igual('dueña borra', t.filas('delete from public.symptoms'), 2);
rollback;
