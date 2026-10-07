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

Rubros, zonas y precios de cada oferta: `lib/config.js`.

## Stack

HTML + JavaScript sin framework ni dependencias. Funciones serverless de Vercel en `api/` (Node 24).
Los datos de los leads viven en el navegador (IndexedDB) y se comparten exportando e importando.

## Variables de entorno

Ver [.env.example](.env.example). Las obligatorias son `PANEL_PASSWORD`, `GOOGLE_MAPS_API_KEY` y `ANTHROPIC_API_KEY`.

## Deploy

El proyecto de Vercel está conectado a [Damsh-bit/radar-panel](https://github.com/Damsh-bit/radar-panel):
cada push a `main` publica en producción y cada push a otra rama genera un deploy de vista previa.
