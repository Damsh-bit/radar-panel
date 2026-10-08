// Qué claves están cargadas (sin revelarlas), los modelos de Claude y el cupo de Google usado.
// Países, zonas y rubros los importa el panel directamente de lib/config.js.
import { autorizar } from '../lib/auth.js';
import { PRECIOS, modeloEconomico, modeloPrincipal } from '../lib/claude.js';
import { LIMITES, leerUso } from '../lib/uso.js';

export default async function handler(req, res) {
  if (!autorizar(req, res)) return;
  res.json({
    claves: {
      google: Boolean(process.env.GOOGLE_MAPS_API_KEY),
      pagespeed: Boolean(process.env.PAGESPEED_API_KEY || process.env.GOOGLE_MAPS_API_KEY),
      anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
      planilla: Boolean(process.env.PLANILLA_URL),
      base: Boolean(process.env.DATABASE_URL),
    },
    modelos: { principal: modeloPrincipal(), economico: modeloEconomico(), disponibles: Object.keys(PRECIOS), precios: PRECIOS },
    // Búsquedas de Google usadas hoy y este mes, entre todos (null si no hay base: se cuentan en el navegador).
    uso: await leerUso(),
    limites: LIMITES,
  });
}
