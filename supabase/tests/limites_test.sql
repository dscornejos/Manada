begin;
-- Lo que la app valida también lo exige la base.
create schema t;
grant usage on schema t to authenticated;
create function t.igual(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;
create function t.rechaza(what text, stmt text) returns void language plpgsql as $$
begin
  begin execute stmt;
  exception when check_violation then return;
  end;
  raise exception 'FALLA %: no dio error', what;
end $$;

insert into auth.users (id) values ('00000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
set local role authenticated;
create temp table p as select public.create_pet('Luna', 'dog') as id, gen_random_uuid() as otra;

-- Archivos
update public.pets set photo_path = id || '/' || gen_random_uuid() || '.jpg';
select t.igual('foto propia', (select count(*)::int from public.pets where photo_path is not null), 1);
select t.rechaza('foto ' || ruta, format('update public.pets set photo_path = id || %L', ruta))
from p, unnest(array[
  '/../' || otra || '/' || otra || '.jpg',
  '/%2e%2e/' || otra || '/' || otra || '.jpg',
  '/sub/' || otra || '.jpg',
  '/' || otra || '.svg',
  '/' || otra || E'.jpg\n'
]) ruta;
select t.rechaza('foto de otra carpeta', format('update public.pets set photo_path = %L', otra || '/' || otra || '.jpg')) from p;
select t.rechaza('adjunto con ruta relativa', format(
  'insert into public.health_records (pet_id, kind, title, attachment_path) values (%L, ''visit'', ''x'', %L)',
  id, id || '/../' || otra || '/' || otra || '.pdf')) from p;

-- Fechas
select t.rechaza('plan ' || fecha, format(
  'insert into public.care_plans (pet_id, kind, title, starts_on, repeat_every, repeat_unit) values (%L, ''other'', ''x'', %L, 1, ''day'')',
  id, fecha)) from p, unnest(array['infinity', '-infinity', '0001-01-01', '5000000-01-01']) fecha;
select t.rechaza('plan sin fin', format(
  'insert into public.care_plans (pet_id, kind, title, starts_on, ends_on) values (%L, ''other'', ''x'', current_date, ''infinity'')', id)) from p;
select t.rechaza('hora vacía', format(
  'insert into public.care_plans (pet_id, kind, title, starts_on, times) values (%L, ''other'', ''x'', current_date, ''{null}'')', id)) from p;
select t.rechaza('aviso vacío', format(
  'insert into public.care_plans (pet_id, kind, title, starts_on, remind_days_before) values (%L, ''other'', ''x'', current_date, ''{null}'')', id)) from p;
select t.rechaza('peso', format('insert into public.weights (pet_id, weighed_on, kg) values (%L, ''infinity'', 1)', id)) from p;
select t.rechaza('gasto', format('insert into public.expenses (pet_id, amount, category, spent_on) values (%L, 1, ''food'', ''infinity'')', id)) from p;
select t.rechaza('registro', format('insert into public.health_records (pet_id, kind, title, occurred_on) values (%L, ''visit'', ''x'', ''-infinity'')', id)) from p;
select t.rechaza('nacimiento', 'update public.pets set birth_date = ''infinity''');

-- Dispositivos: quedan los 20 más recientes, siempre con el que se acaba de activar.
select public.register_push_subscription('https://push.example/' || n, 'a', 'b') from generate_series(1, 25) n;
select t.igual('tope de dispositivos', (select count(*)::int from public.push_subscriptions), 20);
select t.igual('queda el último', (select count(*)::int from public.push_subscriptions where endpoint = 'https://push.example/25'), 1);
rollback;
