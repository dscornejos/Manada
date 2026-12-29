-- Bitácora de síntomas: qué le pasó a la mascota, cuándo y, si hay, una foto.
create type public.symptom_kind as enum
  ('vomit', 'diarrhea', 'no_appetite', 'low_energy', 'itching', 'cough', 'limp', 'other');

create table public.symptoms (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets (id) on delete cascade,
  kind public.symptom_kind not null,
  -- Solo para 'other': los demás ya dicen qué pasó.
  title text check (char_length(btrim(title)) between 1 and 80),
  occurred_on date not null check (occurred_on between '1900-01-01' and '2100-12-31'),
  occurred_at time,
  note text check (char_length(note) <= 1000),
  photo_path text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint symptoms_title_only_other check ((kind = 'other') = (title is not null)),
  constraint symptoms_photo_in_pet_folder
    check (photo_path ~ ('^' || pet_id::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$'))
);
create index symptoms_pet_idx on public.symptoms (pet_id, occurred_on desc);

-- Mismos permisos que los demás registros: el dueño corrige todos; el cuidador, los propios.
revoke all on public.symptoms from anon, authenticated;
grant all on public.symptoms to service_role;
grant select, delete,
  insert (id, pet_id, kind, title, occurred_on, occurred_at, note, photo_path),
  update (kind, title, occurred_on, occurred_at, note, photo_path)
  on public.symptoms to authenticated;
alter table public.symptoms enable row level security;

create policy symptoms_select on public.symptoms for select to authenticated
  using (pet_id in (select private.my_pets('{owner,caregiver,viewer}')));
create policy symptoms_insert on public.symptoms for insert to authenticated
  with check (created_by = (select auth.uid())
              and pet_id in (select private.my_pets('{owner,caregiver}')));
create policy symptoms_update on public.symptoms for update to authenticated
  using (pet_id in (select private.my_pets('{owner}'))
         or (created_by = (select auth.uid())
             and pet_id in (select private.my_pets('{caregiver}'))));
create policy symptoms_delete on public.symptoms for delete to authenticated
  using (pet_id in (select private.my_pets('{owner}'))
         or (created_by = (select auth.uid())
             and pet_id in (select private.my_pets('{caregiver}'))));
