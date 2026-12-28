-- Un cuidado que se cuenta "desde que se hizo" se quedaba sin próxima fecha si se marcaba antes de
-- que tocara: la siguiente podía caer en el mismo día del evento ya hecho, y la base la descartaba.
-- Ahora solo lo pendiente es único por fecha y hora; lo hecho puede compartir día con lo siguiente.
alter table public.care_events drop constraint care_events_plan_id_due_on_due_time_key;
create unique index care_events_pending_once_idx on public.care_events (plan_id, due_on, due_time)
  nulls not distinct where status = 'pending';
create index care_events_plan_idx on public.care_events (plan_id, due_on);

-- Crea los eventos que faltan de un plan. Se puede llamar varias veces sin duplicar.
create or replace function private.generate_care_events(p_plan_id uuid, p_horizon_days int default 60)
returns void language plpgsql security definer set search_path = '' as $$
declare
  plan public.care_plans;
  today date := (now() at time zone 'America/Lima')::date;
  step interval;
  slots time[];
  due date;
  last_done date;
  last_due date;
  k int := 0;
begin
  select * into plan from public.care_plans where id = p_plan_id for update;
  if not found or not plan.active then return; end if;

  slots := case when cardinality(plan.times) = 0 then array[null::time] else plan.times end;

  if plan.repeat_every is null then
    insert into public.care_events (plan_id, pet_id, due_on, due_time, assigned_to)
    select plan.id, plan.pet_id, plan.starts_on, t, plan.assigned_to from unnest(slots) t
    where not exists (select 1 from public.care_events e where e.plan_id = plan.id
                      and e.due_on = plan.starts_on and e.due_time is not distinct from t)
    on conflict do nothing;
    return;
  end if;

  step := case plan.repeat_unit
    when 'day' then make_interval(days => plan.repeat_every)
    when 'week' then make_interval(weeks => plan.repeat_every)
    when 'month' then make_interval(months => plan.repeat_every)
    when 'year' then make_interval(years => plan.repeat_every)
  end;

  if plan.repeat_from = 'completed' then
    -- Solo hay un evento pendiente: el siguiente depende de cuándo se hizo el último.
    if exists (select 1 from public.care_events where plan_id = plan.id and status = 'pending') then
      return;
    end if;
    select max(case when status = 'done' then (done_at at time zone 'America/Lima')::date else due_on end),
           max(due_on)
      into last_done, last_due from public.care_events where plan_id = plan.id;
    -- El inicio solo manda si aún no se usó: es la primera vez, o lo movieron para más adelante.
    due := case when last_done is null then plan.starts_on
                when plan.starts_on > last_due then greatest((last_done + step)::date, plan.starts_on)
                else (last_done + step)::date end;
    if plan.ends_on is null or due <= plan.ends_on then
      insert into public.care_events (plan_id, pet_id, due_on, due_time, assigned_to)
      values (plan.id, plan.pet_id, due, slots[1], plan.assigned_to)
      on conflict do nothing;
    end if;
    return;
  end if;

  -- Se calcula siempre desde el inicio: 31 ene, 28 feb, 31 mar.
  loop
    due := (plan.starts_on + step * k)::date;
    k := k + 1;
    exit when plan.ends_on is not null and due > plan.ends_on;
    continue when due < plan.generate_from;
    insert into public.care_events (plan_id, pet_id, due_on, due_time, assigned_to)
    select plan.id, plan.pet_id, due, t, plan.assigned_to from unnest(slots) t
    where not exists (select 1 from public.care_events e where e.plan_id = plan.id
                      and e.due_on = due and e.due_time is not distinct from t)
    on conflict do nothing;
    -- Cubre el horizonte y deja siempre al menos un evento futuro.
    exit when due >= today + p_horizon_days;
  end loop;
end $$;

-- Devuelve la próxima fecha a los planes que ya se habían quedado sin ella.
do $$
declare p uuid;
begin
  for p in
    select c.id from public.care_plans c join public.pets m on m.id = c.pet_id
    where c.active and c.repeat_from = 'completed' and m.archived_at is null
      and not exists (select 1 from public.care_events e where e.plan_id = c.id and e.status = 'pending')
  loop
    perform private.generate_care_events(p);
  end loop;
end $$;
