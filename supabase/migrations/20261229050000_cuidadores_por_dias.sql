-- Cuidar por unos días: un acceso con fecha de inicio y de fin, y las indicaciones de la casa.
--   Las dos fechas cuentan completas y en hora de Lima. Sin fechas, el acceso no termina.
--   El límite se cumple en private.my_pets(): todas las políticas y funciones pasan por ella.
--   Quien terminó sigue en la lista de los dueños, sin acceso a nada, para saber quién hizo qué
--   y poder darle fechas nuevas.
alter table public.pet_members
  add column starts_on date,
  add column ends_on date,
  add constraint pet_members_dates check (
    (starts_on is null) = (ends_on is null) and ends_on >= starts_on
    and starts_on >= '2000-01-01' and ends_on <= '2100-12-31'),
  add constraint pet_members_owner_no_dates check (role <> 'owner' or ends_on is null);

alter table public.pet_invitations
  add column starts_on date,
  add column ends_on date,
  add column house_note text check (char_length(house_note) <= 2000),
  add constraint pet_invitations_dates check (
    (starts_on is null) = (ends_on is null) and ends_on >= starts_on
    and starts_on >= '2000-01-01' and ends_on <= '2100-12-31');

create function private.today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'America/Lima')::date $$;

-- Mascotas a las que la persona actual puede entrar hoy con alguno de estos roles.
create or replace function private.my_pets(roles public.member_role[]) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select pet_id from public.pet_members
  where user_id = (select auth.uid()) and role = any (roles)
    and (ends_on is null or (select private.today()) between starts_on and ends_on)
$$;

create or replace function private.my_co_members() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select other.user_id from public.pet_members mine
  join public.pet_members other using (pet_id)
  where mine.user_id = (select auth.uid())
    and (mine.ends_on is null or (select private.today()) between mine.starts_on and mine.ends_on)
$$;

-- A quien terminó solo lo ven los dueños en la lista de personas, y solo ellos cambian las fechas.
-- Su nombre lo siguen viendo todos los miembros, para saber quién hizo qué.
drop policy pet_members_select on public.pet_members;
create policy pet_members_select on public.pet_members for select to authenticated
  using (pet_id in (select private.my_pets('{owner}'))
         or (pet_id in (select private.my_pets('{caregiver,viewer}'))
             and (ends_on is null or ends_on >= (select private.today()))));
grant update (starts_on, ends_on) on public.pet_members to authenticated;
grant select (starts_on, ends_on) on public.pet_invitations to authenticated;

-- Indicaciones de la casa: las escriben los dueños y las lee solo la persona invitada, mientras
-- tenga acceso. Se borran cuando deja de ser miembro.
create table public.house_notes (
  pet_id uuid not null,
  user_id uuid not null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  primary key (pet_id, user_id),
  foreign key (pet_id, user_id) references public.pet_members (pet_id, user_id) on delete cascade
);
revoke all on public.house_notes from anon, authenticated;
grant all on public.house_notes to service_role;
grant select, insert, update, delete on public.house_notes to authenticated;
alter table public.house_notes enable row level security;
create policy house_notes_select on public.house_notes for select to authenticated
  using (pet_id in (select private.my_pets('{owner}'))
         or (user_id = (select auth.uid()) and pet_id in (select private.my_pets('{caregiver,viewer}'))));
create policy house_notes_insert on public.house_notes for insert to authenticated
  with check (pet_id in (select private.my_pets('{owner}')));
create policy house_notes_update on public.house_notes for update to authenticated
  using (pet_id in (select private.my_pets('{owner}')));
create policy house_notes_delete on public.house_notes for delete to authenticated
  using (pet_id in (select private.my_pets('{owner}')));

-- Mis accesos con fecha, también los que aún no empiezan o terminaron hace poco: así la app puede
-- decir por qué no aparece la mascota. Fuera de fecha solo se sabe su nombre.
create function public.my_stays()
returns table (pet_id uuid, pet_name text, starts_on date, ends_on date, today date)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, m.starts_on, m.ends_on, private.today()
  from public.pet_members m join public.pets p on p.id = m.pet_id
  where m.user_id = auth.uid() and m.ends_on >= private.today() - 7 and p.archived_at is null
  order by m.starts_on, p.name
