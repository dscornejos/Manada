-- Esquema de la V1 de Manada: tablas, reglas y funciones internas.
-- Los permisos están en la migración siguiente.

create schema if not exists private;

create type public.member_role as enum ('owner', 'caregiver', 'viewer');
create type public.pet_species as enum ('dog', 'cat', 'other');
create type public.pet_sex as enum ('female', 'male', 'unknown');
create type public.health_kind as enum ('allergy', 'condition', 'vaccine', 'visit');
create type public.care_kind as enum
  ('vaccine', 'deworming', 'antiparasitic', 'bath', 'grooming', 'medication', 'vet_visit', 'other');
create type public.repeat_unit as enum ('day', 'week', 'month', 'year');
create type public.repeat_from as enum ('scheduled', 'completed');
create type public.care_status as enum ('pending', 'done', 'skipped');
create type public.expense_category as enum
  ('food', 'vet', 'medicine', 'grooming', 'accessories', 'other');
create type public.reminder_channel as enum ('push', 'email');
create type public.delivery_status as enum ('pending', 'sent', 'failed');

-- Personas ------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  timezone text not null default 'America/Lima',
  reminder_time time not null default '08:00',
  created_at timestamptz not null default now()
);

create function private.check_timezone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid_timezone' using errcode = '22023';
  end if;
  return new;
end $$;

create trigger profiles_timezone before insert or update of timezone on public.profiles
  for each row execute function private.check_timezone();

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name',
                                new.raw_user_meta_data ->> 'name', ''), 80));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Mascotas y miembros ---------------------------------------------------------

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  species public.pet_species not null,
  breed text check (char_length(breed) <= 80),
  birth_date date,
  birth_date_approximate boolean not null default false,
  sex public.pet_sex not null default 'unknown',
  neutered boolean,
  diet_note text check (char_length(diet_note) <= 1000),
  photo_path text,
  collar_color text not null default 'azul'
    check (collar_color in ('rojo', 'azul', 'mostaza', 'verde', 'morado', 'naranja')),
  created_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  constraint pets_photo_in_own_folder check (photo_path like id::text || '/%')
);

