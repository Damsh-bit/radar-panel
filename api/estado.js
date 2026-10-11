// Qué claves están cargadas (sin revelarlas), los modelos de Claude y el cupo de Google usado.
// Países, zonas y rubros los importa el panel directamente de lib/config.js.
import { autorizar } from '../lib/auth.js';
import { PRECIOS, modeloEconomico, modeloPrincipal } from '../lib/claude.js';
import { db } from '../lib/db.js';
import { LIMITES, leerUso } from '../lib/uso.js';

// Supabase gratis: 500 MB de base. Con eso se ve cuánto queda (null si no hay base o no se pudo medir).
const LIMITE_BASE = 500 * 1024 * 1024;
async function espacioBase() {
  const sql = db();
  if (!sql) return null;
  try {
    const [r] = await sql`select pg_database_size(current_database())::bigint::text as bytes`;
    return { bytes: Number(r.bytes), limite: LIMITE_BASE };
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (!autorizar(req, res)) return;
  const [uso, base] = await Promise.all([leerUso(), espacioBase()]);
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
    uso,
    limites: LIMITES,
    base,
  });
}
