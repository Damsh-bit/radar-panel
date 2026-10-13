// Plantillas de demo por rubro (pantalla Plantillas del panel). Tabla radar.plantillas (db/esquema.sql).
// GET ?id=: la página de una plantilla, sin contraseña, para la demo (d/index.html): las demos son públicas.
// Las eliminadas siguen respondiendo, así no se rompen las demos que ya se mandaron.
// GET sin id: la vitrina de Maná (el sitio del estudio), las plantillas activas agrupadas por rubro. Con ?id=…&vitrina
// la página responde solo si la plantilla sigue activa. Las dos se piden desde otro dominio (CORS abierto).
import { randomBytes } from 'node:crypto';
import { autorizar, soloPost } from '../lib/auth.js';
import { UA, decodificar } from '../lib/auditar.js';
import { CATEGORIAS, NICHOS, PAISES } from '../lib/config.js';
import { db } from '../lib/db.js';

const MAX_HTML = 3_000_000; // Vercel corta los pedidos de más de 4,5 MB
const ID = /^[a-z0-9-]{4,40}$/;
const TODOS = '*'; // en categorias: la plantilla sirve para cualquier rubro que no tenga una propia

class ErrorUsuario extends Error {}
const texto = (x, largo) => String(x ?? '').trim().slice(0, largo);
const lista = (x, max) => (Array.isArray(x) ? [...new Set(x.map((v) => texto(v, 500)).filter(Boolean))].slice(0, max) : []);
const plana = (f) => ({ ...f.datos, id: f.id, actualizado: f.actualizado, quien: f.quien });
// Tipos de negocio dentro de cada rubro (enfoques en lib/config.js), más "general": los que no muestran ninguno.
const ENFOQUES = new Set(['general', ...Object.values(NICHOS).flatMap((n) => Object.keys(n.enfoques || {}))]);

export default async function handler(req, res) {
  const sql = db();
  if (req.method === 'GET') return publica(sql, req, res);
  if (!soloPost(req, res) || !autorizar(req, res)) return;
  if (!sql) return res.status(400).json({ error: 'Las plantillas se guardan en la base de datos compartida y falta DATABASE_URL en Vercel.' });
  const { accion } = req.body || {};
  try {
    if (accion === 'listar') return res.json(await listar(sql));
    if (accion === 'leer') return res.json(await leer(sql, req.body));
    if (accion === 'guardar') return res.json(await guardar(sql, req.body));
    if (accion === 'borrar') return res.json(await borrar(sql, req.body));
    if (accion === 'traer') return res.json(await traer(req.body));
    return res.status(400).json({ error: `Acción desconocida: ${accion}` });
  } catch (e) {
    if (e instanceof ErrorUsuario) return res.status(400).json({ error: e.message });
    return res.status(502).json({ error: `Plantillas: ${e.message}` });
  }
}

async function publica(sql, req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const id = String(req.query?.id || '');
  if (!id) return vitrina(sql, res);
  const soloActivas = 'vitrina' in (req.query || {});
  try {
    const [p] = sql && ID.test(id) ? await sql`
      select html, datos->'ejemplo' as ejemplo, (datos->>'activa')::boolean is not false and borrado is null as activa
      from radar.plantillas where id = ${id}` : [];
    if (!p || (soloActivas && !p.activa)) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).json({ error: 'No existe esa plantilla.' }); }
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=86400');
    return res.json({ html: p.html, ejemplo: p.ejemplo || {} });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: e.message });
  }
}

// Vitrina: solo lo que se puede mostrar a un cliente (sin notas, referencias, origen ni quién la cargó). Un rubro tiene
// las plantillas que lo nombran y, después, las de su categoría, igual que al elegir la demo de un negocio. Las de
// "cualquier rubro" no salen: son la demo genérica. Cada rubro aparece apenas tiene una plantilla activa.
async function vitrina(sql, res) {
  try {
    if (!sql) throw new Error('Falta DATABASE_URL en Vercel.');
    const filas = await sql`
      select id, datos, creado, actualizado from radar.plantillas
      where borrado is null and (datos->>'activa')::boolean is not false order by creado, id`;
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=86400');
    return res.json(armarVitrina(filas));
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: e.message });
  }
}

