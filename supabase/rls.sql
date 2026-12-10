-- ============================================================
--  FitReto · Políticas de seguridad (Row Level Security)
--  Ejecútalo DESPUÉS de schema.sql
-- ============================================================
--
--  Regla general:
--    · Un usuario ve/edita solo sus datos y los de los grupos
--      a los que pertenece.
--    · El catálogo de actividades es público para lectura.
-- ============================================================

alter table usuarios         enable row level security;
alter table actividades      enable row level security;
alter table grupos           enable row level security;
alter table participaciones  enable row level security;
alter table retos_diarios    enable row level security;
alter table realiza_reto     enable row level security;

-- ------------------------------------------------------------
-- USUARIOS
-- ------------------------------------------------------------
drop policy if exists usuarios_select_propio on usuarios;
create policy usuarios_select_propio on usuarios
  for select using (
    -- puedo ver mi perfil…
    auth.uid() = id_usuario
    -- …y el de los compañeros de grupo
    or exists (
      select 1
      from participaciones p1
      join participaciones p2 on p2.id_grupo = p1.id_grupo
      where p1.id_usuario = auth.uid()
        and p2.id_usuario = usuarios.id_usuario
    )
  );

drop policy if exists usuarios_update_propio on usuarios;
create policy usuarios_update_propio on usuarios
  for update using (auth.uid() = id_usuario)
             with check (auth.uid() = id_usuario);

-- ------------------------------------------------------------
-- ACTIVIDADES  (catálogo público)
-- ------------------------------------------------------------
drop policy if exists actividades_select_todos on actividades;
create policy actividades_select_todos on actividades
  for select using (true);

-- ------------------------------------------------------------
-- GRUPOS
-- ------------------------------------------------------------
-- Un usuario ve un grupo si pertenece a él o si va a unirse (lectura por código)
drop policy if exists grupos_select_mios on grupos;
create policy grupos_select_mios on grupos
  for select using (
    exists (
      select 1 from participaciones
      where participaciones.id_grupo = grupos.id_grupo
        and participaciones.id_usuario = auth.uid()
    )
  );

drop policy if exists grupos_insert_logueado on grupos;
create policy grupos_insert_logueado on grupos
  for insert with check (auth.uid() = creado_por);

drop policy if exists grupos_update_creador on grupos;
create policy grupos_update_creador on grupos
  for update using (auth.uid() = creado_por)
             with check (auth.uid() = creado_por);

-- ------------------------------------------------------------
-- PARTICIPACIONES
-- ------------------------------------------------------------
drop policy if exists part_select_mi_grupo on participaciones;
create policy part_select_mi_grupo on participaciones
  for select using (
    id_usuario = auth.uid()
    or exists (
      select 1 from participaciones p
      where p.id_grupo = participaciones.id_grupo
        and p.id_usuario = auth.uid()
    )
  );

-- El usuario solo puede insertar SU propia fila
drop policy if exists part_insert_mio on participaciones;
create policy part_insert_mio on participaciones
  for insert with check (id_usuario = auth.uid());

drop policy if exists part_update_mio on participaciones;
create policy part_update_mio on participaciones
  for update using (id_usuario = auth.uid())
             with check (id_usuario = auth.uid());

drop policy if exists part_delete_mio on participaciones;
create policy part_delete_mio on participaciones
  for delete using (id_usuario = auth.uid());

-- ------------------------------------------------------------
-- RETOS DIARIOS
-- ------------------------------------------------------------
drop policy if exists retos_select_mi_grupo on retos_diarios;
create policy retos_select_mi_grupo on retos_diarios
  for select using (
    exists (
      select 1 from participaciones p
      where p.id_grupo = retos_diarios.id_grupo
        and p.id_usuario = auth.uid()
    )
  );

-- Cualquier miembro puede crear retos para su grupo
drop policy if exists retos_insert_miembro on retos_diarios;
create policy retos_insert_miembro on retos_diarios
  for insert with check (
    exists (
      select 1 from participaciones p
      where p.id_grupo = retos_diarios.id_grupo
        and p.id_usuario = auth.uid()
    )
  );

-- ------------------------------------------------------------
-- REALIZA RETO
-- ------------------------------------------------------------
drop policy if exists rr_select_mi_grupo on realiza_reto;
create policy rr_select_mi_grupo on realiza_reto
  for select using (
    exists (
      select 1
      from retos_diarios r
      join participaciones p on p.id_grupo = r.id_grupo
      where r.id_reto = realiza_reto.id_reto
        and p.id_usuario = auth.uid()
    )
  );

drop policy if exists rr_insert_mio on realiza_reto;
create policy rr_insert_mio on realiza_reto
  for insert with check (
    id_usuario = auth.uid()
    and exists (
      select 1
      from retos_diarios r
      join participaciones p on p.id_grupo = r.id_grupo
      where r.id_reto = realiza_reto.id_reto
        and p.id_usuario = auth.uid()
    )
  );

drop policy if exists rr_update_mio on realiza_reto;
create policy rr_update_mio on realiza_reto
  for update using (id_usuario = auth.uid())
             with check (id_usuario = auth.uid());

-- ------------------------------------------------------------
-- RANKING (la vista hereda de las tablas de abajo, pero exponemos select)
-- ------------------------------------------------------------
grant select on ranking_grupo to authenticated;
