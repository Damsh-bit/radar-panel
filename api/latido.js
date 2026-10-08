// Latido diario (cron de Vercel, ver vercel.json): Supabase pausa las bases gratis que pasan una semana sin uso.
import { db } from '../lib/db.js';

export default async function handler(req, res) {
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'No autorizado.' });
  }
  const sql = db();
  if (!sql) return res.status(400).json({ error: 'Falta DATABASE_URL en Vercel.' });
  try {
    const [{ negocios }] = await sql`select count(*)::int as negocios from radar.leads where borrado is null`;
    if (process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY) {
      await fetch(`${process.env.SUPABASE_URL}/rest/v1/`, { headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY }, signal: AbortSignal.timeout(10000) }).catch(() => {});
    }
    return res.json({ ok: true, negocios });
  } catch (e) {
    return res.status(502).json({ error: `Base de datos: ${e.message}` });
  }
}
