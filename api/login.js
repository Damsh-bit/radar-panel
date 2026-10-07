import { claveValida, soloPost } from '../lib/auth.js';

export default async function handler(req, res) {
  if (!soloPost(req, res)) return;
  if (!process.env.PANEL_PASSWORD) return res.status(500).json({ error: 'Falta configurar PANEL_PASSWORD en Vercel.' });
  if (!claveValida(req.body?.clave)) return res.status(401).json({ error: 'Contraseña incorrecta.' });
  res.json({ ok: true });
}
