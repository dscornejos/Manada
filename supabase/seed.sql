-- Plantillas de cuidados por especie (parte 10). Son sugerencias editables.
-- Una IA las contrastó el 2026-12-22 con guías generales. Eso no es una revisión veterinaria:
-- reviewed_by_vet sigue en false y la app lo muestra. Fuentes:
--   Vacunas: WSAVA 2024, https://wsava.org/wp-content/uploads/2024/04/WSAVA-Vaccination-guidelines-2024.pdf
--   Rabia en el Perú: https://www.gob.pe/116482-vacunacion-contra-la-rabia-canina
--   Parásitos: https://capcvet.org/guidelines/general-guidelines y
--     https://www.troccap.com/canine-guidelines/general-considerations-canine/
--   Pulgas en gatos: https://vcahospitals.com/know-your-pet/pyrethrinpyrethroid-poisoning-in-cats
--   Controles: https://www.aaha.org/resources/preventive-healthcare-for-pets/
--   Aseo: https://www.aspca.org/news/home-pet-grooming-top-tips-and-recommendations
-- Se puede correr varias veces: si una plantilla ya existe, se actualiza su texto.

-- Nombres anteriores: proponían repetir cada año vacunas que no siempre tocan cada año.
delete from public.care_templates
where (species, title) in (('dog', 'Vacuna múltiple'), ('cat', 'Vacuna triple felina'));

insert into public.care_templates
  (species, kind, title, repeat_every, repeat_unit, repeat_from, note, reviewed_by_vet, sort_order)
values
  -- Perros. Lo diario va primero: es lo que hace que la familia vuelva cada día.
  ('dog', 'other', 'Paseo', 1, 'day', 'scheduled',
   'Al editarlo puedes poner una hora para cada paseo del día.', false, 1),
  ('dog', 'other', 'Comida y agua', 1, 'day', 'scheduled',
   'Así toda la familia sabe si ya comió. Al editarlo puedes poner una hora por comida.', false, 2),
  ('dog', 'vaccine', 'Vacuna antirrábica', 1, 'year', 'scheduled',
   'En el Perú es gratuita y obligatoria una vez al año, desde los 3 meses.', false, 10),
  ('dog', 'vaccine', 'Revisión de sus vacunas', 1, 'year', 'scheduled',
   'No todas tocan cada año: pregunta por la múltiple y la de leptospirosis. Los cachorros van más seguido.', false, 11),
  ('dog', 'deworming', 'Desparasitación interna', 3, 'month', 'scheduled',
   'Los cachorros, y a veces los adultos, van más seguido. Pregunta el producto y la dosis para su peso.', false, 20),
  ('dog', 'antiparasitic', 'Antipulgas y garrapatas', 1, 'month', 'scheduled',
   'Cada producto dura distinto: ajusta la fecha a lo que diga el tuyo.', false, 30),
  ('dog', 'bath', 'Baño', 1, 'month', 'scheduled',
   'Ajusta la frecuencia según su pelaje y su piel.', false, 40),
  ('dog', 'grooming', 'Cepillado', 1, 'week', 'scheduled',
   'Ayuda a notar bultos, pulgas o heridas a tiempo.', false, 50),
  ('dog', 'grooming', 'Corte de uñas', 1, 'month', 'scheduled',
   'Revisa también las almohadillas y el pelo entre los dedos.', false, 51),
  ('dog', 'vet_visit', 'Control veterinario anual', 1, 'year', 'scheduled',
   'Si ya es mayor, pregunta si le conviene cada 6 meses. Si está mal, no esperes a la fecha.', false, 60),

  -- Gatos
  ('cat', 'vaccine', 'Vacuna antirrábica', 1, 'year', 'scheduled',
   'Pregunta a tu veterinario desde qué edad y cada cuánto le toca.', false, 10),
  ('cat', 'vaccine', 'Revisión de sus vacunas', 1, 'year', 'scheduled',
   'No todas tocan cada año: pregunta por la triple felina y la de leucemia. Los gatitos van más seguido.', false, 11),
  ('cat', 'deworming', 'Desparasitación interna', 3, 'month', 'scheduled',
   'Los gatitos van más seguido. Pregunta el producto y la dosis para su peso.', false, 20),
  ('cat', 'antiparasitic', 'Antipulgas', 1, 'month', 'scheduled',
   'Usa solo productos para gatos: algunos de perro pueden ser mortales para ellos.', false, 30),
  ('cat', 'grooming', 'Cepillado', 1, 'week', 'scheduled',
   'Ayuda a bajar los pelos que se traga al lamerse.', false, 50),
  ('cat', 'grooming', 'Corte de uñas', 2, 'week', 'scheduled',
   'Si no le gusta, pide ayuda o hazlo poco a poco.', false, 51),
  ('cat', 'other', 'Limpiar el arenero', 1, 'day', 'scheduled',
   'Retira lo sucio a diario y cambia la arena por completo cada semana.', false, 70),
  ('cat', 'vet_visit', 'Control veterinario anual', 1, 'year', 'scheduled',
   'Si ya es mayor, pregunta si le conviene cada 6 meses. Si está mal, no esperes a la fecha.', false, 60),

  -- Otras mascotas (conejos, aves, roedores y similares)
  ('other', 'vet_visit', 'Control con veterinario de exóticos', 1, 'year', 'scheduled',
   'Busca un veterinario que atienda a su especie.', false, 60),
  ('other', 'other', 'Revisar comida y agua', 1, 'day', 'scheduled',
   'Cambia el agua fresca y revisa que la comida esté limpia.', false, 70),
  ('other', 'other', 'Limpiar la jaula o el hábitat', 1, 'week', 'scheduled',
   'Cambia el sustrato y lava los bebederos y comederos.', false, 71)
on conflict (species, title) do update set
  kind = excluded.kind,
  repeat_every = excluded.repeat_every,
  repeat_unit = excluded.repeat_unit,
  repeat_from = excluded.repeat_from,
  note = excluded.note,
  reviewed_by_vet = excluded.reviewed_by_vet,
  sort_order = excluded.sort_order;
