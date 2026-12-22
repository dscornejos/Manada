-- Plantillas de cuidados por especie (parte 10). Son sugerencias editables.
-- Ninguna está revisada por un veterinario: la app lo muestra en cada plantilla de salud.
-- Se puede correr varias veces: si una plantilla ya existe, se actualiza su texto.

insert into public.care_templates
  (species, kind, title, repeat_every, repeat_unit, repeat_from, note, reviewed_by_vet, sort_order)
values
  -- Perros
  ('dog', 'vaccine', 'Vacuna antirrábica', 1, 'year', 'scheduled',
   'Pregunta a tu veterinario qué vacunas le tocan y cuándo.', false, 10),
  ('dog', 'vaccine', 'Vacuna múltiple', 1, 'year', 'scheduled',
   'Pregunta a tu veterinario si le corresponde y cada cuánto.', false, 11),
  ('dog', 'deworming', 'Desparasitación interna', 3, 'month', 'scheduled',
   'Pregunta a tu veterinario el producto y la dosis para su peso.', false, 20),
  ('dog', 'antiparasitic', 'Antipulgas y garrapatas', 1, 'month', 'scheduled',
   'Aplícalo en la fecha prevista, aunque no veas pulgas.', false, 30),
  ('dog', 'bath', 'Baño', 2, 'week', 'scheduled',
   'Ajusta la frecuencia según su pelaje y su piel.', false, 40),
  ('dog', 'grooming', 'Cepillado', 1, 'week', 'scheduled',
   'Ayuda a notar bultos, pulgas o heridas a tiempo.', false, 50),
  ('dog', 'grooming', 'Corte de uñas', 1, 'month', 'scheduled',
   'Revisa también las almohadillas y el pelo entre los dedos.', false, 51),
  ('dog', 'vet_visit', 'Control veterinario anual', 1, 'year', 'scheduled',
   'Un chequeo al año ayuda a detectar problemas a tiempo.', false, 60),

  -- Gatos
  ('cat', 'vaccine', 'Vacuna antirrábica', 1, 'year', 'scheduled',
   'Pregunta a tu veterinario qué vacunas le tocan y cuándo.', false, 10),
  ('cat', 'vaccine', 'Vacuna triple felina', 1, 'year', 'scheduled',
   'Pregunta a tu veterinario si le corresponde y cada cuánto.', false, 11),
  ('cat', 'deworming', 'Desparasitación interna', 3, 'month', 'scheduled',
   'Pregunta a tu veterinario el producto y la dosis para su peso.', false, 20),
  ('cat', 'antiparasitic', 'Antipulgas', 1, 'month', 'scheduled',
   'Aplícalo en la fecha prevista, aunque no veas pulgas.', false, 30),
  ('cat', 'grooming', 'Cepillado', 1, 'week', 'scheduled',
   'Ayuda a bajar los pelos que se traga al lamerse.', false, 50),
  ('cat', 'grooming', 'Corte de uñas', 2, 'week', 'scheduled',
   'Si no le gusta, pide ayuda o hazlo poco a poco.', false, 51),
  ('cat', 'other', 'Limpiar el arenero', 1, 'day', 'scheduled',
   'Retira lo sucio a diario y cambia la arena por completo cada semana.', false, 70),
  ('cat', 'vet_visit', 'Control veterinario anual', 1, 'year', 'scheduled',
   'Un chequeo al año ayuda a detectar problemas a tiempo.', false, 60),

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
