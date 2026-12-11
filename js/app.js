/* ============================================================
   FitReto · App principal (vanilla JS + Supabase JS v2)
   ============================================================ */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/* ---------- Supabase client ---------- */
const CFG = window.FITRETO_CONFIG || {};
if (!CFG.SUPABASE_URL || !CFG.SUPABASE_ANON_KEY || CFG.SUPABASE_ANON_KEY.startsWith("PON_AQUI")) {
  alert("Falta configurar js/config.js con la URL y la anon key de Supabase.");
}
const supabase = createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);

/* ---------- Estado global sencillo ---------- */
const STATE = {
  user: null,          // objeto de auth.users
  usuario: null,       // fila de usuarios (perfil)
  grupoActual: null,   // {id_grupo, nombre, ...}
};

const LS_GRUPO = "fitreto:grupoActual";

/* ============================================================
   Utilidades
   ============================================================ */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function iniciales(nombre) {
  if (!nombre) return "?";
  const parts = nombre.trim().split(/\s+/);
  return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
}

function toast(msg, tipo = "ok") {
  const t = $("#toast");
  $("#toastText").textContent = msg;
  t.classList.toggle("error", tipo === "error");
  t.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.remove("show"), 2800);
}

function formatFecha(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
  } catch { return iso; }
}

function formatFechaCorta(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}

