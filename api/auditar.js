// Etapa 2: auditar webs. De a 8 por llamada (3 si incluye PageSpeed, que es lento).
import { autorizar, soloPost } from '../lib/auth.js';
import { auditarLead } from '../lib/auditar.js';

export default async function handler(req, res) {
  if (!soloPost(req, res) || !autorizar(req, res)) return;
  const { leads = [], psi = false } = req.body || {};
  const tanda = leads.slice(0, psi ? 3 : 10);
  const resultados = {};
  await Promise.all(tanda.map(async (lead) => { resultados[lead.id] = await auditarLead(lead, { psi }); }));
  res.json({ resultados });
}
