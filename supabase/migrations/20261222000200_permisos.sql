-- Permisos de la V1. Todo acceso se niega salvo lo que se concede aquí.
--   owner:     todo
--   caregiver: marca cuidados, cambia planes, agrega registros y corrige los propios
--   viewer:    ve todo, incluidos los gastos, y no cambia nada

-- Mascotas en las que la persona actual tiene alguno de estos roles.
create function private.my_pets(roles public.member_role[]) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select pet_id from public.pet_members
  where user_id = (select auth.uid()) and role = any (roles)
$$;

create function private.my_co_members() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select other.user_id from public.pet_members mine
  join public.pet_members other using (pet_id)
  where mine.user_id = (select auth.uid())
$$;

revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_pets(public.member_role[]), private.my_co_members()
  to authenticated;
grant execute on all functions in schema private to service_role;

revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

alter table public.profiles enable row level security;
alter table public.pets enable row level security;
alter table public.pet_members enable row level security;
alter table public.pet_invitations enable row level security;
alter table public.health_records enable row level security;
alter table public.weights enable row level security;
alter table public.care_templates enable row level security;
alter table public.care_plans enable row level security;
alter table public.care_events enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.reminder_deliveries enable row level security;
alter table public.expenses enable row level security;

-- profiles: cada quien edita el suyo; se ven entre quienes comparten mascota.
grant select, update (display_name, timezone, reminder_time) on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or id in (select private.my_co_members()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- pets: se crean con create_pet().
grant select, delete, update (name, species, breed, birth_date, birth_date_approximate, sex,
  neutered, diet_note, photo_path, collar_color, archived_at) on public.pets to authenticated;
create policy pets_select on public.pets for select to authenticated
  using (id in (select private.my_pets('{owner,caregiver,viewer}')));
create policy pets_update on public.pets for update to authenticated
  using (id in (select private.my_pets('{owner}')));
create policy pets_delete on public.pets for delete to authenticated
  using (id in (select private.my_pets('{owner}')));

-- pet_members: se entra solo con accept_invitation(); cualquiera puede salirse.
grant select, delete, update (role) on public.pet_members to authenticated;
create policy pet_members_select on public.pet_members for select to authenticated
  using (pet_id in (select private.my_pets('{owner,caregiver,viewer}')));
create policy pet_members_update on public.pet_members for update to authenticated
  using (pet_id in (select private.my_pets('{owner}')));
create policy pet_members_delete on public.pet_members for delete to authenticated
  using (user_id = (select auth.uid()) or pet_id in (select private.my_pets('{owner}')));

-- pet_invitations: solo dueños; el código cifrado nunca se expone.
grant select (id, pet_id, role, created_by, expires_at, accepted_by, accepted_at, revoked_at, created_at),
  update (revoked_at) on public.pet_invitations to authenticated;
create policy pet_invitations_select on public.pet_invitations for select to authenticated
  using (pet_id in (select private.my_pets('{owner}')));
create policy pet_invitations_update on public.pet_invitations for update to authenticated
  using (pet_id in (select private.my_pets('{owner}')));

-- Registros con autor: el dueño corrige todos; el cuidador, los propios.
grant select, delete, insert (id, pet_id, kind, title, occurred_on, note, attachment_path),
  update (kind, title, occurred_on, note, attachment_path) on public.health_records to authenticated;
grant select, delete, insert (id, pet_id, weighed_on, kg),
  update (weighed_on, kg) on public.weights to authenticated;
grant select, delete,
  insert (id, pet_id, amount, currency, category, spent_on, paid_by, care_event_id, note),
  update (amount, currency, category, spent_on, paid_by, care_event_id, note)
  on public.expenses to authenticated;

do $$
declare t text;
begin
  foreach t in array array['health_records', 'weights', 'expenses'] loop
    execute format($p$
      create policy %1$s_select on public.%1$s for select to authenticated
        using (pet_id in (select private.my_pets('{owner,caregiver,viewer}')));
      create policy %1$s_insert on public.%1$s for insert to authenticated
        with check (created_by = (select auth.uid())
                    and pet_id in (select private.my_pets('{owner,caregiver}')));
      create policy %1$s_update on public.%1$s for update to authenticated
        using (pet_id in (select private.my_pets('{owner}'))
               or (created_by = (select auth.uid())
                   and pet_id in (select private.my_pets('{caregiver}'))));
      create policy %1$s_delete on public.%1$s for delete to authenticated
        using (pet_id in (select private.my_pets('{owner}'))
               or (created_by = (select auth.uid())
                   and pet_id in (select private.my_pets('{caregiver}'))));
    $p$, t);
  end loop;
end $$;

grant select on public.care_templates to authenticated;
create policy care_templates_select on public.care_templates for select to authenticated using (true);

-- care_plans: dueño y cuidador los cambian. Borrar elimina el historial, así que es del dueño;
-- para terminar un cuidado se usa active = false.
grant select, delete,
  insert (id, pet_id, kind, title, note, starts_on, times, repeat_every, repeat_unit, repeat_from,
          ends_on, remind_days_before, assigned_to),
  update (kind, title, note, starts_on, times, repeat_every, repeat_unit, repeat_from,
          ends_on, remind_days_before, assigned_to, active)
  on public.care_plans to authenticated;
create policy care_plans_select on public.care_plans for select to authenticated
  using (pet_id in (select private.my_pets('{owner,caregiver,viewer}')));
create policy care_plans_insert on public.care_plans for insert to authenticated
  with check (created_by = (select auth.uid())
              and pet_id in (select private.my_pets('{owner,caregiver}')));
create policy care_plans_update on public.care_plans for update to authenticated
  using (pet_id in (select private.my_pets('{owner,caregiver}')));
create policy care_plans_delete on public.care_plans for delete to authenticated
  using (pet_id in (select private.my_pets('{owner}')));

-- care_events: el estado cambia solo con complete_care_event() y reopen_care_event().
grant select, update (assigned_to) on public.care_events to authenticated;
create policy care_events_select on public.care_events for select to authenticated
  using (pet_id in (select private.my_pets('{owner,caregiver,viewer}')));
create policy care_events_update on public.care_events for update to authenticated
  using (pet_id in (select private.my_pets('{owner,caregiver}')));

-- push_subscriptions: se registran con register_push_subscription().
grant select, delete on public.push_subscriptions to authenticated;
create policy push_subscriptions_select on public.push_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));
create policy push_subscriptions_delete on public.push_subscriptions for delete to authenticated
  using (user_id = (select auth.uid()));

