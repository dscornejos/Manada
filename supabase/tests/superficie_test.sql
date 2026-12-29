begin;
-- Qué queda abierto a la API. Supabase concede todo por defecto en public: una tabla o función nueva
-- que olvide retirarlo falla aquí. Si abres algo a propósito, agrégalo a la lista.
create function pg_temp.igual(what text, got text, want text) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: esperaba %, obtuvo %', what, want, got; end if;
end $$;
-- Las funciones que puede llamar un rol, en orden.
create function pg_temp.llama(quien text, esquema text) returns text language sql as $$
  select string_agg(p.proname, ' ' order by p.proname) from pg_proc p
  where p.pronamespace = esquema::regnamespace and has_function_privilege(quien, p.oid, 'execute') $$;

select pg_temp.igual('sin cuenta: funciones', pg_temp.llama('anon', 'public'),
  'preview_invitation read_pet_card');
select pg_temp.igual('sin cuenta: internas', pg_temp.llama('anon', 'private'), null);
select pg_temp.igual('con cuenta: funciones', pg_temp.llama('authenticated', 'public'),
  'accept_invitation complete_care_event create_invitation create_pet create_pet_card '
  || 'delete_my_account leave_pet my_stays preview_invitation preview_pet_card read_pet_card '
  || 'register_push_subscription reopen_care_event');
select pg_temp.igual('con cuenta: internas', pg_temp.llama('authenticated', 'private'),
  'my_co_members my_pets today');

select pg_temp.igual('sin cuenta: tablas', (
  select string_agg(c.relname, ' ' order by c.relname) from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and has_any_column_privilege('anon', c.oid, 'select, insert, update')), null);
select pg_temp.igual('tablas sin permisos por fila', (
  select string_agg(c.relname, ' ' order by c.relname) from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
    and not c.relrowsecurity), null);
-- Truncar no pasa por los permisos por fila.
select pg_temp.igual('tablas que se pueden vaciar', (
  select string_agg(c.relname, ' ' order by c.relname) from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
    and (has_table_privilege('anon', c.oid, 'truncate, delete')
         or has_table_privilege('authenticated', c.oid, 'truncate'))), null);
select pg_temp.igual('funciones con permisos propios y sin search_path fijo', (
  select string_agg(p.proname, ' ' order by p.proname) from pg_proc p
  where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.prosecdef
    and not coalesce(p.proconfig @> array['search_path=""'], false)), null);
rollback;
