-- ============================================================
--  FitReto · Datos iniciales (catálogo de actividades)
--  Ejecútalo DESPUÉS de schema.sql y rls.sql
-- ============================================================

insert into actividades (nombre, descripcion) values
  ('Flexiones',          'Series de flexiones con la espalda recta.'),
  ('Sentadillas',        'Sentadillas con el peso del cuerpo.'),
  ('Plancha abdominal',  'Mantener la plancha isométrica con el cuerpo alineado.'),
  ('Saltar a la comba',  'Saltos continuos con comba a ritmo constante.'),
  ('Zancadas',           'Zancadas alternando pierna derecha e izquierda.'),
  ('Burpees',            'Flexión + salto vertical combinados.'),
  ('Mountain climbers',  'Escaladores en posición de plancha.'),
  ('Abdominales',        'Abdominales clásicos tumbados.'),
  ('Elevaciones de talón', 'Elevaciones de gemelos de pie.'),
  ('Trotar suave',       'Carrera continua a ritmo cómodo.'),
  ('Estiramientos',      'Rutina de estiramientos de movilidad general.'),
  ('Dominadas',          'Dominadas en barra fija.'),
  ('Fondos en banco',    'Fondos de tríceps apoyando las manos en un banco.'),
  ('Puente de glúteo',   'Elevaciones de cadera tumbada boca arriba.'),
  ('Patada de rana',     'Saltos de rana con impulso de piernas.'),
  ('V-ups',              'Abdominales en forma de V.'),
  ('Superman',           'Extensiones lumbares boca abajo.'),
  ('Wall sit',           'Sentadilla isométrica contra la pared.'),
  ('Jumping jacks',      'Saltos abriendo brazos y piernas.'),
  ('Side plank',         'Plancha lateral manteniendo la cadera elevada.')
on conflict do nothing;
