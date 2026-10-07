// Reporte en Google Sheets: reenvía negocios y actividad al Apps Script de la planilla (planilla/Codigo.gs).
import { autorizar, soloPost } from '../lib/auth.js';

export default async function handler(req, res) {
  if (!soloPost(req, res) || !autorizar(req, res)) return;
  const url = process.env.PLANILLA_URL;
  if (!url) return res.status(400).json({ error: 'Falta PLANILLA_URL en Vercel.' });
  const { leads = [], borrar = [], eventos = [] } = req.body || {};
  try {
    // Apps Script responde con una redirección: fetch la sigue con GET y trae el resultado.
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ leads, borrar, eventos }),
      redirect: 'follow',
      signal: AbortSignal.timeout(55000),
    });
    const texto = await r.text();
    let datos;
    try { datos = JSON.parse(texto); } catch {
      throw new Error(`La planilla respondió ${r.status} sin datos. Revisá que el Apps Script esté implementado como aplicación web con acceso "Cualquier usuario".`);
    }
    if (!datos.ok) throw new Error(`La planilla: ${datos.error}`);
    return res.json(datos);
  } catch (e) {
    return res.status(502).json({ error: e.name === 'TimeoutError' ? 'La planilla tardó demasiado en responder.' : e.message });
  }
}