create table public.pet_members (
  pet_id uuid not null references public.pets (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null,
  created_at timestamptz not null default now(),
  primary key (pet_id, user_id)
);
create index pet_members_user_idx on public.pet_members (user_id);

create table public.pet_invitations (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets (id) on delete cascade,
  role public.member_role not null check (role <> 'owner'),
  token_hash text not null unique,
  created_by uuid references public.profiles (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index pet_invitations_pet_idx on public.pet_invitations (pet_id);

-- Siempre queda al menos un dueño. Si la mascota se está borrando, no aplica.
create function private.keep_one_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    perform 1 from public.pets where id = old.pet_id for update;
    if found and not exists (
      select 1 from public.pet_members
      where pet_id = old.pet_id and role = 'owner' and user_id <> old.user_id
    ) then
      raise exception 'last_owner' using errcode = 'P0001';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger pet_members_keep_owner before update or delete on public.pet_members
  for each row execute function private.keep_one_owner();

-- Salud y peso ----------------------------------------------------------------

create table public.health_records (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets (id) on delete cascade,
  kind public.health_kind not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  occurred_on date,
  note text check (char_length(note) <= 2000),
  attachment_path text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint health_attachment_in_pet_folder check (attachment_path like pet_id::text || '/%')
);
create index health_records_pet_idx on public.health_records (pet_id, occurred_on desc);

create table public.weights (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets (id) on delete cascade,
  weighed_on date not null,
  kg numeric(6, 2) not null check (kg > 0),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index weights_pet_idx on public.weights (pet_id, weighed_on desc);

-- Cuidados --------------------------------------------------------------------

create table public.care_templates (
  id uuid primary key default gen_random_uuid(),
  species public.pet_species not null,
  kind public.care_kind not null,
  title text not null,
  repeat_every int check (repeat_every between 1 and 365),
  repeat_unit public.repeat_unit,
  repeat_from public.repeat_from not null default 'scheduled',
  note text,
  reviewed_by_vet boolean not null default false,
  sort_order int not null default 0,
  unique (species, title),
  check ((repeat_every is null) = (repeat_unit is null))
);

create table public.care_plans (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets (id) on delete cascade,
  kind public.care_kind not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  note text check (char_length(note) <= 1000),
  starts_on date not null,
  times time[] not null default '{}' check (cardinality(times) <= 6),
  repeat_every int check (repeat_every between 1 and 365),
  repeat_unit public.repeat_unit,
  repeat_from public.repeat_from not null default 'scheduled',
  ends_on date,
  remind_days_before int[] not null default '{0}'
    check (cardinality(remind_days_before) <= 5
           and 0 <= all (remind_days_before) and 60 >= all (remind_days_before)),
  assigned_to uuid references public.profiles (id) on delete set null,
  active boolean not null default true,
  -- Desde qué día se generan eventos; evita crear años de eventos atrasados.
  generate_from date not null default (now() at time zone 'America/Lima')::date,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, pet_id),
  check ((repeat_every is null) = (repeat_unit is null)),
  check (ends_on >= starts_on),
  check (repeat_from = 'scheduled' or (repeat_every is not null and cardinality(times) <= 1))
);
create index care_plans_pet_idx on public.care_plans (pet_id);

create table public.care_events (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  pet_id uuid not null,
  due_on date not null,
  due_time time,
  assigned_to uuid references public.profiles (id) on delete set null,
  status public.care_status not null default 'pending',
  done_by uuid references public.profiles (id) on delete set null,
  done_at timestamptz,
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  foreign key (plan_id, pet_id) references public.care_plans (id, pet_id) on delete cascade,
  unique (id, pet_id),
  unique nulls not distinct (plan_id, due_on, due_time),
  check ((status = 'pending') = (done_at is null))
);
create index care_events_pet_due_idx on public.care_events (pet_id, due_on);
create index care_events_pending_idx on public.care_events (due_on) where status = 'pending';

-- Un responsable debe poder marcar cuidados de esa mascota.
create function private.check_assignee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assigned_to is not null
     and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to)
     and not exists (
       select 1 from public.pet_members
       where pet_id = new.pet_id and user_id = new.assigned_to and role <> 'viewer'
     ) then
    raise exception 'assignee_not_allowed' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger care_plans_assignee before insert or update of assigned_to on public.care_plans
  for each row execute function private.check_assignee();
create trigger care_events_assignee before insert or update of assigned_to on public.care_events
  for each row execute function private.check_assignee();

-- Crea los eventos que faltan de un plan. Se puede llamar varias veces sin duplicar.
create function private.generate_care_events(p_plan_id uuid, p_horizon_days int default 60)
returns void language plpgsql security definer set search_path = '' as $$
declare
  plan public.care_plans;
  today date := (now() at time zone 'America/Lima')::date;
  step interval;
  slots time[];
  due date;
  last_done date;
  k int := 0;
begin
  select * into plan from public.care_plans where id = p_plan_id for update;
  if not found or not plan.active then return; end if;

  slots := case when cardinality(plan.times) = 0 then array[null::time] else plan.times end;

  if plan.repeat_every is null then
    insert into public.care_events (plan_id, pet_id, due_on, due_time, assigned_to)
    select plan.id, plan.pet_id, plan.starts_on, t, plan.assigned_to from unnest(slots) t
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
    select max(case when status = 'done' then (done_at at time zone 'America/Lima')::date else due_on end)
      into last_done from public.care_events where plan_id = plan.id;
    due := case when last_done is null then plan.starts_on
                else greatest((last_done + step)::date, plan.starts_on) end;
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
    on conflict do nothing;
    -- Cubre el horizonte y deja siempre al menos un evento futuro.
    exit when due >= today + p_horizon_days;
  end loop;
end $$;

-- La ejecuta cada noche la tarea programada (parte 9).
create function private.refresh_care_events() returns void
language plpgsql security definer set search_path = '' as $$
declare plan_id uuid;
begin
  for plan_id in
    select c.id from public.care_plans c join public.pets p on p.id = c.pet_id
    where c.active and p.archived_at is null
  loop
    perform private.generate_care_events(plan_id);
  end loop;
end $$;

create function private.care_plan_before_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.generate_from := (now() at time zone 'America/Lima')::date;
  return new;
end $$;

create function private.care_plan_after_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'America/Lima')::date;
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
    if new.assigned_to is distinct from old.assigned_to then
      update public.care_events set assigned_to = new.assigned_to
      where plan_id = new.id and status = 'pending'
        and assigned_to is not distinct from old.assigned_to;
    end if;
  end if;
  perform private.generate_care_events(new.id);
  return null;
end $$;

create trigger care_plans_restart
  before update of starts_on, times, repeat_every, repeat_unit, repeat_from, ends_on, active
  on public.care_plans for each row
  when ((new.starts_on, new.times, new.repeat_every, new.repeat_unit, new.repeat_from, new.ends_on, new.active)
        is distinct from
        (old.starts_on, old.times, old.repeat_every, old.repeat_unit, old.repeat_from, old.ends_on, old.active))
  execute function private.care_plan_before_update();
create trigger care_plans_events after insert or update on public.care_plans
  for each row execute function private.care_plan_after_write();

-- Quien sale o pasa a solo lectura deja de ser responsable de lo pendiente.
create function private.release_assignments() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Si se está borrando la mascota, sus cuidados se van con ella.
  if not exists (select 1 from public.pets where id = old.pet_id) then return null; end if;
  if tg_op = 'DELETE' or new.role = 'viewer' then
    update public.care_plans set assigned_to = null
      where pet_id = old.pet_id and assigned_to = old.user_id;
    update public.care_events set assigned_to = null
      where pet_id = old.pet_id and assigned_to = old.user_id and status = 'pending';
  end if;
  return null;
end $$;

create trigger pet_members_release after update of role or delete on public.pet_members
  for each row execute function private.release_assignments();

-- Avisos ----------------------------------------------------------------------

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%' and char_length(endpoint) <= 2000),
  p256dh text not null,
  auth_key text not null,
  user_agent text,
  last_success_at timestamptz,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.reminder_deliveries (
  id uuid primary key default gen_random_uuid(),
  care_event_id uuid not null references public.care_events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  channel public.reminder_channel not null,
  scheduled_for timestamptz not null,
  sent_at timestamptz,
  status public.delivery_status not null default 'pending',
  error text,
  created_at timestamptz not null default now(),
  unique (care_event_id, user_id, channel, scheduled_for)
);

-- Gastos ----------------------------------------------------------------------

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets (id) on delete cascade,
  amount numeric(10, 2) not null check (amount > 0),
  currency text not null default 'PEN' check (currency ~ '^[A-Z]{3}$'),
  category public.expense_category not null,
  spent_on date not null,
  paid_by uuid references public.profiles (id) on delete set null,
  care_event_id uuid,
  note text check (char_length(note) <= 500),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (care_event_id, pet_id) references public.care_events (id, pet_id)
    on delete set null (care_event_id)
);
create index expenses_pet_idx on public.expenses (pet_id, spent_on desc);

create function private.check_payer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.paid_by is not null
     and (tg_op = 'INSERT' or new.paid_by is distinct from old.paid_by)
     and not exists (
       select 1 from public.pet_members where pet_id = new.pet_id and user_id = new.paid_by
     ) then
    raise exception 'payer_not_member' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger expenses_payer before insert or update of paid_by on public.expenses
  for each row execute function private.check_payer();
