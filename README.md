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

## Plantillas de demo por rubro

En **Plantillas por rubro** (menú Demos) se cargan páginas completas, una por rubro, que pasan a ser la base de la demo de
cada negocio de ese rubro. Los rubros sin plantilla siguen con la demo básica de `lib/temas.js`. No gasta más con Claude:
los textos que se insertan son los mismos del mensaje.

- **Cargar**: un archivo HTML, el código pegado o un link (`api/plantillas.js` baja la página y el panel le agrega `<base>`
  para que sus imágenes y estilos sigan cargando del original). Para qué rubros (o una categoría entera, o "cualquier rubro
  sin plantilla propia"), en qué idioma y, si hace falta, para qué países. Sin tildar "Usarla en las demos" queda como borrador.
- **Qué cambia** ([lib/demo.js](lib/demo.js)): los campos `{{nombre}}`, `{{telefono}}`, `{{titulo|texto si falta}}` y
  compañía (lista en `CAMPOS`); los datos del negocio de ejemplo escritos al cargarla; todos los links de WhatsApp, llamar,
  email y Google Maps; `data-radar="logo"` y `data-radar-si="campo"` (se saca si el negocio no tiene ese dato). El color
  principal y sus tonos pasan al color de la marca del negocio ([lib/colores.js](lib/colores.js)) manteniendo el contraste.
- **Cuál usa cada negocio**: la de su rubro en su idioma, si no la de su categoría y si no la general; la de su país antes
  que la de todos. En el detalle del negocio se elige otra, el color (automático: el que vio Claude en la captura,
  `color_marca`, o el de su web, `auditoria.color_web`) y el logo (el de su web solo si se elige: a veces es otra imagen).
- **La demo**: el link lleva `pl` (la plantilla), `cm` (color), `lo` (logo) y `e` (email). `d/index.html` baja la página de
  `GET /api/plantillas?id=` (pública, con caché de un minuto), la adapta y la muestra en un iframe aislado (sin el origen del
  panel, así sus scripts no leen la contraseña guardada). Los formularios no mandan nada. Si la plantilla no carga, sale la
  demo básica. Las eliminadas siguen respondiendo, así no se rompen las demos ya mandadas; editarla cambia todas sus demos.
- Tabla `radar.plantillas` ([db/esquema.sql](db/esquema.sql)). Ojo con el nombre: `lib/plantillas.js` son los mensajes sin IA,
  no estas páginas.
- [plantillas/](plantillas/): copia de las plantillas armadas acá, para editarlas y volver a subirlas desde el panel
  ("Editar y probar", subir el archivo). La que usan las demos es la de la base. Se publican en `/plantillas/` (sin indexar),
  así se pueden traer con "Traer de un link".
  - [constructoras.html](plantillas/constructoras.html): Constructoras y desarrolladoras. Si el negocio no tiene WhatsApp,
    la página saca lo marcado con `data-solo-whatsapp` y muestra lo marcado con `data-sin-whatsapp` (llamar).
  - [salud.html](plantillas/salud.html): Salud privada de alto ticket (implantes, cirugía plástica, medicina estética).
    Las opciones de la reserva salen de los tratamientos de cada negocio. Mismo manejo de WhatsApp que la anterior.

## Stack

HTML + JavaScript sin framework. Funciones serverless de Vercel en `api/` (Node 24, región `gru1`, São Paulo).
Única dependencia: `postgres` (driver de la base).

## Base de datos

Postgres en Supabase: proyecto `radar-panel` (ref `fwzrewhsnyueismftffo`, región `sa-east-1`) de la organización
"Papi y Padri". Tablas en el esquema `radar` ([db/esquema.sql](db/esquema.sql)): `leads` (un negocio por fila, en
JSON), `eventos` (actividad), `batches`, `ajustes` (uno por persona), `uso` (cupo de Google) y `plantillas` (las
plantillas de demo). La API pública de Supabase no expone ese esquema:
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