$$;

-- Salir de una mascota. Hace falta una función porque quien aún no empieza, o ya terminó, no ve su
-- propia fila y no podría borrarla. Devuelve si había algo de qué salir.
create function public.leave_pet(p_pet_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.pet_members where pet_id = p_pet_id and user_id = auth.uid();
  return found;
end $$;

-- Invitaciones ----------------------------------------------------------------

drop function public.create_invitation(uuid, public.member_role);
create function public.create_invitation(
  p_pet_id uuid, p_role public.member_role,
  p_starts_on date default null, p_ends_on date default null, p_house_note text default null
) returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare new_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not exists (select 1 from private.my_pets('{owner}') mine where mine = p_pet_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_ends_on < private.today() then
    raise exception 'stay_ended' using errcode = 'P0001';
  end if;
  return query
    insert into public.pet_invitations as i
      (pet_id, role, token_hash, created_by, starts_on, ends_on, house_note, expires_at)
    values (p_pet_id, p_role, encode(sha256(convert_to(new_token, 'UTF8')), 'hex'), auth.uid(),
            p_starts_on, p_ends_on, nullif(btrim(p_house_note), ''),
            -- El link no dura más que el acceso que da.
            least(now() + interval '7 days', (p_ends_on + 1)::timestamp at time zone 'America/Lima'))
    returning i.id, new_token, i.expires_at;
end $$;

drop function public.preview_invitation(text);
create function public.preview_invitation(p_token text)
returns table (pet_name text, pet_photo_path text, role public.member_role, expires_at timestamptz,
               starts_on date, ends_on date)
language sql stable security definer set search_path = '' as $$
  select p.name, p.photo_path, i.role, i.expires_at, i.starts_on, i.ends_on
  from public.pet_invitations i join public.pets p on p.id = i.pet_id
  where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
$$;

create or replace function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.pet_invitations; mine public.pet_members;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into inv from public.pet_invitations
    where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if not found or inv.revoked_at is not null or inv.expires_at <= now()
     or (inv.accepted_at is not null and inv.accepted_by is distinct from auth.uid()) then
    raise exception 'invitation_invalid' using errcode = 'P0001';
  end if;
  select * into mine from public.pet_members
    where pet_id = inv.pet_id and user_id = auth.uid() for update;
  -- Quien ya es miembro sin fecha de fin conserva su rol y no gasta el link.
  -- Con fechas, un link nuevo las reemplaza; volver a abrir el que ya usó no cambia nada.
  if mine.user_id is not null and (mine.ends_on is null or inv.accepted_at is not null) then
    return inv.pet_id;
  end if;
  -- Un link ya usado no sirve para volver a entrar después de salir.
  if inv.accepted_at is not null then
    raise exception 'invitation_invalid' using errcode = 'P0001';
  end if;
  insert into public.pet_members (pet_id, user_id, role, starts_on, ends_on)
    values (inv.pet_id, auth.uid(), inv.role, inv.starts_on, inv.ends_on)
    on conflict (pet_id, user_id) do update
      set role = excluded.role, starts_on = excluded.starts_on, ends_on = excluded.ends_on;
  if inv.house_note is not null then
    insert into public.house_notes (pet_id, user_id, body)
      values (inv.pet_id, auth.uid(), inv.house_note)
      on conflict (pet_id, user_id) do update set body = excluded.body;
  end if;
  -- Las indicaciones ya están en su lugar: no queda otra copia en el link.
  update public.pet_invitations
    set accepted_by = auth.uid(), accepted_at = now(), house_note = null where id = inv.id;
  return inv.pet_id;
end $$;

revoke execute on function
  public.my_stays, public.leave_pet, public.create_invitation, public.preview_invitation
  from public, anon, authenticated;
grant execute on function
  public.my_stays, public.leave_pet, public.create_invitation, public.preview_invitation
  to authenticated;
grant execute on function public.preview_invitation to anon;

-- Responsables y avisos -------------------------------------------------------

-- Se puede dejar a cargo a alguien que aún no empieza, pero no a quien ya terminó.
create or replace function private.check_assignee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assigned_to is not null
     and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to)
     and not exists (
       select 1 from public.pet_members
       where pet_id = new.pet_id and user_id = new.assigned_to and role <> 'viewer'
         and (ends_on is null or ends_on >= private.today())
     ) then
    raise exception 'assignee_not_allowed' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Solo se avisa a quien tenía acceso en el momento del aviso y lo sigue teniendo. Si la persona a
-- cargo no lo tenía, se avisa a los demás: ningún cuidado se queda sin aviso.
create or replace function private.due_reminders(p_now timestamptz)
returns table (care_event_id uuid, user_id uuid, days_before int, scheduled_for timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.id, m.user_id, d.days, s.moment
  from public.care_events e
  join public.care_plans c on c.id = e.plan_id
  join public.pets p on p.id = e.pet_id
  join public.pet_members m on m.pet_id = e.pet_id and m.role <> 'viewer'
  join public.profiles who on who.id = m.user_id
  left join public.pet_members a on a.pet_id = e.pet_id and a.user_id = e.assigned_to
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
    and (m.ends_on is null or (
      (s.moment at time zone 'America/Lima')::date between m.starts_on and m.ends_on
      and (p_now at time zone 'America/Lima')::date between m.starts_on and m.ends_on))
    and (e.assigned_to is null or e.assigned_to = m.user_id
         or (s.moment at time zone 'America/Lima')::date not between a.starts_on and a.ends_on)
$$;

-- Cada noche: lo pendiente de quien terminó queda sin responsable, y las indicaciones de los links
-- que ya no sirven se borran.
create function private.close_stays() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.care_plans c set assigned_to = null from public.pet_members m
    where m.pet_id = c.pet_id and m.user_id = c.assigned_to and m.ends_on < private.today();
  update public.care_events e set assigned_to = null from public.pet_members m
    where m.pet_id = e.pet_id and m.user_id = e.assigned_to and m.ends_on < private.today()
      and e.status = 'pending';
  update public.pet_invitations set house_note = null
    where house_note is not null and (revoked_at is not null or expires_at <= now());
end $$;

create or replace function private.refresh_care_events() returns void
language plpgsql security definer set search_path = '' as $$
declare plan_id uuid;
begin
  perform private.close_stays();
  for plan_id in
    select c.id from public.care_plans c join public.pets p on p.id = c.pet_id
    where c.active and p.archived_at is null
  loop
    perform private.generate_care_events(plan_id);
  end loop;
end $$;

-- Borrar la cuenta: quien ya terminó no cuenta como alguien que cuida a la mascota.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  solas uuid[];
begin
  if me is null then raise exception 'not_authenticated' using errcode = '42501'; end if;

  -- Con sus mascotas bloqueadas, nadie entra ni cambia de rol mientras tanto.
  perform 1 from public.pets
    where id in (select pet_id from public.pet_members where user_id = me)
    order by id for update;

  if exists (
    select 1 from public.pet_members mio
    where mio.user_id = me and mio.role = 'owner'
      and exists (select 1 from public.pet_members o
                  where o.pet_id = mio.pet_id and o.user_id <> me
                    and (o.ends_on is null or o.ends_on >= private.today()))
      and not exists (select 1 from public.pet_members o
                      where o.pet_id = mio.pet_id and o.user_id <> me and o.role = 'owner')
  ) then
    raise exception 'last_owner' using errcode = 'P0001';
  end if;

  select coalesce(array_agg(mio.pet_id), '{}') into solas from public.pet_members mio
    where mio.user_id = me and mio.role = 'owner'
      and not exists (select 1 from public.pet_members o
                      where o.pet_id = mio.pet_id and o.user_id <> me
                        and (o.ends_on is null or o.ends_on >= private.today()));

  -- Los archivos se borran antes, desde la app: después nadie tendría permiso sobre ellos.
  if exists (select 1 from storage.objects
             where bucket_id = 'pets' and split_part(name, '/', 1) = any (solas::text[])) then
    raise exception 'files_remaining' using errcode = 'P0001';
  end if;

  delete from public.pets where id = any (solas);
  delete from public.pet_members where user_id = me;
  delete from auth.users where id = me;
end $$;

revoke execute on function private.today, private.close_stays from public, anon, authenticated;
-- Las políticas la usan directamente.
grant execute on function private.today to authenticated, service_role;
