-- Carné de vacunas para compartir: quien tiene el enlace lo ve sin cuenta.
-- Una fila es un enlace activo. Desactivarlo la borra: ese enlace no vuelve a servir nunca.
-- El código se guarda legible para que la familia pueda mostrar el QR cuando lo necesite.
create table public.pet_cards (
  pet_id uuid primary key references public.pets (id) on delete cascade,
  token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

-- Todos en la familia lo muestran; solo un dueño lo activa (create_pet_card) o lo desactiva.
revoke all on public.pet_cards from anon, authenticated;
grant all on public.pet_cards to service_role;
grant select, delete on public.pet_cards to authenticated;
alter table public.pet_cards enable row level security;
create policy pet_cards_select on public.pet_cards for select to authenticated
  using (pet_id in (select private.my_pets('{owner,caregiver,viewer}')));
create policy pet_cards_delete on public.pet_cards for delete to authenticated
  using (pet_id in (select private.my_pets('{owner}')));

-- Todo lo que sale en el carné, y nada más. No agregues notas, adjuntos, gastos ni personas:
-- esto lo lee cualquiera que tenga el enlace. La ruta de la foto incluye el id de la mascota;
-- por sí solo no da acceso a nada.
create function private.pet_card(p_pet_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', p.name,
    'species', p.species,
    'breed', p.breed,
    'sex', p.sex,
    'birth_date', p.birth_date,
    'birth_date_approximate', p.birth_date_approximate,
    'collar_color', p.collar_color,
    'photo_path', p.photo_path,
    'vaccines', coalesce((
      select jsonb_agg(jsonb_build_object('title', v.title, 'date', v.occurred_on)
                       order by v.occurred_on desc nulls last, v.title)
      from (select distinct title, occurred_on from public.health_records
            where pet_id = p.id and kind = 'vaccine'
            order by occurred_on desc nulls last, title limit 100) v), '[]'),
    -- De cada desparasitación, el último día en que se marcó como hecha.
    'dewormings', coalesce((
      select jsonb_agg(jsonb_build_object('title', d.title, 'kind', d.kind, 'date', d.last)
                       order by d.last desc, d.title)
      from (select c.title, c.kind, max((e.done_at at time zone 'America/Lima')::date) as last
            from public.care_events e join public.care_plans c on c.id = e.plan_id
            where c.pet_id = p.id and c.kind in ('deworming', 'antiparasitic') and e.status = 'done'
            group by c.title, c.kind order by last desc, c.title limit 30) d), '[]'),
    -- La próxima fecha de cada plan. Un atraso deja de contar si después ya se hizo u omitió.
    'upcoming', coalesce((
      select jsonb_agg(jsonb_build_object('title', n.title, 'kind', n.kind, 'date', n.next)
                       order by n.next, n.title)
      from (select c.title, c.kind, min(e.due_on) as next
            from public.care_events e join public.care_plans c on c.id = e.plan_id
            where c.pet_id = p.id and c.kind in ('vaccine', 'deworming', 'antiparasitic')
              and c.active and e.status = 'pending'
              and (e.due_on >= (now() at time zone 'America/Lima')::date
                   or not exists (select 1 from public.care_events h where h.plan_id = c.id
                                  and h.status <> 'pending' and h.due_on > e.due_on))
            group by c.id order by next, c.title limit 30) n), '[]')
  )
  from public.pets p where p.id = p_pet_id
$$;

-- Activa el enlace. Si ya había uno, devuelve el mismo: así no se cae el QR que otra persona mostró.
create function public.create_pet_card(p_pet_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare card_token text;
begin
  if not exists (select 1 from private.my_pets('{owner}') mine where mine = p_pet_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  insert into public.pet_cards (pet_id) values (p_pet_id) on conflict (pet_id) do nothing;
  select token into card_token from public.pet_cards where pet_id = p_pet_id;
  return card_token;
end $$;

-- Lo que verá quien abra el enlace, para que la familia lo revise antes de activarlo.
create function public.preview_pet_card(p_pet_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.pet_card(p_pet_id)
  where p_pet_id in (select private.my_pets('{owner,caregiver,viewer}'))
$$;

-- Null: el enlace no existe, se desactivó o la mascota está en el archivo.
create function public.read_pet_card(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.pet_card(c.pet_id)
  from public.pet_cards c join public.pets p on p.id = c.pet_id
  where c.token = p_token and p.archived_at is null
$$;

revoke execute on function private.pet_card(uuid) from public, anon, authenticated;
revoke execute on function public.create_pet_card(uuid), public.preview_pet_card(uuid),
  public.read_pet_card(text) from public, anon, authenticated;
grant execute on function public.create_pet_card(uuid), public.preview_pet_card(uuid),
  public.read_pet_card(text) to authenticated;
grant execute on function public.read_pet_card(text) to anon;
