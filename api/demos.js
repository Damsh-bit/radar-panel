// Links cortos de las demos: /d/<nombre>-<id>. El panel guarda acá lo que antes viajaba comprimido en el link (datosDemo
// en app.js) y la demo (d/index.html) lo baja con GET ?id=, sin contraseña: las demos son públicas. El id sale del
// contenido (idDemo en lib/fusion.js), así guardar dos veces lo mismo no duplica nada y un link ya mandado no cambia nunca.
// La demo avisa cuando la abre el negocio (accion 'vista'), y el panel lo muestra para saber a quién llamar primero.
import { autorizar, soloPost } from '../lib/auth.js';
import { db } from '../lib/db.js';
import { idDemo } from '../lib/fusion.js';

const ID = /^[0-9a-z]{11}$/;
const MAX_DEMOS = 60;
const MAX_BYTES = 6000; // los datos de una demo pesan 1 o 2 KB

export default async function handler(req, res) {
  const sql = db();
  if (req.method === 'GET') return publica(sql, req, res);
  if (!soloPost(req, res)) return;
  const { accion } = req.body || {};
  if (accion === 'vista') return vista(sql, req.body, res);
  if (!autorizar(req, res)) return;
  if (!sql) return res.status(400).json({ error: 'Los links cortos se guardan en la base de datos y falta DATABASE_URL en Vercel.' });
  try {
    if (accion === 'guardar') return res.json(await guardar(sql, req.body));
    if (accion === 'vistas') return res.json(await vistas(sql));
    return res.status(400).json({ error: `Acción desconocida: ${accion}` });
  } catch (e) {
    return res.status(502).json({ error: `Demos: ${e.message}` });
  }
}

async function publica(sql, req, res) {
  const id = String(req.query?.id || '');
  try {
    const [d] = sql && ID.test(id) ? await sql`select datos from radar.demos where id = ${id}` : [];
    if (!d) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).json({ error: 'No existe esa demo.' }); }
    // El contenido de un id no cambia nunca.
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable');
    return res.json({ datos: d.datos });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: e.message });
  }
}

// Solo se guardan las demos cuyo id coincide con su contenido.
async function guardar(sql, { demos = [], quien = '' }) {
  const candidatas = (Array.isArray(demos) ? demos : []).slice(0, MAX_DEMOS)
    .filter((d) => d && ID.test(d.id || '') && d.datos && typeof d.datos === 'object' && JSON.stringify(d.datos).length <= MAX_BYTES);
  const ids = await Promise.all(candidatas.map((d) => idDemo(d.datos)));
  const filas = candidatas.filter((d, i) => ids[i] === d.id).map((d) => ({ id: d.id, lead: String(d.lead || '').slice(0, 200), datos: d.datos }));
  if (filas.length) {
    await sql`
      insert into radar.demos (id, lead, datos, quien)
      select x->>'id', x->>'lead', x->'datos', ${String(quien || '').slice(0, 80)}
      from jsonb_array_elements(${sql.json(filas)}) as x
      on conflict (id) do nothing`;
  }
  return { guardadas: filas.map((d) => d.id) };
}

// Cuántas veces abrió cada negocio su demo (las de las vistas previas del panel no cuentan).
async function vistas(sql) {
  const filas = await sql`
    select lead, sum(vistas)::int as vistas, min(primera_vista) as primera, max(ultima_vista) as ultima
    from radar.demos where vistas > 0 group by lead`;
  const iso = (x) => (x ? new Date(x).toISOString() : null);
  return { vistas: Object.fromEntries(filas.map((f) => [f.lead, { vistas: f.vistas, primera: iso(f.primera), ultima: iso(f.ultima) }])) };
}

async function vista(sql, { id }, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!sql || !ID.test(id || '')) return res.status(204).end();
  try {
    await sql`
      update radar.demos set vistas = vistas + 1, primera_vista = coalesce(primera_vista, now()), ultima_vista = now()
      where id = ${id}`;
  } catch { /* contar la visita no puede romper la demo */ }
  return res.status(204).end();
}
