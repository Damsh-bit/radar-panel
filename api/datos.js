// Datos compartidos: cada navegador baja de acá lo que cambió y sube sus cambios
// (negocios, actividad, batches y los ajustes de cada uno). Tablas en db/esquema.sql.
import { autorizar, soloPost } from '../lib/auth.js';
import { db } from '../lib/db.js';
import { estable, fusionarLead } from '../lib/fusion.js';

const POR_PAGINA = 300;
const MAX_BYTES = 3_000_000; // Vercel corta las respuestas de más de 4,5 MB
const MARGEN_SEG = 15; // al empezar cada vuelta se vuelve a pedir un poco hacia atrás, por si una escritura terminó tarde
// Las marcas viajan como texto (::text::timestamptz): si el driver las convierte en Date, pierden los microsegundos y el cursor
// vuelve a traer filas que ya mandó.

// Postgres no acepta el carácter nulo en jsonb y alguna web auditada puede traerlo en sus textos.
const sinNulos = (x) => JSON.parse(JSON.stringify(x, (k, v) => (typeof v === 'string' ? v.replaceAll('\0', '') : v)));

export default async function handler(req, res) {
  if (!soloPost(req, res) || !autorizar(req, res)) return;
  const sql = db();
  if (!sql) return res.status(400).json({ error: 'Falta DATABASE_URL en Vercel.' });
  const { accion } = req.body || {};
  try {
    if (accion === 'bajar') return res.json(await bajar(sql, req.body));
    if (accion === 'subir') return res.json(await subir(sql, sinNulos(req.body)));
    return res.status(400).json({ error: `Acción desconocida: ${accion}` });
  } catch (e) {
    return res.status(502).json({ error: `Base de datos: ${e.message}` });
  }
}

// Negocios en orden de modificación, por páginas. El cursor (marca, id) dice hasta dónde llegó cada navegador.
async function bajar(sql, { primera = false, marca = null, id = '', desde = null, quien = '' }) {
  const filas = await sql`
    select id, datos, actualizado::text as marca from radar.leads
    where (actualizado, id) > (coalesce(${marca}::text::timestamptz - make_interval(secs => ${primera ? MARGEN_SEG : 0}::int), '-infinity'), ${primera ? '' : id}::text)
    order by actualizado, id
    limit ${POR_PAGINA}::int`;
  const salida = [];
  let bytes = 0;
  for (const f of filas) {
    bytes += f.datos ? JSON.stringify(f.datos).length : 50;
    if (salida.length && bytes > MAX_BYTES) break;
    salida.push(f);
  }
  const ultima = salida.at(-1);
  const r = {
    leads: salida.filter((f) => f.datos).map((f) => f.datos),
    borrados: salida.filter((f) => !f.datos).map((f) => f.id),
    cursor: ultima ? { marca: ultima.marca, id: ultima.id } : { marca, id },
    mas: filas.length === POR_PAGINA || salida.length < filas.length,
  };
  if (!primera) return r;

  // En la primera página de cada vuelta también va lo chico: actividad, batches, ajustes y quiénes usan el panel.
  const [[{ ahora }], eventos, batches, ajustes, usuarios] = await Promise.all([
    sql`select now()::text as ahora`,
    desde
      ? sql`select fecha, quien, texto from radar.eventos where creado > ${desde}::text::timestamptz - make_interval(secs => ${MARGEN_SEG}::int) order by creado desc limit 300`
      : sql`select fecha, quien, texto from radar.eventos order by fecha desc limit 300`,
    desde
      ? sql`select datos from radar.batches where actualizado > ${desde}::text::timestamptz - make_interval(secs => ${MARGEN_SEG}::int)`
      : sql`select datos from radar.batches`,
    quien ? sql`select datos from radar.ajustes where quien = ${quien}` : [],
    sql`select quien from radar.ajustes order by quien`,
  ]);
  return {
    ...r,
    ahora,
    eventos,
    batches: batches.map((b) => b.datos),
    ajustes: ajustes[0]?.datos || null,
    usuarios: usuarios.map((u) => u.quien),
  };
}

// Guarda los cambios de un navegador. Cada negocio se junta con lo que ya hay en la base (lib/fusion.js) y,
// si el resultado no es lo que mandó el navegador, se lo devuelve para que se ponga al día.
async function subir(sql, { quien = '', leads = [], borrar = [], batches = [], eventos = [], ajustes = null }) {
  quien = String(quien || '').slice(0, 80);
  leads = leads.filter((l) => l && typeof l.id === 'string' && l.id);
  borrar = borrar.filter((id) => typeof id === 'string' && id);
  batches = batches.filter((b) => b && typeof b.id === 'string' && b.id);
  eventos = eventos.filter((x) => x && x.fecha && x.texto);
  return sql.begin(async (tx) => {
    const devueltos = [];
    const borrados = [];
    if (leads.length) {
      const previos = new Map((await tx`
        select id, datos, borrado from radar.leads where id in ${tx(leads.map((l) => l.id))} for update`).map((p) => [p.id, p]));
      const filas = [];
      for (const l of leads) {
        const p = previos.get(l.id);
        // Lo borró el otro: no revive salvo que sea un alta nueva (lo volvieron a encontrar después de borrarlo).
        if (p?.borrado && !(new Date(l.creado || 0) > p.borrado)) { borrados.push(l.id); continue; }
        const datos = fusionarLead(p?.datos, l);
        filas.push({ id: l.id, datos });
        if (estable(datos) !== estable(l)) devueltos.push(datos);
      }
      if (filas.length) {
        await tx`
          insert into radar.leads (id, datos, quien)
          select x->>'id', x->'datos', ${quien} from jsonb_array_elements(${tx.json(filas)}) x
          on conflict (id) do update set datos = excluded.datos, quien = excluded.quien, actualizado = now(), borrado = null`;
      }
    }
    if (borrar.length) {
      await tx`update radar.leads set datos = null, borrado = now(), actualizado = now(), quien = ${quien} where id in ${tx(borrar)}`;
    }
    if (eventos.length) {
      await tx`
        insert into radar.eventos (fecha, quien, texto)
        select (x->>'fecha')::timestamptz, x->>'quien', x->>'texto' from jsonb_array_elements(${tx.json(eventos)}) x
        on conflict (fecha, texto) do nothing`;
    }
    if (batches.length) {
      await tx`
        insert into radar.batches (id, datos)
        select x->>'id', x from jsonb_array_elements(${tx.json(batches)}) x
        on conflict (id) do update set datos = excluded.datos, actualizado = now()`;
    }
    if (ajustes && quien) {
      await tx`
        insert into radar.ajustes (quien, datos) values (${quien}, ${tx.json(ajustes)})
        on conflict (quien) do update set datos = excluded.datos, actualizado = now()`;
    }
    return { leads: devueltos, borrados };
  });
}
