-- Ficha de emergencia: a quién llamar. Las alergias siguen en health_records.
-- Usa los permisos de pets: la ven todos los miembros y solo un dueño la cambia.
-- No sale en el carné público (ver private.pet_card).
alter table public.pets
  add column vet_name text check (char_length(vet_name) <= 80),
  add column vet_phone text check (vet_phone ~ '^\+?[0-9 ()-]{6,25}$'),
  add column clinic_name text check (char_length(clinic_name) <= 80),
  add column clinic_phone text check (clinic_phone ~ '^\+?[0-9 ()-]{6,25}$'),
  add column clinic_address text check (char_length(clinic_address) <= 200);

grant update (vet_name, vet_phone, clinic_name, clinic_phone, clinic_address)
  on public.pets to authenticated;