-- reminder_deliveries: sin políticas; solo la usa el envío de recordatorios.

-- Funciones que llama la app --------------------------------------------------

create function public.create_pet(
  p_name text, p_species public.pet_species, p_breed text default null,
  p_birth_date date default null, p_birth_date_approximate boolean default false,
  p_sex public.pet_sex default 'unknown', p_neutered boolean default null,
  p_diet_note text default null, p_collar_color text default 'azul'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  insert into public.pets (name, species, breed, birth_date, birth_date_approximate, sex,
                           neutered, diet_note, collar_color, created_by)
  values (btrim(p_name), p_species, p_breed, p_birth_date, p_birth_date_approximate, p_sex,
          p_neutered, p_diet_note, p_collar_color, auth.uid())
  returning id into new_id;
  insert into public.pet_members (pet_id, user_id, role) values (new_id, auth.uid(), 'owner');
  return new_id;
end $$;

-- Devuelve el código una sola vez; en la tabla queda solo su hash.
create function public.create_invitation(p_pet_id uuid, p_role public.member_role)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare new_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if p_pet_id not in (select private.my_pets('{owner}')) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    insert into public.pet_invitations as i (pet_id, role, token_hash, created_by)
    values (p_pet_id, p_role, encode(sha256(convert_to(new_token, 'UTF8')), 'hex'), auth.uid())
    returning i.id, new_token, i.expires_at;
end $$;

-- Sin filas: el link no existe, venció, se usó o se anuló.
create function public.preview_invitation(p_token text)
returns table (pet_name text, pet_photo_path text, role public.member_role, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.name, p.photo_path, i.role, i.expires_at
  from public.pet_invitations i join public.pets p on p.id = i.pet_id
  where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
$$;

create function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.pet_invitations;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into inv from public.pet_invitations
    where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if not found or inv.revoked_at is not null or inv.expires_at <= now()
     or (inv.accepted_at is not null and inv.accepted_by is distinct from auth.uid()) then
    raise exception 'invitation_invalid' using errcode = 'P0001';
  end if;
  -- Quien ya es miembro conserva su rol y no gasta el link.
  if exists (select 1 from public.pet_members where pet_id = inv.pet_id and user_id = auth.uid()) then
    return inv.pet_id;
  end if;
  -- Un link ya usado no sirve para volver a entrar después de salir.
  if inv.accepted_at is not null then
    raise exception 'invitation_invalid' using errcode = 'P0001';
  end if;
  insert into public.pet_members (pet_id, user_id, role) values (inv.pet_id, auth.uid(), inv.role);
  update public.pet_invitations set accepted_by = auth.uid(), accepted_at = now() where id = inv.id;
  return inv.pet_id;
end $$;

-- Si dos personas marcan lo mismo, queda la primera. Devuelve siempre cómo quedó el evento.
create function public.complete_care_event(
  p_event_id uuid, p_status public.care_status default 'done', p_note text default null
) returns public.care_events
language plpgsql security definer set search_path = '' as $$
declare ev public.care_events;
begin
  if p_status = 'pending' then raise exception 'invalid_status' using errcode = '22023'; end if;
  select * into ev from public.care_events where id = p_event_id for update;
  if not found or ev.pet_id not in (select private.my_pets('{owner,caregiver}')) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if ev.status <> 'pending' then return ev; end if;
  update public.care_events
    set status = p_status, done_by = auth.uid(), done_at = now(), note = coalesce(p_note, note)
    where id = ev.id returning * into ev;
  perform private.generate_care_events(ev.plan_id);
  return ev;
end $$;

-- Deshacer: la persona que lo marcó o un dueño.
create function public.reopen_care_event(p_event_id uuid) returns public.care_events
language plpgsql security definer set search_path = '' as $$
declare ev public.care_events; from_completed boolean;
begin
  select * into ev from public.care_events where id = p_event_id for update;
  if not found or not (
    ev.pet_id in (select private.my_pets('{owner}'))
    or (ev.done_by = auth.uid() and ev.pet_id in (select private.my_pets('{caregiver}')))
  ) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if ev.status = 'pending' then return ev; end if;
  select repeat_from = 'completed' into from_completed from public.care_plans where id = ev.plan_id;
  if from_completed then
    if exists (select 1 from public.care_events
               where plan_id = ev.plan_id and status <> 'pending' and done_at > ev.done_at) then
      raise exception 'not_latest_event' using errcode = 'P0001';
    end if;
    delete from public.care_events where plan_id = ev.plan_id and status = 'pending';
  end if;
  update public.care_events set status = 'pending', done_by = null, done_at = null
    where id = ev.id returning * into ev;
  return ev;
end $$;

-- Un dispositivo pertenece a la última persona que activó los avisos en él.
create function public.register_push_subscription(
  p_endpoint text, p_p256dh text, p_auth_key text, p_user_agent text default null
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_key, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth_key, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh,
        auth_key = excluded.auth_key, user_agent = excluded.user_agent;
end $$;

revoke execute on function
  public.create_pet, public.create_invitation, public.preview_invitation, public.accept_invitation,
  public.complete_care_event, public.reopen_care_event, public.register_push_subscription
  from public, anon;
grant execute on function
  public.create_pet, public.create_invitation, public.preview_invitation, public.accept_invitation,
  public.complete_care_event, public.reopen_care_event, public.register_push_subscription
  to authenticated;
-- El invitado ve la mascota antes de crear su cuenta.
grant execute on function public.preview_invitation to anon;
