// Etapa 3: análisis con Claude (directo o batch). Sin ANTHROPIC_API_KEY usa plantillas.
import { autorizar, soloPost } from '../lib/auth.js';
import { analizarDirecto, enviarBatch, estadoBatch, resultadosBatch } from '../lib/claude.js';
import { plantilla } from '../lib/plantillas.js';

export default async function handler(req, res) {
  if (!soloPost(req, res) || !autorizar(req, res)) return;
  const { accion = 'directo', leads = [], ajustes = {}, modelo, id, leadsPorCustomId } = req.body || {};
  const conIA = Boolean(process.env.ANTHROPIC_API_KEY);
  try {
    if (accion === 'directo') {
      const resultados = {};
      const errores = [];
      await Promise.all(leads.slice(0, 3).map(async (lead) => {
        if (!conIA) { resultados[lead.id] = plantilla(lead, ajustes); return; }
        try { resultados[lead.id] = await analizarDirecto(lead, ajustes, modelo); } catch (e) {
          errores.push(`${lead.nombre}: ${e.message}`);
          resultados[lead.id] = { ...plantilla(lead, ajustes), error: 'ia' };
        }
      }));
      return res.json({ resultados, errores, conIA });
    }
    if (!conIA) return res.status(400).json({ error: 'El modo batch necesita ANTHROPIC_API_KEY en Vercel.' });
    if (accion === 'batch-enviar') return res.json(await enviarBatch(leads.slice(0, 500), ajustes, modelo));
    if (accion === 'batch-estado') return res.json(await estadoBatch(id));
    if (accion === 'batch-resultados') return res.json(await resultadosBatch(id, leadsPorCustomId || {}, ajustes));
    return res.status(400).json({ error: `Acción desconocida: ${accion}` });
  } catch (e) {
    return res.status(502).json({ error: e.message });
  }
}
