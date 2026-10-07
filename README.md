# Radar

Panel para encontrar negocios con webs flojas, venderles una nueva y llevar cada contacto hasta la venta.

Producción: https://radar-panel-sandy.vercel.app (proyecto `radar-panel` en el equipo
`damiancoroneldev-3145s-projects` de Vercel).

## Cómo funciona

1. **Buscar** (`api/buscar.js`, `lib/places.js`): negocios por rubro y zona con Google Places, o importando un CSV.
2. **Auditar** (`api/auditar.js`, `lib/auditar.js`): HTTPS, adaptación a celular, PageSpeed, año del pie de página,
   plataforma, textos de relleno, WhatsApp o formulario.
3. **Puntaje** (`lib/puntaje.js`): prioridad = 65 % qué tan mala es la web + 35 % cuántas reseñas tiene.
4. **Analizar** (`api/analizar.js`, `lib/claude.js`, `lib/plantillas.js`): Claude escribe el primer mensaje y los
   textos de la web de muestra (`/d/<slug>`). Sin `ANTHROPIC_API_KEY` usa plantillas.
5. **Contactar y seguir** (`app.js`): lote del día con links de WhatsApp, seguimientos a los 3 y 7 días y pipeline
   nuevo → contactado → respondió → llamada → propuesta → ganado / perdido / baja.
6. **Reporte** (`api/planilla.js`, `planilla/Codigo.gs`): cada cambio se manda solo a una planilla de Google Sheets
   (hojas Leads, Actividad y Resumen).

Rubros, zonas y precios de cada oferta: `lib/config.js`.

## Stack

HTML + JavaScript sin framework ni dependencias. Funciones serverless de Vercel en `api/` (Node 24).
Los datos de los leads viven en el navegador (IndexedDB) y se comparten exportando e importando.

## Variables de entorno

Ver [.env.example](.env.example). Las obligatorias son `PANEL_PASSWORD` y `GOOGLE_MAPS_API_KEY`. Sin `ANTHROPIC_API_KEY`
los mensajes salen de plantillas, y `PLANILLA_URL` activa el reporte en Google Sheets.

## Operar gratis

- **Google Places**: 1.000 búsquedas gratis por mes (Text Search con teléfono, web y reseñas). En Google Cloud,
  Places API (New) → Cuotas → `SearchTextRequest` por día: 30. Así nunca se pasa del cupo. El panel cuenta las
  llamadas del mes en cada navegador y avisa antes de pasarse.
- **PageSpeed**: gratis.
- **Claude**: opcional. Sin clave, plantillas.
- **Google Sheets**: gratis, con Apps Script.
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
