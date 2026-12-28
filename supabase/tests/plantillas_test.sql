begin;
create schema t;
create function t.igual(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;

-- Cada especie tiene sus plantillas y ninguna se repite
select t.igual('perros tienen plantillas',
  (select count(*)::int from public.care_templates where species = 'dog'), 10);
select t.igual('gatos tienen plantillas',
  (select count(*)::int from public.care_templates where species = 'cat'), 8);
select t.igual('otras mascotas tienen plantillas',
  (select count(*)::int from public.care_templates where species = 'other'), 3);

-- Con las sugerencias, cualquier especie puede tener algo que marcar cada día (docs/piloto.md)
select t.igual('todas las especies tienen algo diario',
  (select count(distinct species)::int from public.care_templates
    where repeat_every = 1 and repeat_unit = 'day'), 3);

-- Ninguna plantilla de salud está revisada por un veterinario
select t.igual('salud sin revisión veterinaria',
  (select count(*)::int from public.care_templates
    where kind in ('vaccine', 'deworming', 'antiparasitic', 'medication', 'vet_visit')
      and reviewed_by_vet),
  0);

-- El seed retira los nombres anteriores y avisa de no usar productos de perro en gatos
insert into public.care_templates (species, kind, title) values ('dog', 'vaccine', 'Vacuna múltiple');
\i ../seed.sql
select t.igual('sin nombres anteriores',
  (select count(*)::int from public.care_templates
    where title in ('Vacuna múltiple', 'Vacuna triple felina')),
  0);
select t.igual('aviso de antipulgas en gatos',
  (select count(*)::int from public.care_templates
    where species = 'cat' and kind = 'antiparasitic' and note like 'Usa solo productos para gatos%'),
  1);

-- Lo que dura un antiparasitario se cuenta desde que se aplica, no desde la fecha prevista
select t.igual('antiparasitarios cuentan desde que se hacen',
  (select count(*)::int from public.care_templates
    where kind in ('deworming', 'antiparasitic') and repeat_from <> 'completed'),
  0);

-- Cada 3 meses es solo el punto de partida: la nota manda a preguntar por cada mes
select t.igual('desparasitación pregunta por cada mes',
  (select count(*)::int from public.care_templates
    where kind = 'deworming' and repeat_every = 3 and note like '%si le conviene cada mes%'),
  2);

-- La permetrina de los productos para perros es tóxica para los gatos de la casa
select t.igual('aviso de permetrina en perros',
  (select count(*)::int from public.care_templates
    where species = 'dog' and kind = 'antiparasitic' and note like '%permetrina%'),
  1);

-- Cada plantilla con repetición tiene cantidad y unidad, y las de una vez no
select t.igual('repetición completa',
  (select count(*)::int from public.care_templates
    where (repeat_every is null) <> (repeat_unit is null)),
  0);

-- Una persona autenticada puede leerlas
grant usage on schema t to authenticated;
grant execute on function t.igual(text, anyelement, anyelement) to authenticated;
select set_config('role', 'authenticated', true);
select t.igual('autenticado ve las 21',
  (select count(*)::int from public.care_templates), 21);
select set_config('role', 'postgres', true);

-- Volver a cargar el seed no duplica nada
\i ../seed.sql
select t.igual('el seed es repetible',
  (select count(*)::int from public.care_templates), 21);
rollback;