const HEX = /^#[0-9a-f]{6}$/i;
const corto = (t) => String(t || '').split(/:|\s\(/)[0].trim(); // "Interiorismo y reformas (cocinas…)" → "Interiorismo y reformas"
const lema = (resumen) => String(resumen?.titulo || '').split('|').slice(1).join('|').replace(/\{\{[^}]*\}\}/g, '').trim();

function armarVitrina(filas) {
  const plantillas = filas.map(({ id, datos: p, creado, actualizado }) => {
    const rubros = (p.rubros || []).filter((k) => NICHOS[k]);
    const enfoques = [];
    for (const r of rubros) {
      for (const e of p.enfoques || []) {
        const nombre = corto(NICHOS[r].enfoques?.[e]?.nombre);
        if (nombre && !enfoques.some((x) => x.clave === e)) enfoques.push({ rubro: r, clave: e, nombre });
      }
    }
    const colores = (p.resumen?.colores || []).filter((c) => HEX.test(c)).slice(0, 6);
    return {
      id, nombre: p.nombre || '', lema: lema(p.resumen), idioma: p.idioma === 'en' ? 'en' : 'es', paises: p.paises || [],
      rubros, categorias: (p.categorias || []).filter((k) => CATEGORIAS[k]), enfoques,
      color: HEX.test(p.ejemplo?.color || '') ? p.ejemplo.color : colores[0] || '', colores, creado, actualizado,
    };
  });
  const rubros = [];
  for (const [clave, n] of Object.entries(NICHOS)) {
    const propias = plantillas.filter((p) => p.rubros.includes(clave));
    const deCategoria = plantillas.filter((p) => !p.rubros.includes(clave) && p.categorias.includes(n.cat));
    const ids = [...propias, ...deCategoria].map((p) => p.id);
    if (ids.length) rubros.push({ clave, nombre: n.nombre, categoria: n.cat, plantillas: ids });
  }
  const usadas = new Set(rubros.flatMap((r) => r.plantillas));
  const categorias = Object.entries(CATEGORIAS).filter(([k]) => rubros.some((r) => r.categoria === k)).map(([clave, nombre]) => ({ clave, nombre }));
  const lista = plantillas.filter((p) => usadas.has(p.id));
  const actualizado = lista.reduce((max, p) => (new Date(p.actualizado) > new Date(max) ? p.actualizado : max), lista[0]?.actualizado || null);
  return { actualizado, categorias, rubros, plantillas: lista };
}

async function listar(sql) {
  const filas = await sql`
    select id, datos, actualizado, quien from radar.plantillas where borrado is null order by actualizado desc`;
  return { plantillas: filas.map(plana) };
}

async function leer(sql, { id }) {
  const [f] = ID.test(id || '') ? await sql`
    select id, datos, html, actualizado, quien from radar.plantillas where id = ${id}` : [];
  if (!f) throw new ErrorUsuario('Esa plantilla ya no existe.');
  return { plantilla: { ...plana(f), html: f.html } };
}

