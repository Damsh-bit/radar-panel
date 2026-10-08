# Radar

Panel para encontrar negocios con webs flojas, venderles una nueva y llevar cada contacto hasta la venta.

Producción: https://radar-panel-sandy.vercel.app (proyecto `radar-panel` en el equipo
`damiancoroneldev-3145s-projects` de Vercel).

## Cómo funciona

El panel es un camino de 5 pasos, en el menú y en ese orden. La pantalla **Hoy** (`vistaInicio` y `siguientePaso` en
[app.js](app.js)) mira cómo está todo y dice qué conviene hacer ahora: primero los seguimientos, después los mensajes
listos, preparar más, revisar webs y recién al final buscar. Cada paso explica qué hace, cuándo usarlo, cuándo no y sus
límites (`PROCESO` en app.js), y al terminar ofrece el siguiente. El tutorial guiado ([tour.js](tour.js), recorridos en
`TOURS`) arranca solo la primera vez en cada navegador y se vuelve a abrir con "Ver el tutorial" o "Cómo se usa esta
pantalla".

Topes para no equivocarse: una búsqueda que no entra en el cupo de Google no se puede empezar; al buscar se revisan solas
las webs nuevas; Preparar mensajes sugiere cuántos (lo que falta para el lote del día), muestra el costo de Claude antes y
pide confirmar si pasa de medio dólar; Contactar recuerda marcar como contactado y pregunta antes de pasar el lote del día.

1. **Buscar** (`api/buscar.js`, `lib/places.js`): negocios por país, zona y rubro con Google Places, o importando un CSV.
   Países: Argentina, España, México, Estados Unidos (en inglés o en español) y Canadá. Más de 70 rubros agrupados por
   categoría, o cualquier otro escrito a mano.
2. **Auditar** (`api/auditar.js`, `lib/auditar.js`): HTTPS, adaptación a celular, PageSpeed, año del pie de página,
   plataforma, textos de relleno, WhatsApp o formulario.
3. **Puntaje** (`lib/puntaje.js`): prioridad = 65 % qué tan mala es la web + 35 % cuántas reseñas tiene.
4. **Analizar** (`api/analizar.js`, `lib/claude.js`, `lib/plantillas.js`): Claude escribe el primer mensaje y los
   textos de la web de muestra (`/d/<slug>`). Sin `ANTHROPIC_API_KEY` usa plantillas. El idioma y el tono salen del país
   de cada negocio: voseo (Argentina), tuteo (España), usted (México e hispanos de EE. UU.) o inglés.
5. **Contactar y seguir** (`app.js`): lote del día con links de WhatsApp, seguimientos a los 3 y 7 días y pipeline
   nuevo → contactado → respondió → llamada → propuesta → ganado / perdido / baja.
6. **Planilla** (`app.js`): el CRM. Los negocios analizados pasan a una tabla con pestañas (Para contactar, Contactados,
   En conversación, Clientes, Descartados, Todos) donde se edita en la celda el estado, quién lo contactó y cuándo, el
   próximo seguimiento, quién está a cargo, cómo va su web nueva y las notas. Se descarga como CSV para Excel.
7. **Reporte** (`api/planilla.js`, `planilla/Codigo.gs`): cada cambio se manda solo a una planilla de Google Sheets
   (hojas Leads, Actividad y Resumen).

Países, zonas, rubros (con sus búsquedas en cada país e idioma) y el contexto que recibe Claude: [lib/config.js](lib/config.js).
El panel lo importa directo, así que para sumar un rubro o una zona alcanza con editar ese archivo. Diseño y textos base de
las demos por familia de rubros, en español neutro e inglés: [lib/temas.js](lib/temas.js).

## Stack

HTML + JavaScript sin framework. Funciones serverless de Vercel en `api/` (Node 24, región `gru1`, São Paulo).
Única dependencia: `postgres` (driver de la base).

## Base de datos

Postgres en Supabase: proyecto `radar-panel` (ref `fwzrewhsnyueismftffo`, región `sa-east-1`) de la organización
"Papi y Padri". Tablas en el esquema `radar` ([db/esquema.sql](db/esquema.sql)): `leads` (un negocio por fila, en
JSON), `eventos` (actividad), `batches` y `ajustes` (uno por persona). La API pública de Supabase no expone ese esquema:
solo entra el panel con el usuario `radar_app`.

- `api/datos.js` baja lo que cambió (por páginas, con un cursor por fecha) y sube los cambios de cada navegador.
  Cada negocio se junta con lo que ya hay en la base ([lib/fusion.js](lib/fusion.js)): auditoría, análisis y
  seguimiento ganan por su fecha y las notas se suman. Los borrados quedan como fila vacía para que el otro se entere.
- Cada navegador guarda una copia en IndexedDB para abrir rápido y seguir andando sin internet. Cada 20 segundos (con
  la pestaña a la vista) trae lo que cambió el otro. La primera vez sube lo que tenía de antes de la base.
- `DATABASE_URL` usa el pooler en **modo sesión** (puerto 5432). En modo transacción (6543) las consultas en paralelo
  se quedan colgadas.
- `api/latido.js` corre una vez por día (cron de Vercel) para que Supabase no pause la base por inactividad.

## Variables de entorno

Ver [.env.example](.env.example). Las obligatorias son `PANEL_PASSWORD`, `GOOGLE_MAPS_API_KEY` y `DATABASE_URL` (sin
ella los datos quedan solo en cada navegador). Sin `ANTHROPIC_API_KEY` los mensajes salen de plantillas, y
`PLANILLA_URL` activa el reporte en Google Sheets. Las de la base están cargadas solo en Production: los deploys de
vista previa no tocan los datos reales.

## Operar gratis

- **Google Places**: 1.000 búsquedas gratis por mes (Text Search con teléfono, web y reseñas). En Google Cloud,
  Places API (New) → Cuotas → `SearchTextRequest` por día: 30. Así nunca se pasa del cupo. El panel cuenta las
  búsquedas de los dos en la base (tabla `radar.uso`, [lib/uso.js](lib/uso.js)), por día de Google (medianoche de
  California), y no deja empezar una que no entra. Los topes se cambian con `PLACES_LIMITE_DIARIO` y `PLACES_CUPO_MES`.
- **PageSpeed**: gratis.
- **Claude**: opcional. Sin clave, plantillas.
- **Google Sheets**: gratis, con Apps Script.
- **Supabase**: plan gratis (500 MB de base). Pausa las bases que pasan una semana sin uso: el latido diario lo evita.
- **Vercel**: plan Hobby (es para uso personal; cuando facture, plan Pro).

## Reporte en Google Sheets

1. En la planilla: Extensiones → Apps Script. Pegar [planilla/Codigo.gs](planilla/Codigo.gs) y guardar.
2. Implementar → Nueva implementación → Aplicación web. Ejecutar como: yo. Acceso: cualquier usuario.
3. Cargar la URL `/exec` en Vercel como `PLANILLA_URL` y hacer Redeploy.

La URL es la llave de escritura de la planilla: no la publiques. Si cambiás el script, Implementar → Gestionar
implementaciones → editar → Nueva versión (la URL no cambia).

## Deploy

El proyecto de Vercel está conectado a [Damsh-bit/radar-panel](https://github.com/Damsh-bit/radar-panel):
cada push a `main` publica en producción y cada push a otra rama genera un deploy de vista previa.
