begin;
create schema t;
create function t.igual(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;
create function t.hoy() returns date language sql stable as $$ select (now() at time zone 'America/Lima')::date $$;
-- Las horas de un día, con lo pendiente marcado con un asterisco.
create function t.dia(p uuid, d date) returns text language sql stable as $$
  select string_agg(coalesce(to_char(due_time, 'HH24:MI'), '-') || case when status = 'pending' then '*' else '' end,
                    ' ' order by due_time)
  from public.care_events where plan_id = p and due_on = d
$$;

insert into auth.users (id) values ('00000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
create temp table p as select public.create_pet('Luna', 'dog') as id;

-- Comida tres veces al día: se hace la de la 13:00 y se mueve a las 13:30
insert into public.care_plans (id, pet_id, kind, title, starts_on, times, repeat_every, repeat_unit)
select '00000000-0000-0000-0000-0000000000b1', id, 'other', 'Comida', t.hoy(), '{08:00,13:00,20:00}', 1, 'day' from p;
select public.complete_care_event((select id from public.care_events
  where plan_id = '00000000-0000-0000-0000-0000000000b1' and due_on = t.hoy() and due_time = '13:00'));
update public.care_plans set times = '{08:00,13:30,20:00}' where id = '00000000-0000-0000-0000-0000000000b1';
select t.igual('la hecha no se vuelve a pedir', t.dia('00000000-0000-0000-0000-0000000000b1', t.hoy()), '08:00* 13:30 20:00*');
select t.igual('mañana se pide la hora nueva', t.dia('00000000-0000-0000-0000-0000000000b1', t.hoy() + 1), '08:00* 13:30* 20:00*');

-- Cambiar todas las horas: cada una hecha cubre la más cercana
update public.care_plans set times = '{09:00,14:00,21:00}' where id = '00000000-0000-0000-0000-0000000000b1';
select t.igual('cubre la más cercana', t.dia('00000000-0000-0000-0000-0000000000b1', t.hoy()), '09:00* 14:00 21:00*');

-- Agregar una hora sí la pide
update public.care_plans set times = '{09:00,14:00,18:00,21:00}' where id = '00000000-0000-0000-0000-0000000000b1';
select t.igual('la hora agregada se pide', t.dia('00000000-0000-0000-0000-0000000000b1', t.hoy()), '09:00* 14:00 18:00* 21:00*');

-- Vacuna anual hecha hoy a la que se le pone hora
insert into public.care_plans (id, pet_id, kind, title, starts_on, repeat_every, repeat_unit)
select '00000000-0000-0000-0000-0000000000b2', id, 'vaccine', 'Rabia', t.hoy(), 1, 'year' from p;
select public.complete_care_event((select id from public.care_events
  where plan_id = '00000000-0000-0000-0000-0000000000b2' and due_on = t.hoy()));
update public.care_plans set times = '{09:00}' where id = '00000000-0000-0000-0000-0000000000b2';
select t.igual('vacuna puesta, no se repite', t.dia('00000000-0000-0000-0000-0000000000b2', t.hoy()), '09:00');

-- Visita de una sola vez, de ayer, omitida: cambiar la hora no la revive
insert into public.care_plans (id, pet_id, kind, title, starts_on, times)
select '00000000-0000-0000-0000-0000000000b3', id, 'vet_visit', 'Control', t.hoy() - 1, '{10:00}' from p;
select public.complete_care_event((select id from public.care_events
  where plan_id = '00000000-0000-0000-0000-0000000000b3'), 'skipped');
update public.care_plans set times = '{11:00}' where id = '00000000-0000-0000-0000-0000000000b3';
select t.igual('omitida sigue omitida', t.dia('00000000-0000-0000-0000-0000000000b3', t.hoy() - 1), '11:00');

-- Pasarla a otra fecha sí la vuelve a pedir
update public.care_plans set starts_on = t.hoy() + 3, times = '{12:00}' where id = '00000000-0000-0000-0000-0000000000b3';
select t.igual('nueva fecha, se pide', t.dia('00000000-0000-0000-0000-0000000000b3', t.hoy() + 3), '12:00*');
select t.igual('la de ayer no cambia', t.dia('00000000-0000-0000-0000-0000000000b3', t.hoy() - 1), '11:00');
rollback;
