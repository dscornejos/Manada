begin;
create schema t;
create function t.igual(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;
create function t.hoy() returns date language sql stable as $$ select (now() at time zone 'America/Lima')::date $$;

insert into auth.users (id) values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
create temp table p as select public.create_pet('Luna', 'dog') as id;
insert into public.pet_members select id, '00000000-0000-0000-0000-000000000002', 'caregiver' from p;

-- Fin de mes: siempre se cuenta desde el inicio
insert into public.care_plans (id, pet_id, kind, title, starts_on, repeat_every, repeat_unit, generate_from, ends_on)
select '00000000-0000-0000-0000-0000000000a1', id, 'bath', 'Fin de mes', '2027-01-31', 1, 'month', '2027-01-01', '2027-04-30' from p;
select private.generate_care_events('00000000-0000-0000-0000-0000000000a1', 400);
select t.igual('31 ene, 28 feb, 31 mar, 30 abr',
  (select string_agg(due_on::text, ' ' order by due_on) from public.care_events where plan_id = '00000000-0000-0000-0000-0000000000a1'),
  '2027-01-31 2027-02-28 2027-03-31 2027-04-30');

-- Diario con dos horas, empezado hace años: no crea eventos viejos ni duplicados
insert into public.care_plans (id, pet_id, kind, title, starts_on, times, repeat_every, repeat_unit)
select '00000000-0000-0000-0000-0000000000a2', id, 'medication', 'Pastilla', t.hoy() - 1000, '{08:00,20:00}', 1, 'day' from p;
select private.refresh_care_events();
select t.igual('60 días más hoy, dos veces',
  (select count(*)::int from public.care_events where plan_id = '00000000-0000-0000-0000-0000000000a2'), 122);
select t.igual('nada antes de hoy',
  (select min(due_on) from public.care_events where plan_id = '00000000-0000-0000-0000-0000000000a2'), t.hoy());

-- Anual: aunque caiga lejos, siempre hay un siguiente
insert into public.care_plans (id, pet_id, kind, title, starts_on, repeat_every, repeat_unit)
select '00000000-0000-0000-0000-0000000000a3', id, 'vaccine', 'Anual', t.hoy() + 200, 1, 'year' from p;
select t.igual('un evento anual', (select count(*)::int from public.care_events where plan_id = '00000000-0000-0000-0000-0000000000a3'), 1);

-- Desde que se hizo: hacerlo tarde mueve el siguiente
insert into public.care_plans (id, pet_id, kind, title, starts_on, repeat_every, repeat_unit, repeat_from, assigned_to)
select '00000000-0000-0000-0000-0000000000a4', id, 'antiparasitic', 'Antipulgas', t.hoy() - 10, 30, 'day', 'completed',
  '00000000-0000-0000-0000-000000000002' from p;
create temp table e as select id from public.care_events where plan_id = '00000000-0000-0000-0000-0000000000a4';
select t.igual('uno atrasado', (select count(*)::int from e), 1);
select t.igual('hecho por la primera', (public.complete_care_event((select id from e))).done_by, '00000000-0000-0000-0000-000000000001'::uuid);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
select t.igual('la segunda ve quién lo hizo', (public.complete_care_event((select id from e))).done_by, '00000000-0000-0000-0000-000000000001'::uuid);
select t.igual('siguiente en 30 días',
  (select due_on from public.care_events where plan_id = '00000000-0000-0000-0000-0000000000a4' and status = 'pending'), t.hoy() + 30);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select public.reopen_care_event((select id from e));
select t.igual('deshacer deja uno', (select count(*)::int from public.care_events where plan_id = '00000000-0000-0000-0000-0000000000a4'), 1);

-- Desde que se hizo, marcado antes de tiempo: siempre queda una próxima fecha
create function t.antes(empieza_en int, cada int) returns text language plpgsql as $$
declare plan uuid;
begin
  insert into public.care_plans (pet_id, kind, title, starts_on, repeat_every, repeat_unit, repeat_from)
  select id, 'bath', 'Antes de tiempo', t.hoy() + empieza_en, cada, 'day', 'completed' from p returning id into plan;
  perform public.complete_care_event((select id from public.care_events where plan_id = plan));
  return (select string_agg((due_on - t.hoy())::text, ' ') from public.care_events where plan_id = plan and status = 'pending');
end $$;
select t.igual('la siguiente cae el mismo día que tocaba', t.antes(7, 7), '7');
select t.igual('la siguiente cae antes de ese día', t.antes(10, 7), '7');
select t.igual('la siguiente cae después', t.antes(3, 7), '7');
update public.care_plans set starts_on = t.hoy() + 20 where title = 'Antes de tiempo';
select t.igual('mover el inicio para más adelante manda', (
  select string_agg(distinct (due_on - t.hoy())::text, ' ') from public.care_events e
  join public.care_plans c on c.id = e.plan_id where c.title = 'Antes de tiempo' and e.status = 'pending'), '20');
select public.reopen_care_event(e.id) from public.care_events e
  join public.care_plans c on c.id = e.plan_id where c.title = 'Antes de tiempo' and e.status = 'done';
select t.igual('deshacer deja solo la que tocaba', (
  select string_agg((due_on - t.hoy())::text, ' ' order by due_on) from public.care_events e
  join public.care_plans c on c.id = e.plan_id where c.title = 'Antes de tiempo'), '3 7 10');
delete from public.care_plans where title = 'Antes de tiempo';

-- Cambiar la regla recalcula lo pendiente y conserva lo hecho
select public.complete_care_event((select id from public.care_events where plan_id = '00000000-0000-0000-0000-0000000000a2' order by due_on, due_time limit 1));
update public.care_plans set times = '{09:00}' where id = '00000000-0000-0000-0000-0000000000a2';
select t.igual('nueva hora más lo hecho',
  (select count(*)::int from public.care_events where plan_id = '00000000-0000-0000-0000-0000000000a2'), 62);
update public.care_plans set active = false where id = '00000000-0000-0000-0000-0000000000a2';
select t.igual('terminado conserva historial',
  (select count(*)::int from public.care_events where plan_id = '00000000-0000-0000-0000-0000000000a2'), 1);
update public.care_plans set active = true where id = '00000000-0000-0000-0000-0000000000a2';

-- Una sola vez, editado
insert into public.care_plans (id, pet_id, kind, title, starts_on)
select '00000000-0000-0000-0000-0000000000a5', id, 'vet_visit', 'Cita', t.hoy() + 3 from p;
update public.care_plans set starts_on = t.hoy() + 5 where id = '00000000-0000-0000-0000-0000000000a5';
select t.igual('cita movida', (select string_agg(due_on::text, ' ') from public.care_events where plan_id = '00000000-0000-0000-0000-0000000000a5'), (t.hoy() + 5)::text);

-- Reabrir lo reciente de un plan ya terminado no rompe nada; borrar la mascota limpia todo
delete from public.pets;
select t.igual('sin restos', (select count(*)::int from public.care_events), 0);
rollback;
