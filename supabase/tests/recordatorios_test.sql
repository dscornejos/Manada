begin;
-- A quién y cuándo se avisa. "Ahora" es siempre el 10 de marzo de 2027 a las 08:00 en Lima.
create schema t;
create function t.igual(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;
create function t.id(who int) returns uuid language sql as
  $$ select ('00000000-0000-0000-0000-00000000000' || who)::uuid $$;
create function t.ahora() returns timestamptz language sql as $$ select '2027-03-10 08:00-05'::timestamptz $$;
-- Quién recibe aviso de un cuidado: "2 3" son las personas 2 y 3.
create function t.avisos(cuidado text, momento timestamptz default t.ahora()) returns text language sql as $$
  select coalesce(string_agg(right(r.user_id::text, 1), ' ' order by r.user_id, r.days_before), '')
  from private.due_reminders(momento) r
  join public.care_events e on e.id = r.care_event_id
  join public.care_plans p on p.id = e.plan_id where p.title = cuidado $$;

-- 1 dueña, 2 cuidador, 3 solo lectura, 4 cuidadora en Madrid, 5 sin relación.
insert into auth.users (id, email) select t.id(n), n || '@example.com' from generate_series(1, 5) n;
select set_config('request.jwt.claim.sub', t.id(1)::text, true);
create temp table p as select public.create_pet('Luna', 'dog') as id;
insert into public.pet_members select id, t.id(2), 'caregiver' from p;
insert into public.pet_members select id, t.id(3), 'viewer' from p;
insert into public.pet_members select id, t.id(4), 'caregiver' from p;
update public.pet_members set created_at = '2027-01-01';
update public.profiles set timezone = 'Europe/Madrid' where id = t.id(4);

create function t.plan(titulo text, dia date, hora time default null, dias int[] default '{0}', quien uuid default null)
returns void language plpgsql as $$
begin
  insert into public.care_plans (pet_id, kind, title, starts_on, times, remind_days_before, assigned_to)
  select id, 'other', titulo, dia, case when hora is null then '{}' else array[hora] end, dias, quien from p;
  update public.care_events set created_at = '2027-01-01';
end $$;

select t.plan('De todos', '2027-03-10');
select t.igual('sin responsable: dueña y cuidadores; nunca solo lectura', t.avisos('De todos'), '1 2 4');
select t.igual('un minuto antes de la hora elegida, todavía no',
  t.avisos('De todos', t.ahora() - interval '1 minute'), '4');
update public.profiles set reminder_time = '19:30' where id = t.id(2);
select t.igual('cada quien a su hora', t.avisos('De todos'), '1 4');
select t.igual('y a la suya le llega', t.avisos('De todos', '2027-03-10 19:30-05'), '1 2');
update public.profiles set reminder_time = '08:00' where id = t.id(2);
select t.igual('pasadas 12 horas ya no se avisa', t.avisos('De todos', '2027-03-10 20:00-05'), '');

select t.plan('De uno', '2027-03-10', null, '{0}', t.id(2));
select t.igual('con responsable: solo esa persona', t.avisos('De uno'), '2');

select t.plan('Con hora', '2027-03-10', '07:15', '{0}', t.id(2));
select t.igual('el mismo día manda la hora del cuidado',
  t.avisos('Con hora', '2027-03-10 07:15-05') || '/' || t.avisos('Con hora', '2027-03-10 07:14-05'), '2/');

select t.plan('Con anticipación', '2027-03-17', '21:00', '{7,1,1}', t.id(2));
select t.igual('días antes, a la hora de la persona', t.avisos('Con anticipación'), '2');
select t.igual('un día repetido cuenta una vez', t.avisos('Con anticipación', '2027-03-16 08:00-05'), '2');
select t.igual('sin "el mismo día", ese día no avisa', t.avisos('Con anticipación', '2027-03-17 21:00-05'), '');

select t.plan('Sin avisos', '2027-03-10', null, '{}');
select t.igual('sin avisos', t.avisos('Sin avisos'), '');

select t.plan('Terminado', '2027-03-10');
-- Terminar un plan borra lo pendiente; aquí se fuerza un evento que haya quedado.
alter table public.care_plans disable trigger user;
update public.care_plans set active = false where title = 'Terminado';
alter table public.care_plans enable trigger user;
select t.igual('un plan terminado no avisa', t.avisos('Terminado'), '');

select t.plan('Hecho', '2027-03-10');
update public.care_events set status = 'done', done_at = now()
  where plan_id = (select id from public.care_plans where title = 'Hecho');
select t.igual('lo hecho no avisa', t.avisos('Hecho'), '');

select t.plan('Recién creado', '2027-03-10', '06:00');
update public.care_events set created_at = '2027-03-10 07:00-05'
  where plan_id = (select id from public.care_plans where title = 'Recién creado');
select t.igual('no avisa de una hora que ya había pasado al crearlo', t.avisos('Recién creado'), '');

update public.pet_members set created_at = '2027-03-10 08:30-05' where user_id = t.id(2);
select t.igual('ni de lo anterior a unirse', t.avisos('De todos', '2027-03-10 09:00-05'), '1 4');
update public.pet_members set created_at = '2027-01-01' where user_id = t.id(2);

update public.pets set archived_at = now();
select t.igual('una mascota archivada no avisa', t.avisos('De todos'), '');
update public.pets set archived_at = null;

-- Tomar y cerrar envíos ---------------------------------------------------------
delete from public.care_plans where title not in ('De todos');
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_key)
  values (t.id(2), 'https://push.example/2', 'k', 'a');

