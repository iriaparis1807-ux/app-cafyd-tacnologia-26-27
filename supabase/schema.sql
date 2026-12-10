-- ============================================================
--  FitReto · Esquema de base de datos (Supabase / PostgreSQL)
--  Basado en el modelo entidad-relación de la asignatura
--  "Metodología científica y tecnología" (CAFYD - UDC)
-- ============================================================
--
--  Entidades del modelo:
--    · Usuario
--    · Grupo
--    · Actividad
--    · Reto diario
--
--  Relaciones:
--    · Participación  (Usuario N:M Grupo)      → tabla participaciones
--    · Realiza reto   (Usuario N:M Reto)       → tabla realiza_reto
--    · Es propuesta   (Actividad 1:N Reto)     → FK id_actividad en retos_diarios
--    · Propone        (Grupo 1:N Reto)         → FK id_grupo     en retos_diarios
--
--  NOTAS DE DISEÑO (lo que he añadido al modelo mínimo y por qué):
--    · usuarios.id_usuario es UUID y se enlaza a auth.users de Supabase
--      para que el login/registro de la app funcione.
--    · grupos.nombre y grupos.codigo_invitacion son necesarios para la UI
--      (verlo en el ranking, que los amigos se unan con un código).
--    · realiza_reto.puntos es un entero calculado a partir de la valoración.
--    · Se usa SERIAL / BIGSERIAL para los IDs numéricos.
-- ============================================================

-- Limpieza previa (ejecutar solo si quieres empezar de cero)
drop table if exists realiza_reto    cascade;
drop table if exists retos_diarios   cascade;
drop table if exists participaciones cascade;
drop table if exists grupos          cascade;
drop table if exists actividades     cascade;
drop table if exists usuarios        cascade;

-- ------------------------------------------------------------
-- 1) USUARIO
-- ------------------------------------------------------------
create table usuarios (
  id_usuario       uuid primary key references auth.users(id) on delete cascade,
  nombre_usuario   text not null,
  correo           text not null unique,
  numero_telefono  text,
  creado_en        timestamptz not null default now()
);

comment on table usuarios is
  'Entidad Usuario del modelo E-R. id_usuario = id de auth.users.';

-- ------------------------------------------------------------
-- 2) ACTIVIDAD
-- ------------------------------------------------------------
create table actividades (
  id_actividad   bigserial primary key,
  nombre         text not null,
  descripcion    text
);

comment on table actividades is
  'Catálogo de actividades físicas disponibles para plantear retos.';

-- ------------------------------------------------------------
-- 3) GRUPO
-- ------------------------------------------------------------
create table grupos (
  id_grupo            bigserial primary key,
  nombre              text not null,
  codigo_invitacion   text not null unique,
  fecha_creacion      timestamptz not null default now(),
  creado_por          uuid references usuarios(id_usuario) on delete set null
);

comment on table grupos is
  'Entidad Grupo del modelo E-R.';

-- ------------------------------------------------------------
-- 4) PARTICIPACIÓN  (relación N:M Usuario-Grupo)
-- ------------------------------------------------------------
create table participaciones (
  id_grupo     bigint not null references grupos(id_grupo)      on delete cascade,
  id_usuario   uuid   not null references usuarios(id_usuario)  on delete cascade,
  apodo        text,
  fecha_union  timestamptz not null default now(),
  primary key (id_grupo, id_usuario)
);

comment on table participaciones is
  'Relación Participación: qué usuarios pertenecen a qué grupos, con su apodo.';

-- ------------------------------------------------------------
-- 5) RETO DIARIO
-- ------------------------------------------------------------
create table retos_diarios (
  id_reto         bigserial primary key,
  id_actividad    bigint not null references actividades(id_actividad),
  id_grupo        bigint not null references grupos(id_grupo) on delete cascade,
  fecha_creacion  date   not null default current_date,
  cantidad        integer,            -- ej: 30 (flexiones)
  unique (id_grupo, fecha_creacion)   -- un reto por grupo por día
);

comment on table retos_diarios is
  'Entidad Reto diario. Relaciones Es propuesta (id_actividad) y Propone (id_grupo).';

-- ------------------------------------------------------------
-- 6) REALIZA RETO  (relación N:M Usuario-Reto)
-- ------------------------------------------------------------
create table realiza_reto (
  id_usuario      uuid   not null references usuarios(id_usuario) on delete cascade,
  id_reto         bigint not null references retos_diarios(id_reto) on delete cascade,
  fecha_creacion  timestamptz not null default now(),
  valoracion      text check (valoracion in ('bien', 'regular', 'mal')),
  puntos          integer not null default 0,
  videos          text[],             -- array de URLs
  primary key (id_usuario, id_reto)
);

comment on table realiza_reto is
  'Relación Realiza reto: cada usuario realiza un reto, con valoración y vídeos.';

-- ------------------------------------------------------------
-- Función auxiliar: puntos a partir de la valoración
-- ------------------------------------------------------------
create or replace function puntos_por_valoracion(v text)
returns integer language sql immutable as $$
  select case v
    when 'bien'    then 10
    when 'regular' then 6
    when 'mal'     then 2
    else 0
  end
$$;

-- Trigger: cuando se inserta/actualiza realiza_reto, recalcula puntos
create or replace function set_puntos_realiza_reto()
returns trigger language plpgsql as $$
begin
  new.puntos := puntos_por_valoracion(new.valoracion);
  return new;
end $$;

drop trigger if exists trg_puntos_realiza_reto on realiza_reto;
create trigger trg_puntos_realiza_reto
  before insert or update of valoracion on realiza_reto
  for each row execute function set_puntos_realiza_reto();

-- ------------------------------------------------------------
-- Vista: ranking por grupo (suma de puntos de cada miembro)
-- ------------------------------------------------------------
create or replace view ranking_grupo as
select
  p.id_grupo,
  p.id_usuario,
  coalesce(p.apodo, u.nombre_usuario)              as nombre_mostrar,
  u.nombre_usuario,
  count(rr.id_reto) filter (where rr.id_reto is not null) as retos_completados,
  coalesce(sum(rr.puntos), 0)                       as puntos_totales
from participaciones p
join usuarios u              on u.id_usuario = p.id_usuario
left join retos_diarios r    on r.id_grupo   = p.id_grupo
left join realiza_reto rr    on rr.id_reto   = r.id_reto
                             and rr.id_usuario = p.id_usuario
group by p.id_grupo, p.id_usuario, p.apodo, u.nombre_usuario;

comment on view ranking_grupo is
  'Clasificación agregada: por cada (grupo, usuario) devuelve puntos y retos completados.';

-- ------------------------------------------------------------
-- Trigger: cuando alguien se registra, crear fila en usuarios
-- ------------------------------------------------------------
create or replace function sync_usuario_desde_auth()
returns trigger language plpgsql security definer as $$
begin
  insert into usuarios (id_usuario, nombre_usuario, correo, numero_telefono)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nombre_usuario', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data->>'numero_telefono'
  )
  on conflict (id_usuario) do nothing;
  return new;
end $$;

drop trigger if exists trg_sync_usuario on auth.users;
create trigger trg_sync_usuario
  after insert on auth.users
  for each row execute function sync_usuario_desde_auth();
