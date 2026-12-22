-- Envío de recordatorios: a quién y cuándo se avisa, y las dos tareas programadas.
-- El mensaje lo arma y lo envía la app en /api/recordatorios (src/features/avisos/envio.ts).

-- Un aviso por cuidado, persona y anticipación, aunque la persona cambie su hora.
alter table public.reminder_deliveries
  add column days_before int not null,
  add column attempts int not null default 0,
  add column claimed_at timestamptz;
create unique index reminder_deliveries_once_idx
  on public.reminder_deliveries (care_event_id, user_id, days_before, channel);

-- Avisos que tocan en este momento. El mismo día manda la hora del cuidado; si no tiene, o si es
-- un aviso anticipado, la hora que eligió la persona. Todo en la zona horaria de cada persona.
create function private.due_reminders(p_now timestamptz)
returns table (care_event_id uuid, user_id uuid, days_before int, scheduled_for timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.id, m.user_id, d.days, s.moment
  from public.care_events e
  join public.care_plans c on c.id = e.plan_id
  join public.pets p on p.id = e.pet_id
  join public.pet_members m on m.pet_id = e.pet_id and m.role <> 'viewer'
    and (e.assigned_to is null or e.assigned_to = m.user_id)
  join public.profiles who on who.id = m.user_id
  cross join lateral (select distinct unnest(c.remind_days_before) as days) d
  cross join lateral (
    select ((e.due_on - d.days)
            + case when d.days = 0 then coalesce(e.due_time, who.reminder_time) else who.reminder_time end)
           at time zone who.timezone as moment
  ) s
  where e.status = 'pending' and c.active and p.archived_at is null
    -- Acota la búsqueda: 60 días es la mayor anticipación.
    and e.due_on between p_now::date - 2 and p_now::date + 62
    -- Si el envío estuvo caído se pone al día, pero no con avisos de más de 12 horas.
    and s.moment <= p_now and s.moment > p_now - interval '12 hours'
    -- Nada de horas que ya habían pasado al crear el cuidado o al unirse la persona.
    and s.moment >= greatest(e.created_at, m.created_at)
$$;

-- Reserva los avisos que tocan. Dos envíos a la vez nunca reciben el mismo. Si uno se corta antes
-- de llamar a finish_reminder(), el aviso se vuelve a tomar 10 minutos después, hasta 3 veces.
create function public.claim_reminders(
  p_push boolean, p_email boolean, p_limit int default 50, p_now timestamptz default now()
) returns table (
  delivery_id uuid, channel public.reminder_channel, user_id uuid, email text, timezone text,
  pet_name text, care_event_id uuid, title text, due_on date, due_time time
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  insert into public.reminder_deliveries (care_event_id, user_id, days_before, scheduled_for, channel)
  select r.care_event_id, r.user_id, r.days_before, r.scheduled_for, c.channel
  from private.due_reminders(p_now) r
  cross join lateral (
    select (case
      when p_push and exists (select 1 from public.push_subscriptions s where s.user_id = r.user_id)
        then 'push'
      when p_email then 'email'
    end)::public.reminder_channel as channel
  ) c
  where c.channel is not null and not exists (
    select 1 from public.reminder_deliveries x
    where x.care_event_id = r.care_event_id and x.user_id = r.user_id and x.days_before = r.days_before
  )
  on conflict do nothing;

  return query
    with free as (
      -- Se vuelve a cruzar con lo que toca: quizá ya lo hicieron o cambió el responsable.
      select d.id from public.reminder_deliveries d
      join private.due_reminders(p_now) r
        on r.care_event_id = d.care_event_id and r.user_id = d.user_id and r.days_before = d.days_before
      where d.status = 'pending' and d.attempts < 3
        and (d.claimed_at is null or d.claimed_at <= p_now - interval '10 minutes')
        and case d.channel when 'push' then p_push else p_email end
      order by d.user_id, d.scheduled_for, d.id
      limit p_limit
      for update of d skip locked
    ), taken as (
      update public.reminder_deliveries d set claimed_at = p_now, attempts = d.attempts + 1
      from free where d.id = free.id
      returning d.*
    )
    select t.id, t.channel, t.user_id, u.email::text, who.timezone, p.name, e.id, c.title, e.due_on, e.due_time
    from taken t
    join public.profiles who on who.id = t.user_id
    join auth.users u on u.id = t.user_id
    join public.care_events e on e.id = t.care_event_id
    join public.care_plans c on c.id = e.plan_id
    join public.pets p on p.id = e.pet_id
    order by t.user_id, t.scheduled_for, t.id;
end $$;

-- Cierra un aviso tomado. Un aviso al celular que falla sin reintento pasa al correo.
create function public.finish_reminder(
  p_id uuid, p_sent boolean, p_error text default null, p_retry boolean default false
) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.reminder_deliveries;
begin
  update public.reminder_deliveries set
    status = case when p_sent then 'sent' when p_retry and attempts < 3 then 'pending' else 'failed' end
      ::public.delivery_status,
    sent_at = case when p_sent then now() end,
    error = case when p_sent then null else left(p_error, 500) end
  where id = p_id and status = 'pending'
  returning * into d;
  if d.status = 'failed' and d.channel = 'push' then
    insert into public.reminder_deliveries (care_event_id, user_id, days_before, scheduled_for, channel)
    values (d.care_event_id, d.user_id, d.days_before, d.scheduled_for, 'email')
    on conflict do nothing;
  end if;
end $$;

-- Pide a la app que envíe. La dirección y el secreto se guardan en Vault, nunca aquí.
create function private.call_reminders() returns void
language plpgsql security definer set search_path = '' as $$
declare target text; secret text;
begin
  select decrypted_secret into target from vault.decrypted_secrets where name = 'recordatorios_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'recordatorios_secreto';
  -- El error queda a la vista en el historial de Cron.
  if target is null or secret is null then
    raise exception 'Falta recordatorios_url o recordatorios_secreto en Vault (ver src/features/avisos/README.md)';
  end if;
  perform net.http_post(
    url := target,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret),
    timeout_milliseconds := 60000
  );
end $$;

revoke execute on function
  private.due_reminders, private.call_reminders, public.claim_reminders, public.finish_reminder
  from public, anon, authenticated;
grant execute on function public.claim_reminders, public.finish_reminder to service_role;

-- Tareas programadas, en hora UTC. pg_cron solo existe en la base principal de Supabase; en un
-- Postgres normal o en una base temporal de pruebas se omiten.
do $$ begin
  if current_database() is distinct from current_setting('cron.database_name', true)
     or (select count(*) from pg_available_extensions where name in ('pg_cron', 'pg_net')) < 2 then
    raise notice 'Sin pg_cron: no se programan los recordatorios ni la tarea nocturna';
    return;
  end if;
  create extension if not exists pg_cron with schema pg_catalog;
  create extension if not exists pg_net with schema extensions;
  -- 00:10 en Lima: crea los cuidados que siguen.
  perform cron.schedule('cuidados-nocturna', '10 5 * * *', 'select private.refresh_care_events()');
  perform cron.schedule('recordatorios', '*/15 * * * *', 'select private.call_reminders()');
end $$;