create function t.tomar(momento timestamptz default t.ahora(), push boolean default true, correo boolean default true, cuantos int default 50)
returns text language sql as $$
  select coalesce(string_agg(right(user_id::text, 1) || ':' || channel, ' ' order by user_id), '')
  from public.claim_reminders(push, correo, cuantos, momento) $$;
create function t.envio(who int, canal public.reminder_channel) returns uuid language sql as $$
  select id from public.reminder_deliveries where user_id = t.id(who) and channel = canal $$;

select t.igual('sin ningún canal no se registra nada', t.tomar(push => false, correo => false), '');
select t.igual('nada registrado', (select count(*)::int from public.reminder_deliveries), 0);
select t.igual('de a uno', t.tomar(cuantos => 1), '1:email');
select t.igual('con dispositivo va al celular; sin dispositivo, al correo', t.tomar(), '2:push 4:email');
select t.igual('lo tomado no se vuelve a tomar', t.tomar(), '');

select public.finish_reminder(t.envio(1, 'email'), true);
select t.igual('enviado', (select status::text || (sent_at is not null) from public.reminder_deliveries where id = t.envio(1, 'email')), 'senttrue');
select t.igual('si el celular falla, pasa al correo', (
  select 'x' from public.finish_reminder(t.envio(2, 'push'), false, 'gone')) || t.tomar(), 'x2:email');
select t.igual('queda el motivo', (select status::text || error from public.reminder_deliveries where id = t.envio(2, 'push')), 'failedgone');
select public.finish_reminder(t.envio(2, 'email'), true);

select public.finish_reminder(t.envio(4, 'email'), false, 'smtp', true);
select t.igual('se reintenta, pero no enseguida', t.tomar(), '');
select t.igual('segundo intento', t.tomar(t.ahora() + interval '15 minutes'), '4:email');
select public.finish_reminder(t.envio(4, 'email'), false, 'smtp', true);
select t.igual('tercer intento', t.tomar(t.ahora() + interval '30 minutes'), '4:email');
select public.finish_reminder(t.envio(4, 'email'), false, 'smtp', true);
select t.igual('después se da por perdido',
  t.tomar(t.ahora() + interval '45 minutes') || (select status from public.reminder_deliveries where id = t.envio(4, 'email')), 'failed');

update public.profiles set reminder_time = '09:00' where id = t.id(1);
select t.igual('cambiar la hora después del aviso no lo repite', t.tomar('2027-03-10 09:00-05'), '');

-- Si el envío se cortó a la mitad y mientras tanto alguien lo hizo, ya no se avisa.
delete from public.reminder_deliveries;
update public.profiles set reminder_time = '08:00' where id = t.id(1);
select t.igual('tomados y sin cerrar', t.tomar(), '1:email 2:push 4:email');
update public.care_events set status = 'done', done_at = now();
select t.igual('ya está hecho', t.tomar(t.ahora() + interval '15 minutes'), '');

-- Los datos que necesita el mensaje
update public.care_events set status = 'pending', done_at = null;
delete from public.reminder_deliveries;
select t.igual('datos del aviso', (
  select concat_ws('|', email, timezone, pet_name, title, due_on, due_time, care_event_id = (select id from public.care_events))
  from public.claim_reminders(true, true, 50, t.ahora()) where user_id = t.id(4)),
  '4@example.com|Europe/Madrid|Luna|De todos|2027-03-10|t');

-- Permisos: solo el servidor
select t.igual('nadie con sesión puede leer ni enviar', (
  select bool_or(has_function_privilege(r, f, 'execute')) from unnest(array['anon', 'authenticated']) r,
    unnest(array['public.claim_reminders(boolean,boolean,integer,timestamptz)',
      'public.finish_reminder(uuid,boolean,text,boolean)', 'private.due_reminders(timestamptz)',
      'private.call_reminders()']) f), false);
set local role service_role;
select public.claim_reminders(true, true);
select public.finish_reminder(gen_random_uuid(), true);
reset role;
rollback;
