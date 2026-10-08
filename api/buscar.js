// Etapa 1: buscar negocios. El panel manda de a pocas búsquedas por llamada para no pasar el tiempo límite.
import { autorizar, soloPost } from '../lib/auth.js';
import { buscar } from '../lib/places.js';

export default async function handler(req, res) {
  if (!soloPost(req, res) || !autorizar(req, res)) return;
  if (!process.env.GOOGLE_MAPS_API_KEY) return res.status(400).json({ error: 'Falta GOOGLE_MAPS_API_KEY en Vercel. Mientras tanto podés importar un CSV.' });
  const { consultas = [], paginas = 1 } = req.body || {};
  const leads = [];
  const errores = [];
  const contador = { llamadas: 0 };
  let limite = false; // Google cortó por el límite diario: el panel deja de mandar búsquedas
  await Promise.all(consultas.slice(0, 6).map(async (c) => {
    try { leads.push(...await buscar(c, paginas, contador)); } catch (e) { errores.push(`${c.texto}: ${e.message}`); limite ||= Boolean(e.limite); }
  }));
  res.json({ leads, errores, llamadas: contador.llamadas, limite });
}
