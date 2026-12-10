# FitReto

App web para la asignatura **Metodología científica y tecnología** (CAFYD · UDC).
Reto físico diario durante 20 días con un grupo de amigos, ranking y registro
de cada actividad (bien / regular / mal).

- **Frontend**: HTML + CSS + JS (sin paso de build). Diseño móvil primero.
- **Backend**: [Supabase](https://supabase.com) (PostgreSQL + Auth).
- **Despliegue**: [Cloudflare Pages](https://pages.cloudflare.com) conectado a GitHub.

---

## 📁 Estructura del proyecto

```
fitreto/
├── index.html
├── css/
│   └── styles.css
├── js/
│   ├── config.js      ← aquí van tus claves de Supabase
│   └── app.js
├── supabase/
│   ├── schema.sql     ← crea las tablas
│   ├── rls.sql        ← políticas de seguridad
│   └── seed.sql       ← actividades iniciales
├── _redirects         ← routing SPA para Cloudflare Pages
├── _headers           ← cabeceras de seguridad
├── .gitignore
└── README.md
```

---

## 🚀 Pasos para que la app esté viva

### 1) Supabase · crear las tablas

1. Entra en tu proyecto: `https://ekfdoehhbfymjouxdocm.supabase.co`.
2. Menú izquierdo → **SQL Editor** → **New query**.
3. Copia y pega el contenido de `supabase/schema.sql` → **Run**.
4. Repite con `supabase/rls.sql`.
5. Repite con `supabase/seed.sql` (mete 20 actividades de ejemplo).

Si al ejecutar `schema.sql` te dice que las tablas ya existen, es porque
lleva un `drop table if exists` al principio: puedes borrarlo o
simplemente ejecutar `rls.sql` y `seed.sql` otra vez.

### 2) Supabase · configurar Auth

1. Menú izquierdo → **Authentication** → **Providers** → **Email**:
   activado (viene así por defecto).
2. Opcional: desactiva *Confirm email* en desarrollo
   (**Authentication → Sign in / Providers → Email → "Confirm email" OFF**)
   para no tener que ir al correo al registrarte.

### 3) Supabase · copiar las claves

1. Menú izquierdo → **Project Settings** → **API**.
2. Copia **Project URL** y **anon public** (NO la *service role*).
3. Abre `js/config.js` y pega la anon key donde pone `PON_AQUI_TU_ANON_PUBLIC_KEY`.

> La anon key se puede publicar sin problema: está diseñada para ir en el
> navegador. Lo que protege los datos son las políticas RLS que acabas de ejecutar.

### 4) GitHub · subir el proyecto

Si no tienes aún el repo creado en `iriaparis1807-ux`:

```bash
cd fitreto
git init
git add .
git commit -m "FitReto: primer commit"
git branch -M main
git remote add origin https://github.com/iriaparis1807-ux/fitreto.git
git push -u origin main
```

(Antes crea el repo vacío en GitHub: **New repository** → nombre `fitreto`
→ **Create**. No le añadas README, lo subimos nosotras).

### 5) Cloudflare Pages · desplegar

1. Entra en el panel de Cloudflare → **Workers & Pages** → **Create** →
   **Pages** → **Connect to Git**.
2. Autoriza GitHub y elige el repo `iriaparis1807-ux/fitreto`.
3. En la configuración del build:
   - **Framework preset**: *None*.
   - **Build command**: *(déjalo vacío, no hay build)*.
   - **Build output directory**: `/` (la raíz del repo).
4. **Save and Deploy**.

En cosa de 1 minuto te dará una URL del tipo `https://fitreto.pages.dev`.
Cada vez que hagas `git push` a `main`, Cloudflare vuelve a desplegar sola.

### 6) Probarla

1. Abre la URL de Cloudflare en el móvil.
2. **Registrarse** con nombre, correo y contraseña.
3. **Crear grupo** → te da un código de 6 letras.
4. Pide a un amigo que se registre y use el código para **unirse**.
5. Cualquiera de los dos pulsa **+ Plantear reto de hoy** y elige actividad y cantidad.
6. Después de hacerlo, pega un enlace del vídeo (p. ej. un link de WhatsApp,
   Drive o Instagram), elige **Bien / Regular / Mal** y envía.

---

## 🗂 Cómo se mapea el modelo E-R a la base de datos

| Modelo E-R        | Tabla en Supabase |
|-------------------|-------------------|
| Usuario           | `usuarios`        |
| Grupo             | `grupos`          |
| Actividad         | `actividades`     |
| Reto diario       | `retos_diarios`   |
| Participación     | `participaciones` |
| Realiza reto      | `realiza_reto`    |
| *Es propuesta*    | FK `id_actividad` en `retos_diarios` |
| *Propone*         | FK `id_grupo`     en `retos_diarios` |

Campos añadidos al modelo mínimo por necesidad práctica (explicados en los comentarios del SQL):

- `grupos.nombre` y `grupos.codigo_invitacion` → para mostrar el grupo y
  que los amigos se unan.
- `realiza_reto.puntos` → entero calculado por trigger a partir de la valoración.
- Catálogo de 20 actividades en `actividades` para no empezar vacío.

---

## 📝 Para el trabajo escrito (si lo necesitas)

- **Stack** y por qué: Supabase da BD + autenticación con una sola
  herramienta; Cloudflare Pages despliega gratis desde GitHub en segundos;
  HTML/CSS/JS plano se ejecuta en cualquier navegador sin instalar nada.
- **Seguridad**: las políticas de RLS (`rls.sql`) hacen que cada usuario
  solo vea los datos de sus propios grupos, aunque el código corra en el
  navegador.
- **Modelo de puntos**: Mal = 2 pts · Regular = 6 pts · Bien = 10 pts
  (cambiable en la función `puntos_por_valoracion` del `schema.sql`).

---

## 🔧 Problemas típicos

- **"No se pudo crear el grupo"**: casi siempre es que no has ejecutado
  `rls.sql` o `seed.sql`. Vuelve al SQL Editor y lánzalos.
- **"Correo o contraseña incorrectos"** tras registrarse: tienes activada
  la confirmación por email; desactívala (paso 2) o pincha en el enlace del correo.
- **La URL `https://fitreto.pages.dev/perfil` da 404 al recargar**: debe
  estar el archivo `_redirects` en la raíz (ya lo está en este proyecto).
- **Los datos se ven en blanco**: abre la consola del navegador (F12). Si
  ves un error de CORS o de permisos, suele ser una política RLS que
  olvidaste ejecutar.