function generarCodigo() {
  // 6 caracteres mayúsculos + dígitos
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function hoyISO() {
  // YYYY-MM-DD en hora local
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/* ============================================================
   Router muy simple basado en el hash
   ============================================================ */
const ROUTES = [
  { re: /^#?\/?$/,                           handler: rutaRaiz },
  { re: /^#\/auth$/,                         handler: rutaAuth },
  { re: /^#\/grupos$/,                       handler: rutaGrupos },
  { re: /^#\/grupos\/nuevo$/,                handler: rutaGrupoNuevo },
  { re: /^#\/grupos\/unirse$/,               handler: rutaGrupoUnirse },
  { re: /^#\/grupo\/(\d+)$/,                 handler: rutaHomeGrupo },
  { re: /^#\/grupo\/(\d+)\/reto$/,           handler: rutaReto },
  { re: /^#\/grupo\/(\d+)\/ranking$/,        handler: rutaRanking },
  { re: /^#\/grupo\/(\d+)\/historial$/,      handler: rutaHistorialCompleto },
  { re: /^#\/retos$/,                        handler: rutaRetosPendientes },
  { re: /^#\/ranking-grupos$/,               handler: rutaRankingGrupos },
  { re: /^#\/perfil$/,                       handler: rutaPerfil },
];

function mostrarPantalla(id) {
  $$(".screen").forEach(s => s.classList.remove("active"));
  const el = $(`#${id}`);
  if (el) el.classList.add("active");
}

function mostrarNav(visible, rutaActiva) {
  const nav = $("#bottom-nav");
  nav.style.display = visible ? "flex" : "none";
  $$(".nav-item", nav).forEach(n => {
    const r = n.dataset.route;
    const activa = rutaActiva && r && rutaActiva.startsWith(r);
    n.classList.toggle("active", !!activa);
  });
}

async function router() {
  const hash = location.hash || "#/";

  // El splash solo se ve de arranque; si hay usuario, saltamos a grupos
  for (const r of ROUTES) {
    const m = hash.match(r.re);
    if (m) {
      try {
        await r.handler(m);
      } catch (e) {
        console.error(e);
        toast(e?.message || "Error inesperado", "error");
      }
      return;
    }
  }
  // Ruta desconocida
  location.hash = STATE.user ? "#/grupos" : "#/auth";
}

function ir(ruta) { location.hash = ruta; }

/* ============================================================
   Arranque: ¿hay sesión?
   ============================================================ */
async function arrancar() {
  // Delegar clics en elementos con data-route
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-route]");
    if (!el) return;
    const route = el.dataset.route;
    if (!route) return;
    e.preventDefault();
    // El "Ver completa" del home de un grupo manda a "#/ranking".
    // Lo reescribimos al ranking del grupo actualmente abierto.
    if (route === "#/ranking") {
      const g = STATE.grupoActual;
      if (g) { ir(`#/grupo/${g.id_grupo}/ranking`); return; }
    }
    ir(route);
  });

  // Auth change
  supabase.auth.onAuthStateChange((_event, session) => {
    STATE.user = session?.user || null;
    if (STATE.user) cargarUsuario();
  });

  const { data } = await supabase.auth.getSession();
  STATE.user = data?.session?.user || null;
  if (STATE.user) await cargarUsuario();

  // Grupo guardado en localStorage
  const g = localStorage.getItem(LS_GRUPO);
  if (g) STATE.grupoActual = JSON.parse(g);

  // Primera ruta
  window.addEventListener("hashchange", router);
  if (!location.hash || location.hash === "#/") {
    location.hash = STATE.user ? "#/grupos" : "#/auth";
  } else {
    router();
  }
}

async function cargarUsuario() {
  const { data, error } = await supabase
    .from("usuarios")
    .select("*")
    .eq("id_usuario", STATE.user.id)
    .maybeSingle();
  if (!error && data) STATE.usuario = data;
}

/* ============================================================
   RUTAS
   ============================================================ */

/* ---------- Raíz ---------- */
async function rutaRaiz() {
  if (STATE.user) ir("#/grupos");
  else ir("#/auth");
}

/* ---------- Auth ---------- */
async function rutaAuth() {
  if (STATE.user) { ir("#/grupos"); return; }
  mostrarPantalla("screen-auth");
  mostrarNav(false);
  initAuthUI();
}

let authUIInit = false;
function initAuthUI() {
  if (authUIInit) return;
  authUIInit = true;

  $$(".tab").forEach(tab => tab.addEventListener("click", () => {
    const which = tab.dataset.tab;
    $$(".tab").forEach(t => t.classList.toggle("active", t === tab));
    $("#form-login").classList.toggle("hidden", which !== "login");
    $("#form-register").classList.toggle("hidden", which !== "register");
  }));

  $("#form-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("#err-login").textContent = "";
    const fd = new FormData(e.target);
    const { error } = await supabase.auth.signInWithPassword({
      email: fd.get("correo"),
      password: fd.get("password"),
    });
    if (error) { $("#err-login").textContent = traducirError(error.message); return; }
    await cargarUsuario();
    ir("#/grupos");
  });

  $("#form-register").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("#err-register").textContent = "";
    const fd = new FormData(e.target);
    const { error } = await supabase.auth.signUp({
      email: fd.get("correo"),
      password: fd.get("password"),
      options: {
        data: {
          nombre_usuario: fd.get("nombre_usuario"),
          numero_telefono: fd.get("numero_telefono") || null,
        }
      }
    });
    if (error) { $("#err-register").textContent = traducirError(error.message); return; }
    toast("Cuenta creada. Revisa tu correo si pide confirmación.");
    await cargarUsuario();
    ir("#/grupos");
  });
}

function traducirError(msg) {
  const m = (msg || "").toLowerCase();
  if (m.includes("invalid login"))   return "Correo o contraseña incorrectos.";
  if (m.includes("already registered")) return "Ese correo ya está registrado.";
  if (m.includes("rate limit"))      return "Demasiados intentos. Espera un momento.";
  return msg;
}

/* ---------- Mis grupos ---------- */
async function rutaGrupos() {
  if (!STATE.user) { ir("#/auth"); return; }
  mostrarPantalla("screen-grupos");
  mostrarNav(true, "#/grupos");

  $("#grupos-user-name").textContent = STATE.usuario?.nombre_usuario || "—";
  $("#grupos-avatar").textContent    = iniciales(STATE.usuario?.nombre_usuario);

  const cont = $("#grupos-list");
  cont.innerHTML = `<div class="empty-state">Cargando…</div>`;

  const { data, error } = await supabase
    .from("participaciones")
    .select("apodo, grupos(id_grupo, nombre, fecha_creacion, codigo_invitacion)")
    .eq("id_usuario", STATE.user.id);

  if (error) { cont.innerHTML = `<div class="empty-state">${error.message}</div>`; return; }

  if (!data?.length) {
    cont.innerHTML = `<div class="empty-state">Aún no estás en ningún grupo.<br/>Crea uno o únete con un código.</div>`;
  } else {
    cont.innerHTML = data.map(p => {
      const g = p.grupos;
      return `
        <div class="group-card" data-route="#/grupo/${g.id_grupo}">
          <div class="group-card-icon">${iniciales(g.nombre)}</div>
          <div class="group-card-info">
            <div class="group-card-name">${g.nombre}</div>
            <div class="group-card-detail">Creado el ${formatFecha(g.fecha_creacion)}</div>
          </div>
          <span class="group-card-arrow">→</span>
        </div>
      `;
    }).join("");
  }

  $("#btn-logout").onclick = async () => {
    await supabase.auth.signOut();
    STATE.user = STATE.usuario = STATE.grupoActual = null;
    localStorage.removeItem(LS_GRUPO);
    ir("#/auth");
  };
}

/* ---------- Crear grupo ---------- */
async function rutaGrupoNuevo() {
  if (!STATE.user) { ir("#/auth"); return; }
  mostrarPantalla("screen-grupo-nuevo");
  mostrarNav(true, "#/grupos");

  const form = $("#form-nuevo-grupo");
  form.onsubmit = async (e) => {
    e.preventDefault();
    $("#err-nuevo-grupo").textContent = "";
    const fd = new FormData(form);
    const nombre = fd.get("nombre")?.toString().trim();
    const apodo  = fd.get("apodo")?.toString().trim() || null;
    if (!nombre) return;

    // Crear grupo con un código único (reintenta si choca)
    let grupo = null;
    for (let i = 0; i < 5; i++) {
      const codigo = generarCodigo();
      const { data, error } = await supabase
        .from("grupos")
        .insert({ nombre, codigo_invitacion: codigo, creado_por: STATE.user.id })
        .select()
        .single();
      if (!error) { grupo = data; break; }
      if (!error?.message?.toLowerCase().includes("duplicate")) {
        $("#err-nuevo-grupo").textContent = error.message; return;
      }
    }
    if (!grupo) { $("#err-nuevo-grupo").textContent = "No se pudo crear el grupo."; return; }

    // Unir al creador
    const { error: err2 } = await supabase.from("participaciones").insert({
      id_grupo: grupo.id_grupo,
      id_usuario: STATE.user.id,
      apodo,
    });
    if (err2) { $("#err-nuevo-grupo").textContent = err2.message; return; }

    toast(`Grupo "${grupo.nombre}" creado`);
    STATE.grupoActual = grupo;
    localStorage.setItem(LS_GRUPO, JSON.stringify(grupo));
    ir(`#/grupo/${grupo.id_grupo}`);
  };
}

/* ---------- Unirse a grupo ---------- */
async function rutaGrupoUnirse() {
  if (!STATE.user) { ir("#/auth"); return; }
  mostrarPantalla("screen-grupo-unirse");
  mostrarNav(true, "#/grupos");

  const form = $("#form-unirse");
  form.onsubmit = async (e) => {
    e.preventDefault();
    $("#err-unirse").textContent = "";
    const fd = new FormData(form);
    const codigo = fd.get("codigo")?.toString().trim().toUpperCase();
    const apodo  = fd.get("apodo")?.toString().trim() || null;
    if (!codigo) return;

    const { data: g, error } = await supabase
      .from("grupos")
      .select("*")
      .eq("codigo_invitacion", codigo)
      .maybeSingle();
    if (error || !g) { $("#err-unirse").textContent = "Código no válido."; return; }

    const { error: err2 } = await supabase.from("participaciones").insert({
      id_grupo: g.id_grupo,
      id_usuario: STATE.user.id,
      apodo,
    });
    if (err2 && !err2.message?.includes("duplicate")) {
      $("#err-unirse").textContent = err2.message; return;
    }

    toast(`Te uniste a "${g.nombre}"`);
    STATE.grupoActual = g;
    localStorage.setItem(LS_GRUPO, JSON.stringify(g));
    ir(`#/grupo/${g.id_grupo}`);
  };
}

/* ---------- Home del grupo ---------- */
async function rutaHomeGrupo(match) {
  if (!STATE.user) { ir("#/auth"); return; }
  const idGrupo = Number(match[1]);
  mostrarPantalla("screen-home-grupo");
  mostrarNav(true, `#/grupo/${idGrupo}`);

  // Grupo
  const { data: g, error: eg } = await supabase.from("grupos").select("*").eq("id_grupo", idGrupo).maybeSingle();
  if (eg || !g) { toast("No se pudo abrir el grupo", "error"); ir("#/grupos"); return; }
  STATE.grupoActual = g;
  localStorage.setItem(LS_GRUPO, JSON.stringify(g));

  $("#home-group-name").textContent = g.nombre;
  $("#home-avatar").textContent     = iniciales(STATE.usuario?.nombre_usuario);
  $("#home-invite-code").textContent = g.codigo_invitacion;

  $("#home-invite-code").onclick = () => {
    navigator.clipboard?.writeText(g.codigo_invitacion);
    toast("Código copiado al portapapeles");
  };

  // Botón "Abandonar grupo" (definido en el HTML)
  const btnLeave = document.getElementById("home-abandonar-grupo");
  btnLeave.onclick = async () => {
    if (!confirm(`¿Seguro que quieres abandonar el grupo "${g.nombre}"? Perderás tu participación y los puntos acumulados en él.`)) return;

    // ¿Soy el último miembro del grupo?
    const { data: miembros } = await supabase
      .from("participaciones")
      .select("id_usuario")
      .eq("id_grupo", idGrupo);
    const soyElUltimo = (miembros || []).length === 1
                     && miembros[0].id_usuario === STATE.user.id;

    // Retos del grupo
    const { data: retosDelGrupo } = await supabase
      .from("retos_diarios")
      .select("id_reto")
      .eq("id_grupo", idGrupo);
    const idsRetos = (retosDelGrupo || []).map(r => r.id_reto);

    // Función auxiliar: borrar del Storage los vídeos de una lista de realiza_reto
    const borrarVideosDe = async (rows) => {
      const paths = [];
      (rows || []).forEach(rr => (rr.videos || []).forEach(u => {
        const m = String(u).match(/\/videos-retos\/(.+)$/);
        if (m) paths.push(m[1]);
      }));
      if (paths.length) {
        await supabase.storage.from("videos-retos").remove(paths);
      }
    };

    if (soyElUltimo) {
      // Borrar TODOS los vídeos del grupo (todos los participantes)
      if (idsRetos.length) {
        const { data: todas } = await supabase
          .from("realiza_reto")
          .select("videos")
          .in("id_reto", idsRetos);
        await borrarVideosDe(todas);
      }
      // El trigger limpiar_grupo_vacio borrará el grupo + retos + realiza_reto al borrar la participación
    } else {
      // Solo borrar MIS vídeos y MIS realiza_reto del grupo
      if (idsRetos.length) {
        const { data: mios } = await supabase
          .from("realiza_reto")
          .select("videos")
          .eq("id_usuario", STATE.user.id)
          .in("id_reto", idsRetos);
        await borrarVideosDe(mios);

        await supabase.from("realiza_reto").delete()
          .eq("id_usuario", STATE.user.id)
          .in("id_reto", idsRetos);
      }
    }

    // Borrar mi participación (si soy el último, el trigger limpia el resto)
    const { error } = await supabase
      .from("participaciones")
      .delete()
      .eq("id_grupo", idGrupo)
      .eq("id_usuario", STATE.user.id);
    if (error) { toast("No se pudo abandonar: " + error.message, "error"); return; }

    toast(`Has abandonado "${g.nombre}"`);
    STATE.grupoActual = null;
    localStorage.removeItem(LS_GRUPO);
    ir("#/grupos");
  };

  // Asegurar que existe el reto autogenerado del día (lo sortea el servidor)
  await supabase.rpc("obtener_o_crear_reto_hoy", { p_grupo: idGrupo });

  // Retos del grupo (progreso y reto de hoy)
  const { data: retos } = await supabase
    .from("retos_diarios")
    .select("id_reto, fecha_creacion, cantidad, actividades(nombre, descripcion)")
    .eq("id_grupo", idGrupo)
    .order("fecha_creacion", { ascending: true });

  const diasHechos = retos?.length || 0;
  const pct = Math.min(100, Math.round((diasHechos / 20) * 100));
  $("#home-progress-text").textContent = `${diasHechos} / 20 días`;
  $("#home-progress-fill").style.width = pct + "%";

  const retoHoy = retos?.find(r => r.fecha_creacion === hoyISO());

  // El reto siempre se autogenera, nunca lo eligen los participantes
  $("#home-create-reto").style.display = "none";

  if (retoHoy) {
    $("#home-day-badge").textContent = `DÍA ${diasHechos} DE 20`;
    $("#home-challenge-name").textContent = retoHoy.actividades?.nombre || "Reto";
    $("#home-challenge-date").textContent = formatFecha(retoHoy.fecha_creacion);
    const preview = $("#home-activity-preview");
    preview.style.display = "flex";
    $("#home-activity-name").textContent = `${retoHoy.cantidad || ""} ${retoHoy.actividades?.nombre || ""}`.trim();
    $("#home-activity-points").textContent = "Hasta 10 puntos";
    preview.onclick = () => ir(`#/grupo/${idGrupo}/reto`);
  } else {
    $("#home-day-badge").textContent = `DÍA ${diasHechos + 1} DE 20`;
    $("#home-challenge-name").textContent = "Cargando reto…";
    $("#home-challenge-date").textContent = formatFecha(new Date().toISOString());
    $("#home-activity-preview").style.display = "none";
  }

  // Ranking del grupo
  const { data: ranking } = await supabase
    .from("ranking_grupo")
    .select("*")
    .eq("id_grupo", idGrupo)
    .order("puntos_totales", { ascending: false });

  renderMiniRanking(ranking || [], idGrupo);

  // Mis stats
  const mi = (ranking || []).find(r => r.id_usuario === STATE.user.id);
  $("#home-mis-puntos").textContent = mi?.puntos_totales || 0;
  $("#home-mis-retos").textContent  = mi?.retos_completados || 0;
  const pos = (ranking || []).findIndex(r => r.id_usuario === STATE.user.id);
  $("#home-mi-posicion").textContent = pos >= 0 ? `#${pos + 1}` : "—";
}

function renderMiniRanking(ranking, idGrupo) {
  const cont = $("#home-ranking");
  if (!ranking.length) { cont.innerHTML = `<div class="empty-state">Aún nadie ha puntuado.</div>`; return; }
  const top = ranking.slice(0, 3);
  cont.innerHTML = top.map((r, i) => itemRanking(r, i, STATE.user.id, idGrupo)).join("");
}

function itemRanking(r, idx, miId, idGrupo) {
  const esMe = r.id_usuario === miId;
  const rankCls = idx === 0 ? "rank-1" : idx === 1 ? "rank-2" : idx === 2 ? "rank-3" : "";
  const btnVideos = idGrupo
    ? `<button class="btn-ver-videos-usuario" data-usuario="${r.id_usuario}" data-grupo="${idGrupo}" title="Ver sus vídeos" style="background:transparent;border:none;color:var(--primary);font-size:18px;cursor:pointer;padding:4px 8px;margin-left:6px;">🎬</button>`
    : "";
  return `
    <div class="leaderboard-item ${esMe ? "me" : ""}">
      <div class="rank ${rankCls}">${idx + 1}</div>
      <div class="leaderboard-avatar">${iniciales(r.nombre_mostrar)}</div>
      <div class="lb-info">
        <div class="lb-name">${r.nombre_mostrar}${esMe ? " (Tú)" : ""}</div>
        <div class="lb-detail">${r.retos_completados} retos completados</div>
      </div>
      <div class="lb-points">${r.puntos_totales} pts</div>
      ${btnVideos}
    </div>
  `;
}

// Delega los clicks de los botones de "ver vídeos del usuario" en el ranking
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".btn-ver-videos-usuario");
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  localStorage.setItem("fitreto:filtro_usuario_historial", btn.dataset.usuario);
  ir(`#/grupo/${btn.dataset.grupo}/historial`);
});

/* ---------- Reto del día (cumplir) ---------- */
async function rutaReto(match) {
  if (!STATE.user) { ir("#/auth"); return; }
  const idGrupo = Number(match[1]);
  mostrarPantalla("screen-reto");
  mostrarNav(true, `#/grupo/${idGrupo}`);
  $("#reto-back").onclick = () => ir(`#/grupo/${idGrupo}`);
  $("#reto-back-to-ranking").onclick = () => ir(`#/grupo/${idGrupo}/ranking`);

  // El reto del día lo sortea el servidor automáticamente
  await supabase.rpc("obtener_o_crear_reto_hoy", { p_grupo: idGrupo });

  // Cargar reto de hoy
  const { data: reto } = await supabase
    .from("retos_diarios")
    .select("id_reto, fecha_creacion, cantidad, actividades(nombre, descripcion)")
    .eq("id_grupo", idGrupo)
    .eq("fecha_creacion", hoyISO())
    .maybeSingle();

  if (!reto) {
    $("#reto-pending").classList.add("hidden");
    $("#reto-done").classList.add("hidden");
    $("#reto-create").classList.add("hidden");
    toast("No se pudo cargar el reto de hoy", "error");
    return;
  }

  // Ocultar siempre la pantalla de "crear reto" (ya no se usa)
  $("#reto-create").classList.add("hidden");
  // Ocultar selector de valoración: ahora los puntos son fijos
  const scoreCard = document.getElementById("reto-score-selector")?.closest(".card");
  if (scoreCard) scoreCard.style.display = "none";

  // ¿Ya lo hice?
  const { data: mio } = await supabase
    .from("realiza_reto")
    .select("*")
    .eq("id_reto", reto.id_reto)
    .eq("id_usuario", STATE.user.id)
    .maybeSingle();

  if (mio) {
    $("#reto-pending").classList.add("hidden");
    $("#reto-create").classList.add("hidden");
    $("#reto-done").classList.remove("hidden");
    $("#reto-done-activity").textContent = reto.actividades?.nombre;
    $("#reto-done-desc").textContent     = reto.actividades?.descripcion || "";
    $("#reto-done-badge").textContent    = `★ ${mio.puntos} puntos conseguidos`;
    $("#reto-done-sub").textContent      = `Has ganado ${mio.puntos} puntos`;
    return;
  }

  // Pantalla de registrar (solo URL del vídeo, sin valoración)
  $("#reto-create").classList.add("hidden");
  $("#reto-done").classList.add("hidden");
  $("#reto-pending").classList.remove("hidden");

  $("#reto-activity-name").textContent = `${reto.cantidad || ""} ${reto.actividades?.nombre || ""}`.trim();
  $("#reto-activity-desc").textContent = reto.actividades?.descripcion || "";

  const fileInput = $("#reto-video-file");
  const btn       = $("#reto-submit");
  const status    = $("#reto-video-status");
  const defaultStatus = status?.textContent || "";
  const check = () => btn.disabled = !(fileInput.files && fileInput.files[0]);

  fileInput.onchange = () => {
    const f = fileInput.files?.[0];
    if (f) status.textContent = `${f.name} (${Math.round(f.size/1024/1024*10)/10} MB)`;
    else   status.textContent = defaultStatus;
    check();
  };
  check();

  btn.onclick = async () => {
    $("#err-reto").textContent = "";
    const file = fileInput.files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      $("#err-reto").textContent = "El vídeo pesa más de 50 MB. Elige uno más corto.";
      return;
    }

    btn.disabled = true;
    status.textContent = "Subiendo vídeo…";

    // 1) Subir el archivo al bucket "videos-retos"
    const ext  = (file.name.split(".").pop() || "mp4").toLowerCase();
    const path = `${STATE.user.id}/${reto.id_reto}-${Date.now()}.${ext}`;

    const { error: upErr } = await supabase.storage
      .from("videos-retos")
      .upload(path, file, { upsert: false, contentType: file.type });

    if (upErr) {
      $("#err-reto").textContent = "No se pudo subir el vídeo: " + upErr.message;
      btn.disabled = false;
      status.textContent = defaultStatus;
      return;
    }

    // 2) Obtener la URL pública del vídeo
    const { data: urlData } = supabase.storage.from("videos-retos").getPublicUrl(path);
    const videoUrl = urlData?.publicUrl || "";

    // 3) Guardar la fila en realiza_reto
    const { error } = await supabase.from("realiza_reto").insert({
      id_usuario: STATE.user.id,
      id_reto: reto.id_reto,
      valoracion: "bien",
      videos: [videoUrl],
    });
    if (error) {
      $("#err-reto").textContent = error.message;
      btn.disabled = false;
      return;
    }
    toast("¡Reto enviado!");
    ir(`#/grupo/${idGrupo}/reto`);
  };
}

/* ---------- Ranking completo ---------- */
async function rutaRanking(match) {
  if (!STATE.user) { ir("#/auth"); return; }
  const idGrupo = Number(match[1]);
  mostrarPantalla("screen-ranking");
  mostrarNav(true, "#/ranking-grupos");
  $("#ranking-back").onclick = () => ir("#/ranking-grupos");

  const { data: g } = await supabase.from("grupos").select("*").eq("id_grupo", idGrupo).maybeSingle();
  if (!g) { ir("#/grupos"); return; }

  $("#ranking-group-name").textContent = g.nombre;
  $("#ranking-group-date").textContent = `Creado el ${formatFecha(g.fecha_creacion)}`;

  const [{ data: ranking }, { data: retos }] = await Promise.all([
    supabase.from("ranking_grupo").select("*").eq("id_grupo", idGrupo).order("puntos_totales", { ascending: false }),
    supabase.from("retos_diarios")
      .select("id_reto, fecha_creacion, cantidad, actividades(nombre)")
      .eq("id_grupo", idGrupo)
      .order("fecha_creacion", { ascending: false }),
  ]);

  $("#ranking-miembros").textContent = ranking?.length || 0;
  $("#ranking-progreso").textContent = `${retos?.length || 0}/20`;
  $("#ranking-total").textContent    = (ranking || []).reduce((acc, r) => acc + (r.puntos_totales || 0), 0);

  const cont = $("#ranking-list");
  if (!ranking?.length) cont.innerHTML = `<div class="empty-state">Aún no hay clasificación.</div>`;
  else cont.innerHTML = ranking.map((r, i) => itemRanking(r, i, STATE.user.id, idGrupo)).join("");

  // Link al historial completo
  const linkHist = $("#link-historial-completo");
  if (linkHist) linkHist.onclick = () => ir(`#/grupo/${idGrupo}/historial`);

  // Historial: solo MIS retos realizados
  const hist = $("#ranking-historial");
  if (!retos?.length) {
    hist.innerHTML = `<div class="card-hint">Aún no se ha publicado ningún reto.</div>`;
  } else {
    const idsRetos = retos.map(r => r.id_reto);
    const { data: misRR } = await supabase
      .from("realiza_reto")
      .select("id_reto, puntos, videos")
      .eq("id_usuario", STATE.user.id)
      .in("id_reto", idsRetos);
    const miRRPorReto = Object.fromEntries((misRR || []).map(rr => [rr.id_reto, rr]));

    // Orden ascendente para numerar "Día 1, Día 2…"
    const retosAsc = [...retos].sort((a, b) => a.fecha_creacion.localeCompare(b.fecha_creacion));
    const diaPorReto = Object.fromEntries(retosAsc.map((r, i) => [r.id_reto, i + 1]));

    const misRetos = retos.filter(r => miRRPorReto[r.id_reto]);
    if (!misRetos.length) {
      hist.innerHTML = `<div class="card-hint">Aún no has completado ningún reto.</div>`;
    } else {
      hist.innerHTML = misRetos.map(r => {
        const rr = miRRPorReto[r.id_reto];
        const video = (rr.videos && rr.videos[0]) || null;
        return `
          <div style="padding:10px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div class="historial-info-main">Día ${diaPorReto[r.id_reto]} · ${r.actividades?.nombre || "—"}</div>
              <div class="historial-info-sub">${formatFechaCorta(r.fecha_creacion)} · ${r.cantidad || "—"} reps · +${rr.puntos} pts</div>
            </div>
            ${video ? `<a href="${video}" target="_blank" rel="noopener" style="color:var(--primary);font-size:12px;text-decoration:none;">Ver vídeo →</a>` : ``}
          </div>
        `;
      }).join("");
    }
  }
}

/* ---------- Historial completo (todas las realizaciones, con filtros) ---------- */
async function rutaHistorialCompleto(match) {
  if (!STATE.user) { ir("#/auth"); return; }
  const idGrupo = Number(match[1]);
  mostrarPantalla("screen-historial-completo");
  mostrarNav(true, `#/grupo/${idGrupo}`);
  $("#historial-back").onclick = () => ir(`#/grupo/${idGrupo}/ranking`);

  // Cargar retos, realizaciones y participaciones
  const { data: retos } = await supabase
    .from("retos_diarios")
    .select("id_reto, fecha_creacion, cantidad, actividades(nombre)")
    .eq("id_grupo", idGrupo)
    .order("fecha_creacion", { ascending: true });

  const idsRetos = (retos || []).map(r => r.id_reto);

  const [{ data: realizaciones }, { data: parts }] = await Promise.all([
    idsRetos.length
      ? supabase.from("realiza_reto")
          .select("id_reto, id_usuario, puntos, videos, fecha_creacion, usuarios(nombre_usuario)")
          .in("id_reto", idsRetos)
      : Promise.resolve({ data: [] }),
    supabase.from("participaciones")
      .select("id_usuario, apodo")
      .eq("id_grupo", idGrupo),
  ]);

  const apodoPorUsuario = Object.fromEntries((parts || []).map(p => [p.id_usuario, p.apodo]));
  const retoPorId      = Object.fromEntries((retos || []).map(r => [r.id_reto, r]));
  const diaPorReto     = Object.fromEntries((retos || []).map((r, i) => [r.id_reto, i + 1]));

  // Rellenar selectores de filtro
  const filtroU = $("#historial-filtro-usuario");
  const filtroD = $("#historial-filtro-dia");

  const usuariosUnicos = (parts || []).map(p => ({
    id: p.id_usuario,
    nombre: apodoPorUsuario[p.id_usuario] || "—",
  }));
  filtroU.innerHTML = `<option value="">Todos los participantes</option>` +
    usuariosUnicos.map(u => `<option value="${u.id}">${u.nombre}</option>`).join("");

  const dias = (retos || []).map((_, i) => i + 1);
  filtroD.innerHTML = `<option value="">Todos los días</option>` +
    dias.map(d => `<option value="${d}">Día ${d}</option>`).join("");

  // Si venimos del ranking con un usuario preseleccionado, aplicarlo
  const filtroUsuarioPre = localStorage.getItem("fitreto:filtro_usuario_historial");
  if (filtroUsuarioPre) {
    filtroU.value = filtroUsuarioPre;
    localStorage.removeItem("fitreto:filtro_usuario_historial");
  }

  const render = () => {
    const uFilt = filtroU.value;
    const dFilt = filtroD.value;
    let items = (realizaciones || []).slice();
    if (uFilt) items = items.filter(r => r.id_usuario === uFilt);
    if (dFilt) items = items.filter(r => String(diaPorReto[r.id_reto]) === dFilt);

    // Orden: día desc, y dentro del mismo día por fecha de envío desc
    items.sort((a, b) => {
      const da = diaPorReto[a.id_reto] || 0;
      const db = diaPorReto[b.id_reto] || 0;
      if (db !== da) return db - da;
      return (b.fecha_creacion || "").localeCompare(a.fecha_creacion || "");
    });

    const cont = $("#historial-completo-lista");
    if (!items.length) {
      cont.innerHTML = `<div class="empty-state">No hay realizaciones con esos filtros.</div>`;
      return;
    }
    cont.innerHTML = items.map(r => {
      const reto   = retoPorId[r.id_reto];
      const nombre = apodoPorUsuario[r.id_usuario] || r.usuarios?.nombre_usuario || "—";
      const video  = (r.videos && r.videos[0]) || null;
      const esYo   = r.id_usuario === STATE.user.id;
      const dia    = diaPorReto[r.id_reto];
      return `
        <div class="card" style="padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:14px;font-weight:600;color:${esYo ? "var(--primary)" : "var(--text)"};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${nombre}${esYo ? " (tú)" : ""}</div>
              <div style="font-size:11px;color:var(--muted);margin-top:2px;">Día ${dia} · ${reto?.actividades?.nombre || "—"} · ${reto?.cantidad || "—"} reps · +${r.puntos} pts</div>
            </div>
            ${video ? `<a href="${video}" target="_blank" rel="noopener" style="color:var(--primary);font-size:12px;text-decoration:none;flex-shrink:0;">Ver vídeo →</a>` : ``}
          </div>
        </div>
      `;
    }).join("");
  };

  filtroU.onchange = render;
  filtroD.onchange = render;
  render();
}

/* ---------- Ranking de grupos (tarjetas contraídas) ---------- */
async function rutaRankingGrupos() {
  if (!STATE.user) { ir("#/auth"); return; }
  mostrarPantalla("screen-ranking-grupos");
  mostrarNav(true, "#/ranking-grupos");

  $("#ranking-grupos-user-name").textContent = STATE.usuario?.nombre_usuario || "—";
  $("#ranking-grupos-avatar").textContent    = iniciales(STATE.usuario?.nombre_usuario);

  const cont = $("#ranking-grupos-lista");
  cont.innerHTML = `<div class="empty-state">Cargando…</div>`;

  // Mis grupos
  const { data: parts } = await supabase
    .from("participaciones")
    .select("id_grupo, grupos(id_grupo, nombre, fecha_creacion)")
    .eq("id_usuario", STATE.user.id);

  if (!parts?.length) {
    cont.innerHTML = `<div class="empty-state">Aún no estás en ningún grupo.</div>`;
    return;
  }

  const idsGrupos = parts.map(p => p.id_grupo);

  // Ranking de todos los grupos + retos de todos los grupos
  const [{ data: rankings }, { data: retos }] = await Promise.all([
    supabase.from("ranking_grupo")
      .select("id_grupo, id_usuario, puntos_totales, retos_completados")
      .in("id_grupo", idsGrupos),
    supabase.from("retos_diarios")
      .select("id_grupo")
      .in("id_grupo", idsGrupos),
  ]);

  // Resumen por grupo: miembros, mis puntos, mi posición, días hechos
  const resumen = Object.fromEntries(parts.map(p => [p.id_grupo, {
    grupo: p.grupos,
    miembros: 0,
    misPuntos: 0,
    posicion: null,
    diasHechos: 0,
  }]));

  (rankings || []).forEach(r => {
    const g = resumen[r.id_grupo];
    if (g) g.miembros++;
  });

  idsGrupos.forEach(id => {
    const rk = (rankings || [])
      .filter(r => r.id_grupo === id)
      .sort((a, b) => b.puntos_totales - a.puntos_totales);
    const idx = rk.findIndex(r => r.id_usuario === STATE.user.id);
    if (idx >= 0) {
      resumen[id].misPuntos = rk[idx].puntos_totales;
      resumen[id].posicion  = idx + 1;
    }
  });

  (retos || []).forEach(r => { if (resumen[r.id_grupo]) resumen[r.id_grupo].diasHechos++; });

  cont.innerHTML = parts.map(p => {
    const r = resumen[p.id_grupo];
    return `
      <div class="group-card" data-route="#/grupo/${p.id_grupo}/ranking">
        <div class="group-card-icon">${iniciales(r.grupo?.nombre)}</div>
        <div class="group-card-info">
          <div class="group-card-name">${r.grupo?.nombre || "—"}</div>
          <div class="group-card-detail">${r.miembros} miembro${r.miembros !== 1 ? "s" : ""} · ${r.diasHechos}/20 días · ${r.misPuntos} pts${r.posicion ? ` · #${r.posicion}` : ""}</div>
        </div>
        <span class="group-card-arrow">→</span>
      </div>
    `;
  }).join("");
}

/* ---------- Retos pendientes (de todos los grupos) ---------- */
async function rutaRetosPendientes() {
  if (!STATE.user) { ir("#/auth"); return; }
  mostrarPantalla("screen-retos-pendientes");
  mostrarNav(true, "#/retos");

  $("#retos-user-name").textContent = STATE.usuario?.nombre_usuario || "—";
  $("#retos-avatar").textContent    = iniciales(STATE.usuario?.nombre_usuario);

  const cont = $("#retos-pendientes-lista");
  cont.innerHTML = `<div class="empty-state">Cargando…</div>`;

  // Mis grupos
  const { data: parts } = await supabase
    .from("participaciones")
    .select("id_grupo")
    .eq("id_usuario", STATE.user.id);

  if (!parts?.length) {
    cont.innerHTML = `<div class="empty-state">Aún no estás en ningún grupo.<br/>Únete o crea uno desde "Grupos".</div>`;
    return;
  }

  // Asegurar que existe reto de hoy en cada grupo (la RPC lo sortea si falta)
  await Promise.all(parts.map(p =>
    supabase.rpc("obtener_o_crear_reto_hoy", { p_grupo: p.id_grupo })
  ));

  const idsGrupos = parts.map(p => p.id_grupo);

  // Cargar los retos de hoy de todos mis grupos
  const { data: retos } = await supabase
    .from("retos_diarios")
    .select("id_reto, id_grupo, cantidad, actividades(nombre), grupos(nombre)")
    .in("id_grupo", idsGrupos)
    .eq("fecha_creacion", hoyISO());

  const idsRetos = (retos || []).map(r => r.id_reto);

  // Cuáles ya he hecho
  let realizadosSet = new Set();
  if (idsRetos.length) {
    const { data: hechos } = await supabase
      .from("realiza_reto")
      .select("id_reto")
      .eq("id_usuario", STATE.user.id)
      .in("id_reto", idsRetos);
    realizadosSet = new Set((hechos || []).map(r => r.id_reto));
  }

  const pendientes = (retos || []).filter(r => !realizadosSet.has(r.id_reto));

  if (!pendientes.length) {
    cont.innerHTML = `<div class="empty-state">¡Lo tienes todo hecho por hoy! 🎉</div>`;
    return;
  }

  cont.innerHTML = pendientes.map(r => `
    <div class="group-card" data-route="#/grupo/${r.id_grupo}/reto">
      <div class="group-card-icon">🎯</div>
      <div class="group-card-info">
        <div class="group-card-name">${r.cantidad || ""} ${r.actividades?.nombre || ""}</div>
        <div class="group-card-detail">${r.grupos?.nombre || "—"}</div>
      </div>
      <span class="group-card-arrow">→</span>
    </div>
  `).join("");
}

/* ---------- Perfil ---------- */
async function rutaPerfil() {
  if (!STATE.user) { ir("#/auth"); return; }
  mostrarPantalla("screen-perfil");
  mostrarNav(true, "#/perfil");
  $("#perfil-back").onclick = () => history.back();

  const u = STATE.usuario || {};
  $("#perfil-avatar").textContent = iniciales(u.nombre_usuario);
  $("#perfil-nombre").textContent = u.nombre_usuario || "—";
  $("#perfil-correo").textContent = u.correo || "—";
  $("#perfil-f-nombre").textContent = u.nombre_usuario || "—";
  $("#perfil-f-correo").textContent = u.correo || "—";
  $("#perfil-f-tel").textContent    = u.numero_telefono || "—";

  const { data } = await supabase
    .from("participaciones")
    .select("apodo, fecha_union, grupos(nombre)")
    .eq("id_usuario", STATE.user.id);

  const cont = $("#perfil-grupos");
  if (!data?.length) cont.innerHTML = `<div class="card-hint">No estás en ningún grupo.</div>`;
  else cont.innerHTML = data.map(p => `
    <div class="info-row">
      <span class="info-label">${p.grupos?.nombre || "—"}</span>
      <span class="info-value">${p.apodo || "sin apodo"}</span>
    </div>
  `).join("");

  $("#perfil-logout").onclick = async () => {
    await supabase.auth.signOut();
    STATE.user = STATE.usuario = STATE.grupoActual = null;
    localStorage.removeItem(LS_GRUPO);
    ir("#/auth");
  };
}

/* ============================================================ */
arrancar();
