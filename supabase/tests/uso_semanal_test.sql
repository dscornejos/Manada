begin;
-- La medida del piloto: familias que marcan un cuidado al menos 4 días por semana.
create schema t;
create function t.igual(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;
create function t.id(who int) returns uuid language sql as
  $$ select ('00000000-0000-0000-0000-00000000000' || who)::uuid $$;
create function t.mascota(who int, name text, created timestamptz) returns uuid language plpgsql as $$
declare new_id uuid;
begin
  perform set_config('request.jwt.claim.sub', t.id(who)::text, true);
  new_id := public.create_pet(name, 'dog');
  update public.pets set created_at = created where id = new_id;
  -- Sin activar, el plan no genera eventos: cada prueba pone los suyos.
  insert into public.care_plans (pet_id, kind, title, starts_on, active)
    values (new_id, 'other', 'Paseo', '2026-11-01', false);
  return new_id;
end $$;
-- Un cuidado que tocaba un día y, si hay hora, se cerró en ese momento.
create function t.cuidado(pet uuid, due date, closed timestamptz, how public.care_status default 'done')
returns void language sql as $$
  insert into public.care_events (plan_id, pet_id, due_on, status, done_at)
  select id, pet, due, case when closed is null then 'pending' else how end, closed
  from public.care_plans where pet_id = pet
$$;

-- 1 Ana y 2 Beto son dueños de Luna; Beto, también de Sol: una sola familia.
-- 3 Caro es dueña de Misha. 4 Dora pasea a Luna y a Misha, y no une las dos casas.
insert into auth.users (id) select t.id(n) from generate_series(1, 5) n;
create temp table p as select
  t.mascota(1, 'Luna', '2026-11-02 10:00-05') as luna,
  t.mascota(2, 'Sol', '2026-12-20 10:00-05') as sol,
  t.mascota(3, 'Misha', '2026-12-22 10:00-05') as misha;
insert into public.pet_members
  select luna, t.id(2), 'owner'::public.member_role from p
  union all select luna, t.id(4), 'caregiver' from p
  union all select misha, t.id(4), 'caregiver' from p;

-- Semana del lunes 21 al domingo 27 de diciembre.
-- Familia de Ana y Beto: 4 días entre dos mascotas; dos marcas del mismo día cuentan una vez.
-- El domingo a las 23:30 de Lima ya es lunes en UTC y sigue siendo de esta semana.
select t.cuidado(luna, '2026-12-21', '2026-12-21 08:00-05') from p;
select t.cuidado(luna, '2026-12-22', '2026-12-22 08:00-05') from p;
select t.cuidado(sol, '2026-12-22', '2026-12-22 20:00-05') from p;
select t.cuidado(sol, '2026-12-24', '2026-12-24 08:00-05') from p;
select t.cuidado(sol, '2026-12-27', '2026-12-27 23:30-05') from p;
-- Misha: tocaban 4 días, pero todo se marcó el mismo día. Lo omitido no cuenta.
select t.cuidado(misha, d, '2026-12-26 09:00-05') from p,
  unnest('{2026-12-23,2026-12-24,2026-12-25}'::date[]) d;
select t.cuidado(misha, '2026-12-26', '2026-12-25 09:00-05', 'skipped') from p;
-- Semana en curso: una marca y algo pendiente.
select t.cuidado(misha, '2026-12-28', '2026-12-28 00:10-05') from p;
select t.cuidado(misha, '2026-12-29', null) from p;

create temp table uso as select * from private.weekly_usage(3, '2026-12-30 12:00-05');
select t.igual('semana en curso', (select u::text from uso u where semana = '2026-12-28'),
  '(2026-12-28,t,2,1,0,0,1,0)');
select t.igual('semana completa', (select u::text from uso u where semana = '2026-12-21'),
  '(2026-12-21,f,2,2,1,2,1,1)');
select t.igual('antes de Misha', (select u::text from uso u where semana = '2026-12-14'),
  '(2026-12-14,f,1,0,0,0,1,0)');
select t.igual('una fila por semana', (select count(*)::int from uso), 3);
select t.igual('sin familias da ceros', (select u::text from private.weekly_usage(1, '2026-01-07 12:00-05') u),
  '(2026-01-05,t,0,0,0,0,0,0)');

-- Nadie la llama desde la app.
select t.igual('sin permiso para la app',
  has_function_privilege('authenticated', 'private.weekly_usage(int, timestamptz)', 'execute')
  or has_function_privilege('anon', 'private.weekly_usage(int, timestamptz)', 'execute'), false);
rollback;
