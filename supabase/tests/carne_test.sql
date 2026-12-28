begin;
-- El carné: quién lo activa, quién lo ve y qué deja ver.
create schema t;
grant usage on schema t to anon, authenticated;
create function t.igual(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;
create function t.id(who int) returns uuid language sql as
  $$ select ('00000000-0000-0000-0000-00000000000' || who)::uuid $$;
create function t.soy(who int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', t.id(who)::text, true) $$;
create function t.error(what text, consulta text, codigo text) returns void language plpgsql as $$
begin
  begin execute consulta;
  exception when others then
    if sqlstate = codigo then return; end if;
    raise exception 'FALLA %: esperaba %, obtuvo % %', what, codigo, sqlstate, sqlerrm;
  end;
  raise exception 'FALLA %: debía dar error', what;
end $$;

-- 1 dueña, 2 cuidador, 3 solo lectura, 4 ajeno.
insert into auth.users (id) select t.id(n) from generate_series(1, 4) n;
select t.soy(1);
create temp table p as select public.create_pet('Luna', 'dog', p_diet_note => 'SECRETO') as id;
grant select on p to anon, authenticated;
insert into public.pet_members select id, t.id(2), 'caregiver' from p;
insert into public.pet_members select id, t.id(3), 'viewer' from p;

insert into public.health_records (pet_id, kind, title, occurred_on, note, attachment_path)
select id, k::public.health_kind, x, d::date, 'SECRETO', id || '/' || t.id(9) || '.pdf'
from p, (values ('vaccine', 'Rabia', '2026-03-01'), ('vaccine', 'Rabia', '2026-03-01'),
                ('vaccine', 'Múltiple', '2026-05-01'), ('vaccine', 'Sin fecha', null),
                ('allergy', 'SECRETO', null), ('condition', 'SECRETO', null),
                ('visit', 'SECRETO', '2026-06-01')) v (k, x, d);
insert into public.expenses (pet_id, amount, category, spent_on, note)
select id, 987.65, 'vet', '2026-05-01', 'SECRETO' from p;

-- Un antipulgas mensual con atrasos: se hizo el segundo, así que el primero ya no cuenta.
insert into public.care_plans (pet_id, kind, title, note, starts_on, repeat_every, repeat_unit)
select id, 'antiparasitic', 'Antipulgas', 'SECRETO', current_date, 1, 'month' from p;
insert into public.care_events (plan_id, pet_id, due_on)
select id, pet_id, current_date - d from public.care_plans, (values (60), (30)) v (d);
update public.care_events set status = 'done', done_at = '2026-06-02 03:00+00', note = 'SECRETO'
where due_on = current_date - 30;
-- Un baño no sale, y un plan terminado conserva su historia pero no su próxima fecha.
insert into public.care_plans (pet_id, kind, title, starts_on)
select id, 'bath', 'SECRETO', current_date from p;
insert into public.care_plans (pet_id, kind, title, starts_on)
select id, 'deworming', 'Pastilla', current_date from p;
update public.care_events set status = 'done', done_at = '2026-04-10 15:00+00'
where plan_id = (select id from public.care_plans where title = 'Pastilla');
update public.care_plans set active = false where title = 'Pastilla';

create temp table l (link text);
grant all on l to anon, authenticated;

-- Antes de activarlo, la familia puede revisar qué saldrá; un ajeno no.
set local role authenticated;
select t.soy(3);
select t.igual('solo lectura revisa', public.preview_pet_card((select id from p)) ->> 'name', 'Luna');
select t.soy(4);
select t.igual('ajeno no revisa', public.preview_pet_card((select id from p)), null::jsonb);

-- Solo la dueña lo activa.
select t.soy(2);
select t.error('cuidador no activa', 'select public.create_pet_card((select id from p))', '42501');
select t.soy(3);
select t.error('solo lectura no activa', 'select public.create_pet_card((select id from p))', '42501');
select t.soy(4);
select t.error('ajeno no activa', 'select public.create_pet_card((select id from p))', '42501');
select t.error('nadie escribe directo', 'insert into public.pet_cards (pet_id) select id from p', '42501');
select t.soy(1);
insert into l select public.create_pet_card((select id from p));
select t.igual('64 hexadecimales', (select link ~ '^[0-9a-f]{64}$' from l), true);
select t.igual('activar otra vez da el mismo', public.create_pet_card((select id from p)), (select link from l));
select t.error('nadie elige el código', 'update public.pet_cards set token = ''1''', '42501');

-- La familia lo muestra; un ajeno no lo encuentra y solo la dueña lo desactiva.
select t.soy(3);
select t.igual('solo lectura lo muestra', (select token from public.pet_cards), (select link from l));
delete from public.pet_cards;
select t.soy(2);
delete from public.pet_cards;
select t.igual('sigue activo', (select count(*)::int from public.pet_cards), 1);
select t.soy(4);
select t.igual('ajeno no lo lista', (select count(*)::int from public.pet_cards), 0);

-- Sin cuenta: solo con el código, y solo lo del carné.
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select t.error('anónimo no lista', 'select * from public.pet_cards', '42501');
select t.error('anónimo no revisa', 'select public.preview_pet_card((select id from p))', '42501');
select t.error('anónimo no llama a la interna', 'select private.pet_card((select id from p))', '42501');
select t.igual('código falso', public.read_pet_card(repeat('0', 64)), null::jsonb);
create temp table c as select public.read_pet_card((select link from l)) as j;
select t.igual('claves', (select array_agg(k order by k) from c, jsonb_object_keys(j) k),
  '{birth_date,birth_date_approximate,breed,collar_color,dewormings,name,photo_path,sex,species,upcoming,vaccines}'::text[]);
select t.igual('nada privado', (select j::text ~ 'SECRETO|987|\.pdf' from c), false);
select t.igual('sin ids (no tiene foto)', (select j::text like '%' || (select id from p) || '%' from c), false);
select t.igual('vacunas sin repetir', (select j -> 'vaccines' from c),
  '[{"title":"Múltiple","date":"2026-05-01"},{"title":"Rabia","date":"2026-03-01"},{"title":"Sin fecha","date":null}]'::jsonb);
select t.igual('desparasitaciones, en hora de Lima', (select j -> 'dewormings' from c),
  '[{"title":"Antipulgas","kind":"antiparasitic","date":"2026-06-01"},{"title":"Pastilla","kind":"deworming","date":"2026-04-10"}]'::jsonb);
select t.igual('solo la próxima', (select j -> 'upcoming' from c),
  jsonb_build_array(jsonb_build_object('title', 'Antipulgas', 'kind', 'antiparasitic', 'date', current_date)));

-- Marcar antes de tiempo, o solo una de las horas del día, no esconde lo que falta.
reset role;
select t.soy(1);
insert into public.care_plans (pet_id, kind, title, starts_on, times)
select id, 'deworming', 'Dos tomas', current_date + 5, '{08:00,20:00}' from p;
insert into public.care_plans (pet_id, kind, title, starts_on)
select id, 'vaccine', 'Adelantada', current_date + 30 from p;
update public.care_events set status = 'done', done_at = now()
where due_on = current_date + 30 and plan_id = (select id from public.care_plans where title = 'Adelantada')
   or due_time = '08:00';
update public.care_plans set starts_on = current_date + 20 where title = 'Adelantada';
select t.igual('lo que falta sigue a la vista', (
  select array_agg(u ->> 'title' || ' ' || ((u ->> 'date')::date - current_date) order by u ->> 'title')
  from jsonb_array_elements(public.read_pet_card((select link from l)) -> 'upcoming') u
  where u ->> 'title' <> 'Antipulgas'), '{Adelantada 20,Dos tomas 5}'::text[]);

-- En el archivo, el enlace descansa; al sacarla, vuelve.
reset role;
update public.pets set archived_at = now();
select t.igual('archivada', public.read_pet_card((select link from l)), null::jsonb);
update public.pets set archived_at = null;
select t.igual('de vuelta', public.read_pet_card((select link from l)) ->> 'name', 'Luna');

-- Desactivado, ese enlace no vuelve: activar otra vez crea uno distinto.
set local role authenticated;
select t.soy(1);
delete from public.pet_cards;
select t.igual('desactivado', public.read_pet_card((select link from l)), null::jsonb);
select t.igual('uno nuevo', public.create_pet_card((select id from p)) <> (select link from l), true);
select t.igual('el viejo sigue muerto', public.read_pet_card((select link from l)), null::jsonb);

delete from public.pets;
reset role;
select t.igual('se va con la mascota', (select count(*)::int from public.pet_cards), 0);
rollback;
