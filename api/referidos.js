// Referidos de Maná: el formulario "Hablemos" del sitio del estudio (Damsh-bit/mana) manda acá cada consulta y queda como
// un negocio más en radar.leads, con fuente 'mana' y lo que contó en `referido` (las claves de lib/referidos.js). El panel
// lo trae con la sincronización de siempre y lo muestra en la pestaña "Referidos de Maná" de Seguimiento y en Hoy.
// Es público (sin contraseña) y con CORS solo para el sitio de Maná: por eso valida todo, guarda solo lo conocido,
// descarta lo que parece un robot (campo trampa y envíos de menos de 4 segundos) y limita los envíos por IP.
import { createHash, randomBytes } from 'node:crypto';
import { NICHOS, OTRO, PAISES } from '../lib/config.js';
import { db } from '../lib/db.js';
import { CONTENIDOS, FUENTE, FUNCIONES, OBJETIVOS, PLAZOS, PREFERENCIAS, PRESUPUESTOS, PROYECTOS } from '../lib/referidos.js';

// El sitio publicado, sus vistas previas de Vercel y el servidor local. Un dominio propio va en MANA_ORIGENES (separados por coma).
const ORIGENES = [
  /^https:\/\/mana-sigma-sandy\.vercel\.app$/,
  /^https:\/\/mana-[a-z0-9-]+-damiancoroneldev-3145s-projects\.vercel\.app$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];
const POR_IP_10_MIN = 3;
const POR_IP_DIA = 8;
const POR_DIA = 150; // entre todos: un tope por si alguien insiste desde muchas IP
const MIN_MS = 4000; // nadie completa cinco pasos en menos de 4 segundos

class ErrorUsuario extends Error {}
const texto = (x, largo) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, largo);
const parrafo = (x, largo) => String(x ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, largo);
const clave = (x, opciones) => (Object.hasOwn(opciones, x) ? x : '');
const claves = (x, opciones, max = 12) => (Array.isArray(x) ? [...new Set(x.filter((k) => Object.hasOwn(opciones, k)))].slice(0, max) : []);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function permitido(origen) {
  const extra = String(process.env.MANA_ORIGENES || '').split(',').map((o) => o.trim()).filter(Boolean);
  return Boolean(origen) && (ORIGENES.some((r) => r.test(origen)) || extra.includes(origen));
}

export default async function handler(req, res) {
  const origen = req.headers.origin || '';
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  if (permitido(origen)) {
    res.setHeader('Access-Control-Allow-Origin', origen);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'content-type');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  if (req.method === 'OPTIONS') return res.status(permitido(origen) ? 204 : 403).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Usá POST.' });
  if (!permitido(origen)) return res.status(403).json({ error: 'Este formulario es solo para el sitio de Maná.' });
  const sql = db();
  if (!sql) return res.status(503).json({ error: 'No pudimos guardar tu consulta. Probá de nuevo en un rato.' });
  const cuerpo = typeof req.body === 'object' && req.body ? req.body : {};
  // Un robot: se le responde que salió bien y no se guarda nada.
  if (cuerpo.web_alternativa || !(Number(cuerpo.ms) >= MIN_MS)) return res.json({ ok: true, id: `mana-${randomBytes(4).toString('hex')}` });
  try {
    const lead = armar(cuerpo, huellaIp(req));
    await controlarCupo(sql, lead.referido.huella);
    await sql`insert into radar.leads (id, datos, quien) values (${lead.id}, ${sql.json(lead)}, 'Maná')`;
    await sql`
      insert into radar.eventos (fecha, quien, texto) values (${lead.creado}, 'Maná', ${`Referido de Maná: ${lead.nombre} (${PROYECTOS[lead.referido.proyecto]})`})
      on conflict (fecha, texto) do nothing`;
    return res.json({ ok: true, id: lead.id });
  } catch (e) {
    if (e instanceof ErrorUsuario) return res.status(400).json({ error: e.message });
    return res.status(502).json({ error: 'No pudimos guardar tu consulta. Probá de nuevo en un rato.' });
  }
}

// La IP no se guarda: solo su huella, para contar los envíos.
function huellaIp(req) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || '';
  return createHash('sha256').update(`mana|${ip}`).digest('hex').slice(0, 16);
}

async function controlarCupo(sql, huella) {
  const [c] = await sql`
    select count(*) filter (where datos->'referido'->>'huella' = ${huella} and (datos->>'creado')::timestamptz > now() - interval '10 minutes')::int as recientes,
           count(*) filter (where datos->'referido'->>'huella' = ${huella})::int as ip,
           count(*)::int as total
    from radar.leads
    where datos->>'fuente' = ${FUENTE} and (datos->>'creado')::timestamptz > now() - interval '1 day'`;
  if (c.recientes >= POR_IP_10_MIN || c.ip >= POR_IP_DIA || c.total >= POR_DIA) {
    throw new ErrorUsuario('Ya recibimos varias consultas desde tu conexión. Esperá unos minutos y volvé a probar.');
  }
}

