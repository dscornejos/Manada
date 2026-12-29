begin;
-- Cuidar por unos días: antes de empezar y después de terminar no se ve ni se cambia nada.
create schema t;
grant usage on schema t to authenticated, anon;
create function t.igual(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;
create function t.falla(what text, cmd text, want text) returns void language plpgsql as $$
begin
  begin execute cmd;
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
create function t.hoy() returns date language sql as $$ select (now() at time zone 'America/Lima')::date $$;
-- Filas que ve la persona actual en cada tabla con pet_id, y en pets, profiles y los archivos.
create function t.ve() returns int language plpgsql as $$
declare n int; total int := 0; r record;
begin
  for r in select c.table_name from information_schema.columns c
           join information_schema.tables b using (table_schema, table_name)
           where c.table_schema = 'public' and c.column_name = 'pet_id' and b.table_type = 'BASE TABLE'
  loop
    execute format('select count(*) from public.%I', r.table_name) into n;
    total := total + n;
  end loop;
  select total + count(*) into total from public.pets;
  select total + count(*) into total from public.profiles where id <> auth.uid();
  select total + count(*) into total from storage.objects;
  return total;
end $$;

-- 1 Ana (dueña), 2 Beto (por unos días), 3 Caro (cuidadora sin fecha), 4 Dani (solo lectura por unos días)
insert into auth.users (id) select t.id(n) from generate_series(1, 5) n;
update public.profiles set reminder_time = '00:00';
select t.soy(1);
create temp table p as select public.create_pet('Luna', 'dog') as id;
create temp table l (quien text, link text);
grant select on p to authenticated, anon;
grant select, insert on l to authenticated;
insert into public.pet_members select id, t.id(3), 'caregiver' from p;
insert into storage.objects (bucket_id, name) select 'pets', id || '/foto.jpg' from p;

set local role authenticated;
insert into public.weights (pet_id, weighed_on, kg) select id, t.hoy(), 8 from p;
insert into public.expenses (pet_id, amount, category, spent_on) select id, 20, 'food', t.hoy() from p;
insert into public.health_records (pet_id, kind, title) select id, 'allergy', 'Pollo' from p;
insert into public.symptoms (pet_id, kind, occurred_on) select id, 'vomit', t.hoy() from p;
insert into public.care_plans (pet_id, kind, title, starts_on, repeat_every, repeat_unit)
  select id, 'medication', 'Pastilla', t.hoy(), 1, 'day' from p;
select public.create_pet_card(id) from p;

-- Invitar -----------------------------------------------------------------------
select t.falla('termina antes de empezar',
  format('select public.create_invitation(%L, ''caregiver'', %L, %L)', id, t.hoy() + 3, t.hoy() + 2),
  '%pet_invitations_dates%') from p;
select t.falla('sin fecha de fin',
  format('select public.create_invitation(%L, ''caregiver'', %L)', id, t.hoy()), '%pet_invitations_dates%') from p;
select t.falla('ya terminó',
  format('select public.create_invitation(%L, ''caregiver'', %L, %L)', id, t.hoy() - 3, t.hoy() - 1),
  'stay_ended') from p;
insert into l select 'beto', token from p,
  public.create_invitation(p.id, 'caregiver', t.hoy() + 2, t.hoy() + 4, '  La comida está en la alacena ');
insert into l select 'dani', token from p,
  public.create_invitation(p.id, 'viewer', t.hoy(), t.hoy());
select t.igual('el link no dura más que el acceso',
  (select expires_at from public.pet_invitations where role = 'viewer'),
  (t.hoy() + 1)::timestamp at time zone 'America/Lima');
select t.falla('las indicaciones del link no se leen', 'select house_note from public.pet_invitations',
  'permission denied%');

reset role;
select t.igual('el link dice las fechas',
  (select (starts_on, ends_on)::text from l, public.preview_invitation(l.link) where quien = 'beto'),
  (t.hoy() + 2, t.hoy() + 4)::text);

-- Antes de empezar ----------------------------------------------------------------
select t.soy(2); set local role authenticated;
select public.accept_invitation(link) from l where quien = 'beto';
select t.igual('antes: no ve nada', t.ve(), 0);
select t.igual('antes: sabe cuándo empieza', (select (pet_name, starts_on)::text from public.my_stays()),
  ('Luna', t.hoy() + 2)::text);
-- Puede arrepentirse antes de empezar, aunque no vea su propia fila.
savepoint salir;
select t.igual('antes: se sale', (select public.leave_pet(id) from p), true);
select t.igual('antes: ya no espera nada', (select count(*)::int from public.my_stays()), 0);
select t.igual('no hay de qué salir dos veces', (select public.leave_pet(id) from p), false);
rollback to savepoint salir;
reset role;
select t.igual('el link no guarda otra copia',
  (select count(*)::int from public.pet_invitations where house_note is not null), 0);

-- Se le puede dejar a cargo desde antes; mientras tanto se avisa a los demás.
select t.soy(1); set local role authenticated;
update public.care_plans set assigned_to = t.id(2);
reset role;

-- Durante ---------------------------------------------------------------------------
select t.soy(1); set local role authenticated;
update public.pet_members set starts_on = t.hoy(), ends_on = t.hoy() where user_id = t.id(2);
select t.soy(2);
select t.igual('durante: ve la mascota', (select count(*)::int from public.pets), 1);
select t.igual('durante: ve lo demás', t.ve() > 10, true);
select t.igual('durante: lee las indicaciones', (select body from public.house_notes),
  'La comida está en la alacena');
select t.igual('durante: marca', (select (public.complete_care_event(id)).status from public.care_events
  order by due_on limit 1), 'done'::public.care_status);
insert into public.weights (pet_id, weighed_on, kg) select id, t.hoy(), 8.1 from p;
insert into public.symptoms (pet_id, kind, occurred_on) select id, 'cough', t.hoy() from p;
select t.igual('durante: ve los síntomas', (select count(*)::int from public.symptoms), 2);
update public.pet_members set ends_on = t.hoy() + 300 where user_id = t.id(2);
select t.igual('no alarga su propio acceso', (select ends_on from public.pet_members where user_id = t.id(2)), t.hoy());
update public.house_notes set body = 'x';
select t.igual('no cambia las indicaciones', (select body from public.house_notes), 'La comida está en la alacena');
select t.falla('no invita', format('select public.create_invitation(%L, ''viewer'')', id), 'not_allowed') from p;
select t.soy(3);
select t.igual('las indicaciones son solo de quien fue invitado', (select count(*)::int from public.house_notes), 0);
reset role;

-- Solo lectura por unos días.
select t.soy(4); set local role authenticated;
select public.accept_invitation(link) from l where quien = 'dani';
select t.igual('solo lectura: ve', (select count(*)::int from public.pets), 1);
select t.falla('solo lectura: no anota',
  format('insert into public.weights (pet_id, weighed_on, kg) values (%L, %L, 8)', id, t.hoy()), '%row-level security%') from p;
reset role;

-- Después -----------------------------------------------------------------------------
select t.soy(1); set local role authenticated;
update public.pet_members set starts_on = t.hoy() - 3, ends_on = t.hoy() - 1 where user_id = t.id(2);
select t.igual('la dueña aún ve quién fue', (select count(*)::int from public.profiles where id = t.id(2)), 1);
select t.falla('ya no puede quedar a cargo',
  format('insert into public.care_plans (pet_id, kind, title, starts_on, assigned_to) values (%L, ''bath'', ''Baño'', %L, %L)',
         id, t.hoy(), t.id(2)), 'assignee_not_allowed') from p;
select t.soy(3);
select t.igual('los demás ya no lo ven en la lista',
  (select count(*)::int from public.pet_members where user_id = t.id(2)), 0);

select t.soy(2);
select t.igual('después: no ve nada', t.ve(), 0);
select t.igual('después: sabe que terminó', (select ends_on from public.my_stays()), t.hoy() - 1);
savepoint salir;
select t.igual('después: se sale', (select public.leave_pet(id) from p), true);
reset role;
select t.igual('después: solo se va su fila',
  (select array_agg(user_id order by user_id) from public.pet_members), array[t.id(1), t.id(3), t.id(4)]);
rollback to savepoint salir;
select t.falla('después: no anota',
  format('insert into public.weights (pet_id, weighed_on, kg) values (%L, %L, 8)', id, t.hoy()), '%row-level security%') from p;
select t.falla('después: no anota síntomas',
  format('insert into public.symptoms (pet_id, kind, occurred_on) values (%L, ''vomit'', %L)', id, t.hoy()), '%row-level security%') from p;
delete from public.symptoms;
select t.falla('después: no sube archivos',
  format('insert into storage.objects (bucket_id, name) values (''pets'', %L)', id || '/x.jpg'), '%row-level security%') from p;
select t.igual('después: no ve el carné por dentro',
  (select count(*)::int from p, public.preview_pet_card(p.id) c where c is not null), 0);
reset role;
select t.igual('después: no borra sus síntomas', (select count(*)::int from public.symptoms), 2);
create temp table e as select id, status from public.care_events;
grant select on e to authenticated;
set local role authenticated;
select t.falla('después: no marca', format('select public.complete_care_event(%L)', id), 'not_allowed')
  from e where status = 'pending' limit 1;
select t.falla('después: no deshace', format('select public.reopen_care_event(%L)', id), 'not_allowed')
  from e where status = 'done' limit 1;
-- Volver a abrir el link usado no le devuelve el acceso.
select public.accept_invitation(link) from l where quien = 'beto';
select t.igual('después: el link usado no lo revive', t.ve(), 0);
reset role;

-- Avisos: cada quien solo mientras tiene acceso, y nadie se queda sin aviso.
create function t.avisados(cuando timestamptz) returns int[] language sql as $$
  select array_agg(distinct right(user_id::text, 1)::int order by right(user_id::text, 1)::int)
  from private.due_reminders(cuando) $$;
create function t.a_las(dia int, hora time) returns timestamptz language sql as
  $$ select ((t.hoy() + dia) + hora) at time zone 'America/Lima' $$;
update public.pet_members set starts_on = t.hoy() + 2, ends_on = t.hoy() + 3 where user_id = t.id(2);
update public.pet_members set created_at = now() - interval '9 days';
update public.care_plans set times = '{20:00}';
update public.care_events set created_at = now() - interval '9 days';
select t.igual('aviso antes de empezar', t.avisados(t.a_las(1, '20:05')), '{1,3}'::int[]);
select t.igual('sin avisos de antes de empezar', t.avisados(t.a_las(2, '00:05')), '{1,3}'::int[]);
select t.igual('aviso durante', t.avisados(t.a_las(2, '20:05')), '{2}'::int[]);
select t.igual('después no le llega lo de ayer', t.avisados(t.a_las(4, '00:05')), null::int[]);
select t.igual('aviso después de terminar', t.avisados(t.a_las(4, '20:05')), '{1,3}'::int[]);

-- La tarea nocturna suelta lo pendiente y conserva lo hecho.
update public.pet_members set starts_on = t.hoy() - 3, ends_on = t.hoy() - 1 where user_id = t.id(2);
select private.refresh_care_events();
select t.igual('queda sin responsable', (select count(*)::int from public.care_plans where assigned_to is not null)
  + (select count(*)::int from public.care_events where assigned_to is not null and status = 'pending'), 0);
select t.igual('lo hecho conserva su nombre',
  (select done_by from public.care_events where status = 'done'), t.id(2));

-- Volver ---------------------------------------------------------------------------------
-- Un link nuevo cambia las fechas; quien no tiene fecha de fin conserva lo suyo.
select t.soy(1); set local role authenticated;
insert into l select 'otra vez', token from p, public.create_invitation(p.id, 'viewer', t.hoy(), t.hoy() + 1, 'Nueva llave');
insert into l select 'caro', token from p, public.create_invitation(p.id, 'viewer', t.hoy(), t.hoy() + 1);
select t.soy(2); select public.accept_invitation(link) from l where quien = 'otra vez';
select t.igual('vuelve con el rol y las fechas nuevas',
  (select (role, starts_on, ends_on)::text from public.pet_members where user_id = t.id(2)),
  ('viewer', t.hoy(), t.hoy() + 1)::text);
select t.igual('vuelve con las indicaciones nuevas', (select body from public.house_notes), 'Nueva llave');
select t.soy(3); select public.accept_invitation(link) from l where quien = 'caro';
select t.igual('sin fecha de fin no pierde nada',
  (select (role, ends_on)::text from public.pet_members where user_id = t.id(3)),
  ('caregiver'::public.member_role, null::date)::text);

-- Un dueño nunca tiene fecha de fin.
select t.soy(1);
select t.falla('dueño por unos días',
  format('update public.pet_members set role = ''owner'' where user_id = %L', t.id(2)), '%owner_no_dates%');
update public.pet_members set role = 'owner', starts_on = null, ends_on = null where user_id = t.id(2);
select t.igual('asciende sin fechas', (select count(*)::int from public.pet_members where role = 'owner'), 2);
delete from public.pet_members where user_id = t.id(2);
select t.igual('al retirarlo se van sus indicaciones', (select count(*)::int from public.house_notes), 0);

-- Borrar la cuenta: quien ya terminó no obliga a nombrar otro dueño.
delete from public.pet_members where user_id in (t.id(3), t.id(4));
reset role;
insert into public.pet_members (pet_id, user_id, role, starts_on, ends_on)
  select id, t.id(5), 'caregiver', t.hoy() - 2, t.hoy() from p;
delete from storage.objects;
set local role authenticated;
select t.falla('alguien la cuida hoy', 'select public.delete_my_account()', 'last_owner');
update public.pet_members set ends_on = t.hoy() - 1 where user_id = t.id(5);
select public.delete_my_account();
reset role;
select t.igual('se borró', (select count(*)::int from public.pets), 0);
rollback;
