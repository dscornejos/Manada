-- La medida del piloto: cuántas familias marcan un cuidado al menos 4 días por semana.
-- Devuelve solo totales. Se corre a mano en el SQL Editor; la app no la llama (ver docs/piloto.md).
--   Familia: las mascotas unidas por alguna persona dueña. Un cuidador que atiende dos casas no las une.
--   Día: el de Lima en que alguien marcó un cuidado como hecho, no el día en que tocaba.
--   Se cuenta con las mascotas y dueños de hoy: lo que se borra deja de contar.
create function private.weekly_usage(p_weeks int default 8, p_now timestamptz default now())
returns table (
  semana date,               -- lunes en que empieza
  en_curso boolean,          -- todavía no termina: sus números van a subir
  familias bigint,           -- con alguna mascota creada antes de que termine la semana
  marcaron bigint,           -- al menos un día
  cumplen bigint,            -- 4 días o más
  tenian_4_dias bigint,      -- les tocaba algún cuidado en 4 días o más
  familias_con_un_mes bigint, -- empezaron al menos 28 días antes de ese lunes
  cumplen_con_un_mes bigint
)
language sql stable security definer set search_path = '' as $$
  with recursive links as (
    select distinct a.pet_id, b.pet_id as other
    from public.pet_members a join public.pet_members b using (user_id)
    where a.role = 'owner' and b.role = 'owner'
  ), reach as (
    select pet_id, other from links
    union
    select r.pet_id, l.other from reach r join links l on l.pet_id = r.other
  ), family as (
    select pet_id, min(other::text) as id from reach group by pet_id
  ), started as (
    select f.id, min((p.created_at at time zone 'America/Lima')::date) as day
    from family f join public.pets p on p.id = f.pet_id group by f.id
  ), weeks as (
    select date_trunc('week', p_now at time zone 'America/Lima')::date - 7 * n as monday
    from generate_series(0, p_weeks - 1) n
  ), per_family as (
    select w.monday, s.id, s.day <= w.monday - 28 as one_month,
      (select count(distinct (e.done_at at time zone 'America/Lima')::date)
       from public.care_events e join family f on f.pet_id = e.pet_id
       where f.id = s.id and e.status = 'done'
         and e.done_at >= w.monday::timestamp at time zone 'America/Lima'
         and e.done_at < (w.monday + 7)::timestamp at time zone 'America/Lima') as marked,
      (select count(distinct e.due_on)
       from public.care_events e join family f on f.pet_id = e.pet_id
       where f.id = s.id and e.due_on >= w.monday and e.due_on < w.monday + 7) as due
    from weeks w join started s on s.day < w.monday + 7
  )
  select w.monday, w.monday + 7 > (p_now at time zone 'America/Lima')::date,
    count(x.id),
    count(*) filter (where x.marked >= 1),
    count(*) filter (where x.marked >= 4),
    count(*) filter (where x.due >= 4),
    count(*) filter (where x.one_month),
    count(*) filter (where x.one_month and x.marked >= 4)
  from weeks w left join per_family x on x.monday = w.monday
  group by w.monday order by w.monday desc
$$;

revoke execute on function private.weekly_usage from public, anon, authenticated;