// El teléfono como lo escribió y en formato internacional (en Argentina, con el 9 de los celulares, como lo espera el
// panel para armar el link de WhatsApp). Con + adelante, ya trae su país.
function telefonos(pais, crudo) {
  const tel = texto(crudo, 40);
  const d = tel.replace(/\D/g, '');
  if (d.length < 6) return { telefono: '', telefono_intl: '' };
  if (tel.startsWith('+')) return { telefono: tel, telefono_intl: `+${d}` };
  const P = PAISES[pais];
  if (!P) return { telefono: tel, telefono_intl: '' };
  let n = d.replace(/^0+/, '');
  if (n.startsWith(P.prefijo) && n.length > P.largo) n = n.slice(P.prefijo.length);
  if (pais !== 'AR') return { telefono: tel, telefono_intl: `+${P.prefijo} ${n}` };
  n = n.replace(/^9(?=\d{10}$)/, '');
  // 011 15 5555-5555 → 11 5555-5555: el 15 de los celulares va después de la característica (de 2 a 4 cifras).
  const m = n.length === 12 && n.match(/^(\d{2,4}?)15(\d{6,8})$/);
  if (m && m[1].length + m[2].length === 10) n = m[1] + m[2];
  return { telefono: tel, telefono_intl: n.length === 10 ? `+54 9 ${n}` : `+54 ${n}` };
}

function web(x) {
  const t = texto(x, 300);
  if (!t) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : '';
  } catch { return ''; }
}

function rubro(r) {
  r = r && typeof r === 'object' ? r : {};
  if (Object.hasOwn(NICHOS, r.clave)) return r.clave;
  const t = texto(r.texto, 80).toLowerCase();
  return t ? `${OTRO}${t}` : '';
}

function armar(b, huella) {
  const proyecto = clave(b.proyecto, PROYECTOS);
  if (!proyecto) throw new ErrorUsuario('Contanos qué tipo de proyecto tenés en mente.');
  const contacto = texto(b.nombre, 80);
  if (contacto.length < 2) throw new ErrorUsuario('Falta tu nombre.');
  const email = texto(b.email, 120).toLowerCase();
  if (email && !EMAIL.test(email)) throw new ErrorUsuario('El email no parece válido.');
  const pais = Object.hasOwn(PAISES, b.pais) ? b.pais : '';
  const tel = telefonos(pais, b.telefono);
  if (!email && !tel.telefono) throw new ErrorUsuario('Dejanos un email o un teléfono para responderte.');
  const preferencia = clave(b.preferencia, PREFERENCIAS) || (tel.telefono ? 'whatsapp' : 'email');
  if (preferencia === 'email' && !email) throw new ErrorUsuario('Elegiste que te escribamos por email: falta tu email.');
  if (preferencia !== 'email' && !tel.telefono) throw new ErrorUsuario('Para hablar por WhatsApp o por teléfono, falta tu número.');
  // Sin el consentimiento de la Ley 25.326 (la casilla de la política de privacidad del formulario) no se guarda nada.
  if (b.privacidad?.acepta !== true) throw new ErrorUsuario('Para enviar la consulta, aceptá la política de privacidad.');
  const empresa = texto(b.empresa, 120);
  const creado = new Date().toISOString();
  return {
    id: `mana-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`,
    nombre: empresa || contacto,
    nicho: rubro(b.rubro),
    localidad: texto(b.ciudad, 120),
    ...(pais ? { pais } : {}),
    idioma: 'es',
    ...tel,
    email,
    web: b.tiene_web === false ? '' : web(b.web),
    fuente: FUENTE,
    creado,
    encontrado_por: 'Maná',
    auditoria: null,
    analisis: null,
    pipeline: { etapa: 'nuevo', intentos: 0, proximo: null, notas: [], responsable: null, actualizado: creado },
    referido: {
      recibido: creado,
      contacto,
      empresa,
      proyecto,
      objetivo: clave(b.objetivo, OBJETIVOS),
      funciones: claves(b.funciones, FUNCIONES),
      contenido: claves(b.contenido, CONTENIDOS),
      presupuesto: clave(b.presupuesto, PRESUPUESTOS),
      plazo: clave(b.plazo, PLAZOS),
      preferencia,
      tiene_web: b.tiene_web === true ? true : b.tiene_web === false ? false : null,
      pais_otro: pais ? '' : texto(b.pais_otro, 60),
      mensaje: parrafo(b.mensaje, 2000),
      // Desde dónde escribió: la página del sitio y, si venía de un link para un cliente, su rubro y el diseño que miraba.
      pagina: texto(b.pagina, 200),
      plantilla: /^[a-z0-9-]{4,40}$/.test(b.plantilla || '') ? b.plantilla : '',
      para: texto(b.para, 120),
      huella,
      // La prueba del consentimiento: qué versión de la política de privacidad de Maná aceptó y cuándo.
      consentimiento: { version: texto(b.privacidad.version, 20), fecha: creado },
    },
  };
}
