// Etapa 1: buscar negocios. El panel manda de a pocas búsquedas por llamada para no pasar el tiempo límite.
// Antes de llamar a Google se mira el cupo compartido (lib/uso.js): lo que no entra no se busca.
import { autorizar, soloPost } from '../lib/auth.js';
import { buscar } from '../lib/places.js';
import { LIMITES, leerUso, sumarUso } from '../lib/uso.js';

export default async function handler(req, res) {
  if (!soloPost(req, res) || !autorizar(req, res)) return;
  if (!process.env.GOOGLE_MAPS_API_KEY) return res.status(400).json({ error: 'Falta GOOGLE_MAPS_API_KEY en Vercel. Mientras tanto podés importar un CSV.' });
  const { consultas = [], paginas: p = 1 } = req.body || {};
  const paginas = Math.min(Math.max(Number(p) || 1, 1), 3);
  const uso = await leerUso();
  const restan = uso ? Math.min(LIMITES.diario - uso.hoy, LIMITES.mes - uso.mes) : Infinity;
  const pedidas = consultas.slice(0, 6);
  const tanda = pedidas.slice(0, Math.max(0, Math.floor(restan / paginas)));
  const leads = [];
  const errores = [];
  const contador = { llamadas: 0 };
  // limite: no hay más cupo (el de la base o el que cortó Google): el panel deja de mandar búsquedas.
  let limite = tanda.length < pedidas.length;
  await Promise.all(tanda.map(async (c) => {
    try { leads.push(...await buscar(c, paginas, contador)); } catch (e) { errores.push(`${c.texto}: ${e.message}`); limite ||= Boolean(e.limite); }
  }));
  await sumarUso(contador.llamadas);
  res.json({ leads, errores, llamadas: contador.llamadas, limite, hechas: tanda.length,
    uso: uso ? { hoy: uso.hoy + contador.llamadas, mes: uso.mes + contador.llamadas } : null, limites: LIMITES });
}
