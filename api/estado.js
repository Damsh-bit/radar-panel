// Qué claves están cargadas (sin revelarlas) y la configuración de nichos y zonas.
import { autorizar } from '../lib/auth.js';
import { NICHOS, ZONAS } from '../lib/config.js';
import { PRECIOS, modeloEconomico, modeloPrincipal } from '../lib/claude.js';

export default async function handler(req, res) {
  if (!autorizar(req, res)) return;
  const nichos = Object.fromEntries(Object.entries(NICHOS).map(([k, n]) => [k, { nombre: n.nombre, zonas: n.zonas, busquedas: n.busquedas, oferta: n.oferta }]));
  res.json({
    claves: {
      google: Boolean(process.env.GOOGLE_MAPS_API_KEY),
      pagespeed: Boolean(process.env.PAGESPEED_API_KEY || process.env.GOOGLE_MAPS_API_KEY),
      anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
      planilla: Boolean(process.env.PLANILLA_URL),
      base: Boolean(process.env.DATABASE_URL),
    },
    modelos: { principal: modeloPrincipal(), economico: modeloEconomico(), disponibles: Object.keys(PRECIOS), precios: PRECIOS },
    nichos,
    zonas: ZONAS,
  });
}
