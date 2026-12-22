-- La base acepta solo lo que la app ya valida: también se puede escribir en ella sin pasar por la app.

-- Una foto o un adjunto es siempre <pet_id>/<uuid>.<ext>, sin subcarpetas ni rutas relativas.
alter table public.pets
  drop constraint pets_photo_in_own_folder,
  add constraint pets_photo_in_own_folder
    check (photo_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$')),
  add constraint pets_birth_date_range check (birth_date between '1900-01-01' and '2100-12-31');
alter table public.health_records
  drop constraint health_attachment_in_pet_folder,
  add constraint health_attachment_in_pet_folder
    check (attachment_path ~ ('^' || pet_id::text || '/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$')),
  add constraint health_records_date_range check (occurred_on between '1900-01-01' and '2100-12-31');

-- Fechas razonables: una como 'infinity' rompe las pantallas de toda la familia
-- y alarga la tarea nocturna.
alter table public.weights
  add constraint weights_date_range check (weighed_on between '1900-01-01' and '2100-12-31');
alter table public.expenses
  add constraint expenses_date_range check (spent_on between '2000-01-01' and '2100-12-31');
alter table public.care_plans
  add constraint care_plans_date_range check (
    starts_on between '2000-01-01' and '2100-12-31'
    and (ends_on is null or ends_on between '2000-01-01' and '2100-12-31')),
  add constraint care_plans_no_nulls check (
    array_position(times, null) is null and array_position(remind_days_before, null) is null);

-- Un dispositivo pertenece a la última persona que activó los avisos en él.
-- Cada persona conserva sus 20 más recientes: el envío llama a todos.
create or replace function public.register_push_subscription(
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
  delete from public.push_subscriptions where id in (
    select id from public.push_subscriptions where user_id = auth.uid()
    order by (endpoint = p_endpoint) desc, created_at desc, id offset 20
  );
end $$;
