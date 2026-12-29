begin;
-- La ficha de emergencia: todos los miembros la ven, solo la dueña la cambia.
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
create temp table p as select public.create_pet('Luna', 'dog') as id;
grant select on p to authenticated;
insert into public.pet_members select id, t.id(2), 'caregiver' from p;
insert into public.pet_members select id, t.id(3), 'viewer' from p;

set local role authenticated;
update public.pets set vet_name = 'Dra. Rojas', vet_phone = '+51 999 111 222',
  clinic_name = 'Clínica 24', clinic_phone = '(01) 555-0100', clinic_address = 'Av. Uno 123';
select t.igual('la dueña la guarda', (select vet_phone from public.pets), '+51 999 111 222');
select t.error('teléfono con letras', $$update public.pets set vet_phone = 'llamar a Ana'$$, '23514');
select t.error('teléfono vacío', $$update public.pets set clinic_phone = ''$$, '23514');

select t.soy(2);
select t.igual('el cuidador la ve', (select clinic_phone from public.pets), '(01) 555-0100');
update public.pets set vet_phone = '000000';
select t.soy(3);
select t.igual('solo lectura la ve', (select clinic_address from public.pets), 'Av. Uno 123');
update public.pets set vet_phone = '000000';
select t.soy(4);
select t.igual('un ajeno no la ve', (select count(*)::int from public.pets), 0);
update public.pets set vet_phone = '000000';
select t.soy(1);
select t.igual('nadie más la cambió', (select vet_phone from public.pets), '+51 999 111 222');
select t.igual('no sale en el carné',
  (select public.preview_pet_card(id)::text ~ 'Rojas|999 111|Clínica|555|Av\. Uno' from p), false);
rollback;
