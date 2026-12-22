begin;

-- Ayudas: actuar como una persona, y comprobar valores o errores.
create schema t;
grant usage on schema t to anon, authenticated;
create function t.soy(who text) returns void language sql as $$
  select set_config('request.jwt.claim.sub',
    case when who = '' then '' else '00000000-0000-0000-0000-00000000000' || who end, true) $$;
create function t.id(who text) returns uuid language sql as
  $$ select ('00000000-0000-0000-0000-00000000000' || who)::uuid $$;
create function t.igual(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;
create function t.falla(what text, stmt text, want text) returns void language plpgsql as $$
begin
  begin execute stmt;
  exception when others then
    if sqlstate = want or sqlerrm = want then return; end if;
    raise exception 'FALLA %: esperaba %, obtuvo % %', what, want, sqlstate, sqlerrm;
  end;
  raise exception 'FALLA %: no dio error', what;
end $$;
create function t.filas(stmt text) returns int language plpgsql as $$
declare n int; begin execute stmt; get diagnostics n = row_count; return n; end $$;

-- 1 dueña, 2 cuidador, 3 solo lectura, 4 extraño, 5 segundo dueño
insert into auth.users (id, raw_user_meta_data)
select t.id(n::text), jsonb_build_object('full_name', 'Persona ' || n) from generate_series(1, 5) n;
select t.igual('perfil creado', (select display_name from public.profiles where id = t.id('1')), 'Persona 1');

create temp table v (k text primary key, id uuid, txt text);
grant all on v to anon, authenticated;

set local role authenticated;
select t.soy('1');
insert into v select 'pet', public.create_pet('Luna', 'dog');
insert into v select 'pet2', public.create_pet('Michi', 'cat');
select t.falla('invitar como dueño', $$select * from public.create_invitation((select id from v where k='pet'), 'owner')$$, '23514');
insert into v select 'inv2', invitation_id, token from public.create_invitation((select id from v where k = 'pet'), 'caregiver');
insert into v select 'inv3', invitation_id, token from public.create_invitation((select id from v where k = 'pet'), 'viewer');
insert into v select 'inv4', invitation_id, token from public.create_invitation((select id from v where k = 'pet'), 'viewer');
insert into v select 'inv5', invitation_id, token from public.create_invitation((select id from v where k = 'pet'), 'caregiver');
select t.falla('hash oculto', 'select token_hash from public.pet_invitations', '42501');

-- Invitaciones
reset role; set local role anon; select t.soy('');
select t.igual('vista previa', (select pet_name from public.preview_invitation((select txt from v where k = 'inv2'))), 'Luna');
select t.igual('código falso', (select count(*)::int from public.preview_invitation('x')), 0);
select t.falla('anónimo no lee', 'select * from public.pets', '42501');
select t.falla('anónimo no acepta', $$select public.accept_invitation('x')$$, '42501');
reset role; set local role authenticated;
select t.soy('2'); select public.accept_invitation((select txt from v where k = 'inv2'));
select public.accept_invitation((select txt from v where k = 'inv2'));
select t.soy('3'); select public.accept_invitation((select txt from v where k = 'inv3'));
select t.soy('5'); select public.accept_invitation((select txt from v where k = 'inv5'));
select t.soy('4');
select t.falla('link usado', $$select public.accept_invitation((select txt from v where k='inv2'))$$, 'invitation_invalid');
select t.soy('1'); update public.pet_invitations set revoked_at = now() where id = (select id from v where k = 'inv4');
select t.soy('4');
select t.falla('link anulado', $$select public.accept_invitation((select txt from v where k='inv4'))$$, 'invitation_invalid');
reset role;
update public.pet_invitations set revoked_at = null, expires_at = now() - interval '1 second' where id = (select id from v where k = 'inv4');
set local role authenticated;
select t.falla('link vencido', $$select public.accept_invitation((select txt from v where k='inv4'))$$, 'invitation_invalid');

-- Datos creados por la dueña y el cuidador
select t.soy('1');
insert into public.weights (id, pet_id, weighed_on, kg) values (t.id('1'), (select id from v where k = 'pet'), '2026-12-01', 10);
insert into public.expenses (pet_id, amount, category, spent_on, paid_by) values ((select id from v where k = 'pet'), 50, 'food', '2026-12-01', t.id('1'));
select t.falla('pagador ajeno', $$insert into public.expenses (pet_id, amount, category, spent_on, paid_by) values ((select id from v where k='pet'), 5, 'food', '2026-12-01', t.id('4'))$$, 'payer_not_member');
select t.soy('2');
insert into public.weights (id, pet_id, weighed_on, kg) values (t.id('2'), (select id from v where k = 'pet'), '2026-12-02', 11);
insert into public.health_records (pet_id, kind, title) values ((select id from v where k = 'pet'), 'allergy', 'Pollo');
insert into public.care_plans (id, pet_id, kind, title, starts_on, assigned_to)
  values (t.id('9'), (select id from v where k = 'pet'), 'bath', 'Baño', current_date, t.id('2'));
select t.igual('cuidador cambia plan', t.filas($$update public.care_plans set title = 'Baño tibio' where id = t.id('9')$$), 1);
select t.igual('cuidador no borra plan', t.filas($$delete from public.care_plans where id = t.id('9')$$), 0);
select t.igual('cuidador corrige lo suyo', t.filas($$update public.weights set kg = 12 where id = t.id('2')$$), 1);
select t.igual('cuidador no corrige lo ajeno', t.filas($$update public.weights set kg = 12 where id = t.id('1')$$), 0);
select t.igual('cuidador no edita perfil', t.filas($$update public.pets set name = 'X'$$), 0);
select t.igual('cuidador no cambia roles', t.filas($$update public.pet_members set role = 'owner'$$), 0);
select t.falla('cuidador no invita', $$select * from public.create_invitation((select id from v where k='pet'), 'viewer')$$, '42501');
select t.igual('cuidador no ve invitaciones', (select count(*)::int from public.pet_invitations), 0);
select t.igual('no ve la otra mascota', (select count(*)::int from public.pets), 1);
select t.falla('no finge autor', $$insert into public.weights (pet_id, weighed_on, kg, created_by) values ((select id from v where k='pet'), '2026-12-01', 1, t.id('1'))$$, '42501');
select t.falla('no escribe en mascota ajena', $$insert into public.weights (pet_id, weighed_on, kg) values ((select id from v where k='pet2'), '2026-12-01', 1)$$, '42501');
select t.falla('no mueve registros de mascota', $$update public.weights set pet_id = (select id from v where k='pet2')$$, '42501');
select t.falla('no marca por fuera de la función', $$update public.care_events set status = 'done'$$, '42501');
select t.falla('responsable de solo lectura', $$update public.care_plans set assigned_to = t.id('3') where id = t.id('9')$$, 'assignee_not_allowed');

-- Solo lectura: ve todo, no cambia nada
select t.soy('3');
select t.igual('lectura ve gastos', (select count(*)::int from public.expenses), 1);
select t.igual('lectura ve cuidados', (select count(*)::int from public.care_events), 1);
select t.igual('lectura ve nombres', (select count(*)::int from public.profiles), 4);
select t.falla('lectura no agrega', $$insert into public.weights (pet_id, weighed_on, kg) values ((select id from v where k='pet'), '2026-12-01', 1)$$, '42501');
select t.falla('lectura no crea planes', $$insert into public.care_plans (pet_id, kind, title, starts_on) values ((select id from v where k='pet'), 'bath', 'x', current_date)$$, '42501');
select t.falla('lectura no marca', $$select public.complete_care_event((select id from public.care_events))$$, '42501');
select t.igual('lectura no cambia planes', t.filas($$update public.care_plans set title = 'x'$$), 0);
select t.igual('lectura no borra gastos', t.filas('delete from public.expenses'), 0);
select t.igual('lectura no se asciende', t.filas($$update public.pet_members set role = 'owner'$$), 0);

-- Extraño: nada
select t.soy('4');
select t.igual('extraño ' || x, (xpath('/row/c/text()', query_to_xml('select count(*) as c from public.' || x, false, true, '')))[1]::text, '0')
from unnest(array['pets', 'pet_members', 'pet_invitations', 'health_records', 'weights', 'care_plans', 'care_events', 'expenses']) x;
select t.igual('extraño ve solo su perfil', (select count(*)::int from public.profiles), 1);
select t.falla('entregas ocultas', 'select * from public.reminder_deliveries', '42501');

-- Archivos
select t.soy('2');
insert into storage.objects (bucket_id, name) values ('pets', (select id from v where k = 'pet') || '/a.jpg');
select t.falla('archivo en carpeta ajena', $$insert into storage.objects (bucket_id, name) values ('pets', (select id from v where k='pet2') || '/a.jpg')$$, '42501');
select t.falla('archivo sin carpeta', $$insert into storage.objects (bucket_id, name) values ('pets', 'a.jpg')$$, '42501');
select t.soy('3');
select t.igual('lectura ve archivo', (select count(*)::int from storage.objects), 1);
select t.igual('lectura no borra archivo', t.filas('delete from storage.objects'), 0);
select t.soy('4');
select t.igual('extraño no ve archivo', (select count(*)::int from storage.objects), 0);

-- Dispositivos: el último que activa se queda con el dispositivo
select t.soy('2'); select public.register_push_subscription('https://push.example/1', 'a', 'b');
select t.soy('3'); select public.register_push_subscription('https://push.example/1', 'a', 'b');
select t.igual('dispositivo de 3', (select count(*)::int from public.push_subscriptions), 1);
select t.soy('2'); select t.igual('ya no es de 2', (select count(*)::int from public.push_subscriptions), 0);

-- Dueños y salidas
select t.soy('1');
select t.falla('última dueña no sale', $$delete from public.pet_members where user_id = t.id('1') and pet_id = (select id from v where k='pet')$$, 'last_owner');
select t.falla('última dueña no baja de rol', $$update public.pet_members set role = 'viewer' where user_id = t.id('1') and pet_id = (select id from v where k='pet')$$, 'last_owner');
update public.pet_members set role = 'owner' where user_id = t.id('5');
select t.igual('retira al cuidador', t.filas($$delete from public.pet_members where user_id = t.id('2')$$), 1);
select t.igual('libera lo asignado', (select count(*)::int from public.care_events where assigned_to is not null), 0);
select t.igual('conserva lo registrado', (select count(*)::int from public.weights), 2);
select t.soy('2');
select t.igual('retirado pierde acceso', (select count(*)::int from public.pets), 0);
select t.falla('link usado no reingresa', $$select public.accept_invitation((select txt from v where k='inv2'))$$, 'invitation_invalid');
select t.soy('1');
select t.igual('con otro dueño sí sale', t.filas($$delete from public.pet_members where user_id = t.id('1') and pet_id = (select id from v where k='pet')$$), 1);
select t.igual('borra su mascota', t.filas($$delete from public.pets where id = (select id from v where k='pet2')$$), 1);

rollback;