// Solo se guarda lo conocido: rubros y países del catálogo, colores en hex y links http.
function limpiar(p, html) {
  const ej = p.ejemplo || {};
  const color = /^#[0-9a-f]{6}$/i.test(ej.color || '') ? ej.color.toLowerCase() : '';
  return {
    nombre: texto(p.nombre, 120),
    idioma: p.idioma === 'en' ? 'en' : 'es',
    rubros: lista(p.rubros, 100).filter((k) => NICHOS[k]),
    categorias: lista(p.categorias, 20).filter((k) => CATEGORIAS[k] || k === TODOS),
    paises: lista(p.paises, 10).filter((k) => PAISES[k]),
    enfoques: lista(p.enfoques, 10).filter((k) => ENFOQUES.has(k)),
    activa: p.activa !== false,
    ejemplo: { nombre: texto(ej.nombre, 200), ciudad: texto(ej.ciudad, 200), direccion: texto(ej.direccion, 200), telefono: texto(ej.telefono, 60), color, fijo: Boolean(ej.fijo) },
    referencias: lista(p.referencias, 20).filter((u) => /^https?:\/\//i.test(u)),
    notas: texto(p.notas, 4000),
    origen: /^https?:\/\//i.test(p.origen || '') ? texto(p.origen, 500) : '',
    resumen: p.resumen && typeof p.resumen === 'object' && JSON.stringify(p.resumen).length < 4000 ? p.resumen : null,
    bytes: html ? Buffer.byteLength(html) : Math.max(0, Number(p.bytes) || 0),
  };
}

// Sin html (solo se cambiaron los datos) queda la página que ya estaba.
async function guardar(sql, { plantilla: p = {}, quien = '' }) {
  const html = typeof p.html === 'string' && p.html.trim() ? p.html : '';
  if (html.length > MAX_HTML) throw new ErrorUsuario(`La página pesa ${(html.length / 1e6).toFixed(1)} MB y el máximo es 3 MB. Casi siempre son imágenes pegadas adentro: usá links a las imágenes.`);
  const datos = limpiar(p, html);
  if (!datos.nombre) throw new ErrorUsuario('Ponele un nombre a la plantilla.');
  if (!datos.rubros.length && !datos.categorias.length) throw new ErrorUsuario('Elegí al menos un rubro o una categoría.');
  quien = texto(quien, 80);
  const id = ID.test(p.id || '') ? p.id : `pl-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`;
  let filas;
  if (html) {
    filas = await sql`
      insert into radar.plantillas (id, datos, html, quien) values (${id}, ${sql.json(datos)}, ${html}, ${quien})
      on conflict (id) do update set datos = excluded.datos, html = excluded.html, quien = excluded.quien, actualizado = now(), borrado = null
      returning id, datos, actualizado, quien`;
  } else {
    filas = await sql`
      update radar.plantillas set datos = ${sql.json(datos)}, quien = ${quien}, actualizado = now(), borrado = null where id = ${id}
      returning id, datos, actualizado, quien`;
    if (!filas.length) throw new ErrorUsuario('Falta la página: subí un archivo HTML, pegá el código o traela de un link.');
  }
  return { plantilla: plana(filas[0]) };
}

async function borrar(sql, { id, quien = '' }) {
  if (!ID.test(id || '')) throw new ErrorUsuario('Falta la plantilla.');
  await sql`update radar.plantillas set borrado = now(), quien = ${texto(quien, 80)} where id = ${id}`;
  return { ok: true };
}

// Copia de una página publicada en otro lado (el panel le agrega <base> para que sus imágenes y estilos sigan cargando).
async function traer({ url }) {
  let u;
  try { u = new URL(texto(url, 2000)); } catch { throw new ErrorUsuario('El link no es válido. Copialo entero, con https://'); }
  if (!/^https?:$/.test(u.protocol)) throw new ErrorUsuario('El link tiene que empezar con https://');
  let r;
  try {
    r = await fetch(u, { headers: { 'User-Agent': UA, accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
  } catch {
    throw new ErrorUsuario('No se pudo abrir esa página. ¿Está publicada y el link es correcto?');
  }
  if (!r.ok) throw new ErrorUsuario(`La página respondió con un error (${r.status}). Si es privada o pide contraseña, no se puede traer: exportala como archivo HTML.`);
  const tipo = r.headers.get('content-type') || '';
  if (!/html/i.test(tipo)) throw new ErrorUsuario('Ese link no es una página web.');
  const buffer = await r.arrayBuffer();
  if (buffer.byteLength > MAX_HTML) throw new ErrorUsuario('La página pesa más de 3 MB.');
  return { html: decodificar(buffer, tipo, MAX_HTML), url: r.url };
}
