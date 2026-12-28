-- Cambiar la hora de un cuidado volvía a pedir lo que ya estaba hecho u omitido: lo pendiente se
-- genera de nuevo y la hora nueva no coincidía con la del evento resuelto. Ahora lo resuelto de hoy
-- en adelante (y el de una sola vez) pasa a la hora nueva, así cuenta como ya pedido.
create or replace function private.care_plan_after_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'America/Lima')::date;
  old_slots time[];
  new_slots time[];
  added time[];
  ev record;
  target time;
  found_one boolean;
begin
  if tg_op = 'UPDATE' then
    if (new.starts_on, new.times, new.repeat_every, new.repeat_unit, new.repeat_from,
        new.ends_on, new.active)
       is distinct from
       (old.starts_on, old.times, old.repeat_every, old.repeat_unit, old.repeat_from,
        old.ends_on, old.active) then
      -- Lo atrasado de un plan periódico se conserva; el resto se vuelve a calcular.
      delete from public.care_events
      where plan_id = new.id and status = 'pending'
        and (due_on >= today or old.repeat_every is null or old.repeat_from = 'completed');
    end if;
    if new.times is distinct from old.times then
      old_slots := case when cardinality(old.times) = 0 then array[null::time] else old.times end;
      new_slots := case when cardinality(new.times) = 0 then array[null::time] else new.times end;
      added := array(select t from unnest(new_slots) t where array_position(old_slots, t) is null);
      for ev in
        select id, due_on, due_time from public.care_events
        where plan_id = new.id and status <> 'pending'
          and (due_on >= today or (old.repeat_every is null and due_on = new.starts_on))
          and array_position(new_slots, due_time) is null
        order by due_on, due_time
      loop
        -- La hora nueva más cercana que ese día todavía no tenga un evento.
        select t, true into target, found_one from unnest(added) t
        where not exists (select 1 from public.care_events e where e.plan_id = new.id
                          and e.due_on = ev.due_on and e.due_time is not distinct from t)
        order by abs(extract(epoch from (t - ev.due_time))), t
        limit 1;
        if found_one then
          update public.care_events set due_time = target where id = ev.id;
        end if;
      end loop;
    end if;
    if new.assigned_to is distinct from old.assigned_to then
      update public.care_events set assigned_to = new.assigned_to
      where plan_id = new.id and status = 'pending'
        and assigned_to is not distinct from old.assigned_to;
    end if;
  end if;
  perform private.generate_care_events(new.id);
  return null;
end $$;
