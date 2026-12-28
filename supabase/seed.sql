-- Plantillas de cuidados por especie (parte 10). Son sugerencias editables.
-- Una IA las contrastó el 2026-12-28 con guías veterinarias. Eso no es una revisión veterinaria:
-- reviewed_by_vet sigue en false y la app lo muestra. Fuentes:
--   Vacunas: WSAVA 2024, https://wsava.org/wp-content/uploads/2024/05/2024-Guidelines-for-the-Vaccination-of-Dogs-and-Cats.pdf y
--     guía COLAVAC-Perú 2018, https://pdfs.semanticscholar.org/54df/962ad7f080bcbce162aeeb13736c48ab605d.pdf
--   Rabia en el Perú: https://www.gob.pe/116482-vacunacion-contra-la-rabia-canina
--   Parásitos: https://capcvet.org/guidelines/general-guidelines (sin control mensual, 4 veces al año),
--     https://www.troccap.com/canine-guidelines/general-considerations-canine/ (trópicos: cada mes) y
--     https://www.esccap.org/uploads/docs/ag51r456_0778_ESCCAP_GL1__English_2026_v23.pdf (según riesgo)
--   Por eso se propone cada 3 meses y la nota dice cuándo preguntar por cada mes.
--   Lo que dura un producto se cuenta desde que se aplica: esas plantillas usan 'completed'.
--   Pulgas en gatos: https://vcahospitals.com/know-your-pet/pyrethrinpyrethroid-poisoning-in-cats y
--     https://www.pdsa.org.uk/pet-help-and-advice/pet-health-hub/conditions/permethrin-toxicity-in-cats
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
   'En el Perú es obligatoria una vez al año, desde los 3 meses. En las campañas del Minsa es gratis.', false, 10),
  ('dog', 'vaccine', 'Revisión de sus vacunas', 1, 'year', 'scheduled',
   'De adulto, la múltiple suele ir cada 3 años y la de leptospirosis, cada año. De cachorro van cada 2 a 4 semanas hasta las 16 semanas o más, con un refuerzo hacia los 6 meses. Pregunta cuál le toca.', false, 11),
  ('dog', 'deworming', 'Desparasitación interna', 3, 'month', 'completed',
   'Los cachorros van más seguido. Pregunta si le conviene cada mes, sobre todo si vive en una zona cálida o come carne o vísceras crudas. Pregunta también el producto y la dosis para su peso.', false, 20),
  ('dog', 'antiparasitic', 'Antipulgas y garrapatas', 1, 'month', 'completed',
   'Protégelo todo el año. Cada producto dura distinto: ajusta la fecha a lo que diga el tuyo. Si vive con un gato, evita los que tienen permetrina.', false, 30),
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
   'En el Perú se recomienda una vez al año, desde las 16 semanas. Confírmalo con tu veterinario.', false, 10),
  ('cat', 'vaccine', 'Revisión de sus vacunas', 1, 'year', 'scheduled',
   'De adulto, la triple felina suele ir cada 3 años, o más seguido si tiene más riesgo. De gatito va cada 2 a 4 semanas hasta las 16 semanas o más, con un refuerzo hacia los 6 meses. Si sale a la calle, pregunta por la de leucemia.', false, 11),
  ('cat', 'deworming', 'Desparasitación interna', 3, 'month', 'completed',
   'Los gatitos van más seguido. Si sale a la calle o vive con muchos gatos, pregunta si le conviene cada mes. Pregunta también el producto y la dosis para su peso.', false, 20),
  ('cat', 'antiparasitic', 'Antipulgas', 1, 'month', 'completed',
   'Usa solo productos para gatos: algunos de perro pueden ser mortales para ellos. Protégelo todo el año y ajusta la fecha a lo que dure el tuyo.', false, 30),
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
