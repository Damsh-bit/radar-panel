// Radar: panel de prospección. Los datos viven en la base compartida (api/datos.js) y cada navegador guarda una copia
// en IndexedDB para abrir rápido. Sin base configurada, todo queda en el navegador y se comparte exportando/importando.
import { estable, fusionarLead, idDemo } from '/lib/fusion.js';
import { CATEGORIAS, NICHOS, OTRO, PAISES, ZONAS, busquedasDe, enfoqueDe, idiomaDe, nombreEnfoque, nombreRubro, paisDe, temaDe, textoBusqueda, zonasDelRubro } from '/lib/config.js';
import { asuntoEmail, contenidoDemo, seguimiento } from '/lib/plantillas.js';
import { hexNormal } from '/lib/colores.js';
import { CAMPOS, EJEMPLOS, adaptarPlantilla, analizarPlantilla } from '/lib/demo.js';
import { instruccionesPlantilla } from '/lib/instrucciones.js';
import { CONTENIDOS, FUNCIONES, OBJETIVOS, PLAZOS, PREFERENCIAS, PRESUPUESTOS, PROYECTOS, esReferido } from '/lib/referidos.js';
import { iniciarTour, tourActivo } from '/tour.js';

/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n, d = 0) => Number(n || 0).toLocaleString('es-AR', { maximumFractionDigits: d, minimumFractionDigits: d });
const ahora = () => new Date().toISOString();
const fechaLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoy = () => fechaLocal();
const enDias = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return fechaLocal(d); };
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
const slug = (t) => String(t || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 48) || 'demo';
const huella = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
function haceCuanto(iso) {
  if (!iso) return '';
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (min < 1) return 'reci\u00e9n';
  if (min < 60) return `hace ${min} min`;
  if (min < 24 * 60) return `hace ${Math.round(min / 60)} h`;
  return new Date(iso).toLocaleDateString('es-AR');
}

function aviso(texto) {
  const el = $('#aviso');
  el.textContent = texto;
  el.classList.add('visible');
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => el.classList.remove('visible'), 2800);
}

/* ---------- almacenamiento local (IndexedDB) ---------- */
const idb = {
  abrir() {
    return this.db ??= new Promise((ok, mal) => {
      const r = indexedDB.open('radar', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => mal(r.error);
    });
  },
  async leer(clave) {
    const db = await this.abrir();
    return new Promise((ok, mal) => { const r = db.transaction('kv').objectStore('kv').get(clave); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
  },
  async escribir(clave, valor) {
    const db = await this.abrir();
    return new Promise((ok, mal) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(valor, clave); t.oncomplete = ok; t.onerror = () => mal(t.error); });
  },
};

const estadoInicial = () => ({
  version: 1, leads: {}, batches: [], eventos: [],
  ajustes: { quien: '', firma: '', marca: '', firma_web: '', umbral: 45, tamano_lote: 30 },
});
let E = estadoInicial();
let CONF = null;
function guardar() {
  guardarLocal();
  programarPlanilla();
  programarSync();
  programarNav();
}
function guardarLocal() {
  clearTimeout(guardarLocal.t);
  guardarLocal.t = setTimeout(() => idb.escribir('estado', E).catch(() => aviso('No se pudo guardar en este navegador.')), 250);
}

/* ---------- API ---------- */
async function api(ruta, cuerpo) {
  const r = await fetch(`/api/${ruta}`, {
    method: cuerpo ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', 'x-clave': localStorage.getItem('radar-clave') || '' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const datos = await r.json().catch(() => ({ error: `El servidor respondió ${r.status}.` }));
  if (r.status === 401 && ruta !== 'login') { salir(); throw new Error(datos.error); }
  if (!r.ok) throw new Error(datos.error || `Error ${r.status}`);
  return datos;
}

/* ---------- base de datos compartida ---------- */
// Cada vuelta baja lo que cambió en la base y después sube lo de este navegador. De cada negocio se guarda la huella
// de la última versión de la base: si la copia local no coincide, tiene cambios para subir.
const estadoSync = () => ({ huellas: {}, batches: {}, ajustes: '', marca: null, id: '', ahora: null, borrar: [], eventos: [], usuarios: [], migrado: false, ultimo: null, error: null });
let SYNC = estadoSync();
let syncEnCurso = null;
let syncOtraVez = false;
let cargaInicial = null;
const conBase = () => Boolean(CONF?.claves.base);
// La captura del celular pesa mucho: para la huella alcanza con su largo (cambia junto con la fecha de la auditoría).
const huellaLead = (l) => huella(estable(l.auditoria?.captura ? { ...l, auditoria: { ...l.auditoria, captura: l.auditoria.captura.length } } : l));
const ajustesCompartidos = () => { const { quien, ...resto } = E.ajustes; return resto; };
// Cambia el contenido sin cambiar el objeto, así las vistas y diálogos abiertos siguen apuntando al mismo negocio.
const reemplazar = (destino, origen) => { for (const k of Object.keys(destino)) delete destino[k]; return Object.assign(destino, origen); };

function programarSync(ms = 1500) {
  if (!conBase()) return;
  clearTimeout(programarSync.t);
  programarSync.t = setTimeout(sincronizar, ms);
}

function sincronizar() {
  if (!conBase()) return Promise.resolve();
  if (syncEnCurso) { syncOtraVez = true; return syncEnCurso; }
  syncEnCurso = (async () => {
    let cambios = 0;
    try {
      // La primera vez sube también la actividad que este navegador tenía de antes de la base.
      if (!SYNC.migrado) { SYNC.eventos.unshift(...E.eventos.slice().reverse()); SYNC.migrado = true; }
      do { syncOtraVez = false; cambios += await bajar(); cambios += await subir(); } while (syncOtraVez);
      SYNC.ultimo = ahora();
      SYNC.error = null;
    } catch (e) {
      SYNC.error = e.message;
    }
    await idb.escribir('sync', SYNC).catch(() => {});
    syncEnCurso = null;
    pintarSync();
    if (cambios) { guardarLocal(); repintar(); programarNav(); }
  })();
  return syncEnCurso;
}

async function bajar() {
  let cambios = 0;
  let primera = true;
  for (;;) {
    const r = await api('datos', { accion: 'bajar', primera, marca: SYNC.marca, id: SYNC.id, desde: SYNC.ahora, quien: E.ajustes.quien });
    for (const s of r.leads) {
      if (SYNC.borrar.includes(s.id)) continue;
      const h = huellaLead(s);
      if (SYNC.huellas[s.id] === h) continue;
      const local = E.leads[s.id];
      // Si acá había cambios sin subir, se juntan con los de la base y se suben en esta misma vuelta.
      if (!local) E.leads[s.id] = s;
      else reemplazar(local, huellaLead(local) === SYNC.huellas[s.id] ? s : fusionarLead(s, local));
      SYNC.huellas[s.id] = h;
      cambios++;
    }
    for (const id of r.borrados) {
      if (!E.leads[id] && !(id in SYNC.huellas)) continue;
      delete E.leads[id];
      delete SYNC.huellas[id];
      cambios++;
    }
    if (primera) {
      SYNC.ahora = r.ahora;
      SYNC.usuarios = r.usuarios;
      cambios += combinarEventos(r.eventos);
      for (const b of r.batches) {
        const h = huella(estable(b));
        if (SYNC.batches[b.id] === h) continue;
        const local = E.batches.find((x) => x.id === b.id);
        if (!local) E.batches.push(b);
        else if (huella(estable(local)) === SYNC.batches[b.id]) reemplazar(local, b);
        else local.procesado ||= b.procesado;
        SYNC.batches[b.id] = h;
        cambios++;
      }
      if (r.ajustes) {
        const h = huella(estable(r.ajustes));
        if (h !== SYNC.ajustes) {
          if (!SYNC.ajustes || huella(estable(ajustesCompartidos())) === SYNC.ajustes) { Object.assign(E.ajustes, r.ajustes); cambios++; }
          SYNC.ajustes = h;
        }
      }
    }
    SYNC.marca = r.cursor.marca;
    SYNC.id = r.cursor.id;
    primera = false;
    if (!r.mas) return cambios;
  }
}

async function subir() {
  const cambios = [];
  for (const l of todos()) { const h = huellaLead(l); if (h !== SYNC.huellas[l.id]) cambios.push([l, h]); }
  const batches = E.batches.map((b) => [b, huella(estable(b))]).filter(([b, h]) => SYNC.batches[b.id] !== h);
  const aj = ajustesCompartidos();
  const hAj = huella(estable(aj));
  const ajustes = E.ajustes.quien && hAj !== SYNC.ajustes ? aj : null;
  const borrar = SYNC.borrar.slice();
  const eventos = SYNC.eventos.slice();
  if (!cambios.length && !batches.length && !ajustes && !borrar.length && !eventos.length) return 0;
  // De a tandas de hasta 2 MB: Vercel no acepta pedidos de más de 4,5 MB.
  const tandas = [[]];
  let bytes = 0;
  for (const c of cambios) {
    const t = JSON.stringify(c[0]).length;
    if (tandas.at(-1).length && (bytes + t > 2_000_000 || tandas.at(-1).length >= 150)) { tandas.push([]); bytes = 0; }
    tandas.at(-1).push(c);
    bytes += t;
  }
  let actualizados = 0;
  for (const [i, tanda] of tandas.entries()) {
    const extra = i === 0 ? { borrar, eventos, batches: batches.map(([b]) => b), ajustes } : {};
    const r = await api('datos', { accion: 'subir', quien: E.ajustes.quien, leads: tanda.map(([l]) => l), ...extra });
    // La base devuelve solo los negocios que quedaron distintos de lo que se mandó (porque el otro también los tocó).
    const devueltos = new Map(r.leads.map((l) => [l.id, l]));
    for (const [l, h] of tanda) {
      const m = devueltos.get(l.id);
      SYNC.huellas[l.id] = m ? huellaLead(m) : h;
      const local = E.leads[l.id];
      if (m && local) { reemplazar(local, huellaLead(local) === h ? m : fusionarLead(m, local)); actualizados++; }
    }
    for (const id of r.borrados) { if (E.leads[id]) { delete E.leads[id]; actualizados++; } delete SYNC.huellas[id]; }
    if (i === 0) {
      SYNC.borrar = SYNC.borrar.filter((id) => !borrar.includes(id));
      for (const id of borrar) delete SYNC.huellas[id];
      SYNC.eventos.splice(0, eventos.length);
      for (const [b, h] of batches) SYNC.batches[b.id] = h;
      if (ajustes) SYNC.ajustes = hAj;
    }
  }
  return actualizados;
}

function combinarEventos(lista) {
  const vistos = new Set(E.eventos.map((x) => `${x.fecha}|${x.texto}`));
  const nuevos = (lista || []).filter((x) => !vistos.has(`${x.fecha}|${x.texto}`));
  if (!nuevos.length) return 0;
  E.eventos = [...E.eventos, ...nuevos].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 300);
  return nuevos.length;
}

function borrarLead(id) {
  delete E.leads[id];
  delete SYNC.huellas[id];
  if (conBase() && !SYNC.borrar.includes(id)) SYNC.borrar.push(id);
}

function pintarSync() {
  const el = $('#estado-sync');
  if (!el) return;
  el.textContent = !conBase() ? 'Datos solo en este navegador'
    : SYNC.error ? 'Sin conexión con la base' : SYNC.ultimo ? `Base al día (${haceCuanto(SYNC.ultimo)})` : 'Conectando con la base…';
  el.classList.toggle('error', Boolean(conBase() && SYNC.error));
}

// Lo que llega de la base se ve solo, salvo que alguien esté escribiendo, haya un diálogo abierto o una tarea corriendo.
const VISTAS_VIVAS = ['inicio', 'brecha', 'crm', 'planilla', 'lote'];
function repintar() {
  if (!VISTAS_VIVAS.includes(vistaActual()) || TAREA || $('#app').hidden) return;
  const foco = document.activeElement;
  if (tourActivo() || $('#detalle').open || $('#vista').dataset.editado || ($('#vista').contains(foco) && foco.matches('input, textarea, select'))) {
    repintar.pendiente = true;
    return;
  }
  repintar.pendiente = false;
  mostrar({ conservarScroll: true });
}

/* ---------- leads y pipeline ---------- */
const ETAPAS = ['nuevo', 'contactado', 'respondio', 'llamada', 'propuesta', 'ganado', 'perdido', 'baja'];
const NOMBRE_ETAPA = { nuevo: 'Nuevo', contactado: 'Contactado', respondio: 'Respondió', llamada: 'Llamada', propuesta: 'Propuesta', ganado: 'Ganado', perdido: 'Perdido', baja: 'Baja' };
// Cómo va la web que le hacemos al cliente (después de la venta).
const ESTADO_WEB_CLIENTE = { '': '—', haciendo: 'En desarrollo', revision: 'En revisión', publicada: 'Publicada' };
const pipelineNuevo = () => ({ etapa: 'nuevo', intentos: 0, proximo: null, notas: [], responsable: null, actualizado: ahora() });
// todos(): cada negocio guardado. leads(): los de la prospección. Los referidos de Maná (llegan solos, por el formulario
// "Hablemos" del sitio: api/referidos.js) no se revisan, no se les prepara mensaje ni entran al lote: se siguen en su
// pestaña de Seguimiento y, cuando cambian de etapa, también en la de esa etapa.
const todos = () => Object.values(E.leads);
const leads = () => todos().filter((l) => !esReferido(l));
const umbral = () => Number(E.ajustes.umbral) || 45;
const prioridad = (l) => l.auditoria?.prioridad ?? -1;
const nombreNicho = nombreRubro;
const nombreZona = (k) => ZONAS[k]?.nombre || k || '';
const nombrePais = (l) => PAISES[paisDe(l)].nombre;
const paisCorto = (l) => PAISES[paisDe(l)].corto;
// La columna y el filtro de país aparecen recién cuando hay negocios de más de un país.
const variosPaises = () => new Set(todos().map(paisDe)).size > 1;
const localidadCorta = (l) => (l.localidad || '').split(',')[0];

function registrar(texto) {
  const evento = { fecha: ahora(), quien: E.ajustes.quien, texto };
  E.eventos.unshift(evento);
  E.eventos.length = Math.min(E.eventos.length, 300);
  if (conBase()) SYNC.eventos.push(evento);
}

// Devuelve los ids de los que no estaban.
function agregarLeads(lista) {
  const nuevos = [];
  for (const l of lista) {
    if (!l?.id || !l.nombre || E.leads[l.id]) continue;
    E.leads[l.id] = { ...l, creado: ahora(), encontrado_por: E.ajustes.quien || null, auditoria: null, analisis: null, pipeline: pipelineNuevo() };
    nuevos.push(l.id);
  }
  return nuevos;
}

function marcar(lead, etapa, nota) {
  const p = lead.pipeline;
  const yo = E.ajustes.quien || null;
  p.etapa = etapa;
  if (etapa === 'contactado') {
    p.intentos = (p.intentos || 0) + 1;
    p.proximo = p.intentos === 1 ? enDias(3) : p.intentos === 2 ? enDias(4) : null;
    p.contacto_por ||= yo;
    p.contactado_el ||= hoy();
  } else {
    p.proximo = null;
  }
  if (!p.responsable) p.responsable = yo;
  if (nota) (p.notas ??= []).push({ fecha: ahora(), quien: yo, texto: nota });
  p.actualizado = ahora();
  p.actualizado_por = yo;
  registrar(`${lead.nombre}: ${NOMBRE_ETAPA[etapa]}${nota ? ` (${nota})` : ''}`);
  guardar();
}

// Cambios del seguimiento hechos a mano (planilla, detalle): quedan con fecha y autor para que gane el más nuevo.
function tocar(lead, texto) {
  lead.pipeline.actualizado = ahora();
  lead.pipeline.actualizado_por = E.ajustes.quien || null;
  if (texto) registrar(texto);
  guardar();
}
function agregarNota(lead, texto) {
  (lead.pipeline.notas ??= []).push({ fecha: ahora(), quien: E.ajustes.quien, texto });
  tocar(lead, `Nota en ${lead.nombre}`);
}
const ultimaNota = (l) => (l.pipeline.notas || []).at(-1);
function usuarios() {
  const nombres = [E.ajustes.quien, ...SYNC.usuarios, ...todos().flatMap((l) => [l.pipeline.responsable, l.pipeline.contacto_por])];
  return [...new Set(nombres.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

/* ---------- teléfonos → WhatsApp ---------- */
const digitos = (t) => String(t || '').replace(/\D/g, '');
// Número completo con código de país: el internacional de Google o, si no hay, el nacional con el prefijo del país.
function telefonoIntl(l) {
  const { prefijo, largo } = PAISES[paisDe(l)];
  const intl = digitos(l.telefono_intl);
  if (intl) return intl;
  const nacional = digitos(l.telefono).replace(/^0+/, '');
  return nacional.length === largo ? prefijo + nacional : nacional;
}
// [número para wa.me, confianza]. En Argentina los celulares van con 9 (+54 9) y en España empiezan con 6 o 7;
// en México, Estados Unidos y Canadá el número no dice si es celular.
function numeroWhatsapp(l) {
  const pais = paisDe(l);
  const { prefijo, largo } = PAISES[pais];
  const waWeb = digitos(l.auditoria?.whatsapp_web);
  if (waWeb) return [waWeb.length === largo ? (pais === 'AR' ? `549${waWeb}` : prefijo + waWeb) : waWeb, 'web'];
  if (pais === 'AR') {
    const intl = String(l.telefono_intl || '').trim();
    if (intl.startsWith('+54 9') || intl.startsWith('+549')) return [digitos(intl), 'celular'];
    const partes = String(l.telefono || '').trim().split(' ');
    if (partes.length >= 2 && partes[0].startsWith('0')) {
      const area = partes[0].slice(1);
      const resto = digitos(partes.slice(1).join(''));
      if (resto.startsWith('15')) return [`549${area}${resto.slice(2)}`, 'celular'];
      if (area && resto) return [`54${area}${resto}`, 'fijo'];
    }
    const d = digitos(intl);
    return d ? [d, 'fijo'] : [null, ''];
  }
  const d = telefonoIntl(l);
  if (!d) return [null, ''];
  if (pais === 'ES') return [d, /^34[67]/.test(d) ? 'celular' : 'fijo'];
  if (pais === 'MX') return [d.replace(/^521(?=\d{10}$)/, '52'), 'verificar']; // el 1 después del 52 ya no se usa
  return [d, 'verificar'];
}
const CONFIANZA = { web: 'WhatsApp de su web', celular: 'celular de Google', fijo: 'posible fijo: verificá', verificar: 'no se sabe si tiene WhatsApp: verificá', '': 'sin teléfono' };

/* ---------- demos: el contenido viaja comprimido en el link ---------- */
async function comprimir(obj) {
  const flujo = new Blob([new TextEncoder().encode(JSON.stringify(obj))]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const bytes = new Uint8Array(await new Response(flujo).arrayBuffer());
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Lo que necesita la demo (va a la base, o comprimido en el link). pl: la plantilla de su rubro (o ninguna: demo básica).
// pa: su país (moneda y textos de cada país en la plantilla). c.e: qué tipo de negocio es dentro del rubro.
function datosDemo(lead, pl) {
  const c = lead.analisis?.contenido_demo || contenidoDemo(lead);
  const [wa, conf] = numeroWhatsapp(lead);
  // El botón de la demo abre WhatsApp si es un celular seguro o si en ese país los negocios lo usan; si no, llama.
  const conWhatsapp = conf === 'web' || conf === 'celular' || (conf === 'verificar' && PAISES[paisDe(lead)].whatsapp);
  // Con plantilla, los textos genéricos del rubro (sin Claude) no viajan: quedan los de la plantilla, escritos para ella.
  const generico = c.generico || lead.analisis?.modelo === 'plantilla';
  const pares = (lista, a, b) => (lista || []).map((x) => [x[a], x[b]]);
  const datos = {
    v: 2, n: lead.nombre, tm: temaDe(lead.nicho), lg: idiomaDe(lead), pa: paisDe(lead), l: localidadCorta(lead), d: lead.direccion || '',
    t: lead.telefono || '', tt: telefonoIntl(lead), w: conWhatsapp ? wa : '',
    m: lead.maps_url || '', r: lead.rating || 0, rc: lead.resenas || 0, mk: E.ajustes.marca || '',
    c: pl && generico ? {} : {
      th: c.titulo_hero, bh: c.bajada_hero, s: pares(c.servicios, 'titulo', 'texto'), so: c.sobre || '', cta: c.cta || '',
      d: pares(c.diferenciales, 'titulo', 'texto'), p: pares(c.preguntas, 'pregunta', 'respuesta'),
    },
  };
  const enfoque = enfoqueDe(lead);
  if (enfoque) datos.c.e = enfoque;
  const color = colorDemo(lead);
  if (color) datos.cm = color;
  const logo = logoDemo(lead);
  if (logo) datos.lo = logo;
  if (pl) {
    datos.pl = pl.id;
    const email = lead.auditoria?.email_web || lead.email;
    if (email) datos.e = email;
  }
  return datos;
}

// El link se arma en cada navegador (lleva la marca de quien lo manda) y se recuerda mientras la página está abierta.
// Con base de datos es corto, /d/<nombre>-<id>: los datos quedan guardados en api/demos.js. Sin base, o si no se pudieron
// guardar, viajan comprimidos en el link (después del #), como antes. plantilla: para probar una en particular (si no,
// la que le toca al negocio).
const DEMOS = new Map();
const nombreCorto = (t) => { const s = slug(t); return s.length <= 32 ? s : s.slice(0, 32).replace(/-[^-]*$/, '') || s.slice(0, 32); };
async function linkDemo(lead, plantilla) {
  if (!lead.analisis && plantilla === undefined) return null;
  const datos = datosDemo(lead, plantilla === undefined ? plantillaDe(lead) : plantilla);
  const clave = huella(estable(datos));
  if (DEMOS.get(lead.id)?.clave === clave) return DEMOS.get(lead.id).url;
  let url = '';
  if (conBase()) {
    try {
      const id = await idDemo(datos);
      await guardarDemo({ id, lead: lead.id, datos });
      url = `${location.origin}/d/${nombreCorto(lead.nombre)}-${id}`;
    } catch { /* sin conexión con la base: link largo */ }
  }
  url ||= `${location.origin}/d/${slug(lead.nombre)}#${await comprimir(datos)}`;
  DEMOS.set(lead.id, { url, clave });
  return url;
}
// Para abrirla desde el panel: con ?panel la demo no cuenta la visita (solo cuentan las del negocio).
const verDemo = (url) => (url ? url.replace(/(#|$)/, '?panel$1') : '');

// Las demos a guardar se juntan unos milisegundos y viajan juntas (Contactar arma decenas de links de una vez).
const DEMOS_GUARDADAS = new Set();
let tandaDemos = null;
function guardarDemo(demo) {
  if (DEMOS_GUARDADAS.has(demo.id)) return Promise.resolve();
  if (!tandaDemos) {
    const tanda = { lista: [] };
    tanda.promesa = pausa(60).then(async () => {
      tandaDemos = null;
      for (let i = 0; i < tanda.lista.length; i += 50) {
        const r = await api('demos', { accion: 'guardar', demos: tanda.lista.slice(i, i + 50), quien: E.ajustes.quien });
        for (const id of r.guardadas) DEMOS_GUARDADAS.add(id);
      }
    });
    tandaDemos = tanda;
  }
  tandaDemos.lista.push(demo);
  return tandaDemos.promesa.then(() => { if (!DEMOS_GUARDADAS.has(demo.id)) throw new Error('No se guardó la demo.'); });
}

// Cuántas veces abrió cada negocio su demo (api/demos.js). Se trae al entrar y cada 5 minutos, con las plantillas.
let VISTAS_DEMO = { porLead: {}, cargadas: null };
async function cargarVistas() {
  if (!conBase()) return;
  try { VISTAS_DEMO = { porLead: (await api('demos', { accion: 'vistas' })).vistas, cargadas: Date.now() }; } catch { /* se reintenta en 5 minutos */ }
}
const vistasDe = (l) => VISTAS_DEMO.porLead[l.id] || null;
const textoVistas = (v) => `Abrió su demo ${v.vistas === 1 ? 'una vez' : `${num(v.vistas)} veces`}, la última ${cuandoFue(v.ultima)}.`;

/* ---------- plantillas de demo por rubro ---------- */
// Las páginas completas que armamos por rubro (api/plantillas.js). Acá solo están sus datos, sin la página: la demo la
// baja al abrirse. Se traen al entrar, al abrir la pantalla Plantillas y cada 5 minutos.
let PLANTILLAS = { lista: [], cargadas: null, error: null };
const TODOS_LOS_RUBROS = '*';
async function cargarPlantillas() {
  if (!conBase()) return;
  try {
    const r = await api('plantillas', { accion: 'listar' });
    PLANTILLAS = { lista: r.plantillas, cargadas: Date.now(), error: null };
    idb.escribir('plantillas', r.plantillas).catch(() => {});
  } catch (e) {
    PLANTILLAS.error = e.message;
  }
}
// Las activas que le sirven a un negocio, con su puntaje, de la más específica a la más general: la de su rubro antes
// que la de su categoría y la general. Si el rubro distingue tipos de negocio (enfoques en lib/config.js), van primero
// las hechas para el suyo; "general" es el de los que no muestran ninguno. La de su país, antes que la de todos.
function plantillasPara(lead) {
  const idioma = idiomaDe(lead);
  const pais = paisDe(lead);
  const cat = NICHOS[lead.nicho]?.cat;
  const enfoque = enfoqueDe(lead) || 'general';
  const puntos = (p) => {
    if (!p.activa || p.idioma !== idioma || (p.paises?.length && !p.paises.includes(pais))) return 0;
    const rubro = p.rubros?.includes(lead.nicho) ? 6 : cat && p.categorias?.includes(cat) ? 4 : p.categorias?.includes(TODOS_LOS_RUBROS) ? 2 : 0;
    const tipo = p.enfoques?.includes(enfoque) ? 4 : p.enfoques?.length ? 0 : 1;
    return rubro && rubro * 10 + tipo + (p.paises?.length ? 2 : 0);
  };
  return PLANTILLAS.lista.map((p) => ({ p, n: puntos(p) })).filter((x) => x.n)
    .sort((a, b) => b.n - a.n || a.p.id.localeCompare(b.p.id));
}
// Las que empatan arriba de todo: entre ellas se turnan.
function mejoresPara(lead) {
  const lista = plantillasPara(lead);
  return lista.filter((x) => x.n === lista[0].n).map((x) => x.p);
}
const giro = (texto, n) => parseInt(huella(texto), 36) % n;
// La que le toca a un negocio que todavía no tiene una asignada: siempre la misma para cada uno (sale de su id).
function plantillaAutomatica(lead) {
  const opciones = mejoresPara(lead);
  return opciones.length ? opciones[giro(lead.id, opciones.length)] : null;
}
// La que usa su demo: la elegida en su detalle, la que se le asignó al preparar su mensaje (si sigue activa) o la
// automática. null: demo básica.
function plantillaDe(lead) {
  const elegida = lead.demo?.plantilla;
  if (elegida === 'basica') return null;
  const buscar = (id) => (id ? PLANTILLAS.lista.find((p) => p.id === id) : null);
  const asignada = buscar(lead.analisis?.plantilla);
  return buscar(elegida) || (asignada?.activa ? asignada : null) || plantillaAutomatica(lead);
}
// Al preparar los mensajes cada negocio queda con una plantilla fija (analisis.plantilla). Entre las que empatan se
// turnan: le toca la que menos negocios tiene, así las del mismo rubro se reparten parejo. mantener: al rehacer un
// mensaje, el negocio sigue con la que tenía si todavía es de las que le tocan.
function asignarPlantillas(lista, { mantener = false } = {}) {
  const usos = {};
  const preparando = new Set(lista.map((l) => l.id));
  for (const l of leads()) {
    const id = l.analisis?.plantilla;
    if (id && !preparando.has(l.id) && !['perdido', 'baja'].includes(l.pipeline.etapa)) usos[id] = (usos[id] || 0) + 1;
  }
  const asignadas = new Map();
  for (const l of lista) {
    const elegida = l.demo?.plantilla;
    let p = elegida === 'basica' ? null : PLANTILLAS.lista.find((x) => x.id === elegida) || null;
    if (!p && elegida !== 'basica') {
      const opciones = mejoresPara(l);
      const inicio = opciones.length ? giro(l.id, opciones.length) : 0;
      p = (mantener && opciones.find((x) => x.id === l.analisis?.plantilla))
        || [...opciones.slice(inicio), ...opciones.slice(0, inicio)].sort((a, b) => (usos[a.id] || 0) - (usos[b.id] || 0))[0] || null;
    }
    if (p) usos[p.id] = (usos[p.id] || 0) + 1;
    asignadas.set(l.id, p);
  }
  return asignadas;
}

// Versión de cómo se preparan el mensaje y la demo. Los preparados antes, con una plantilla que ya no se usa o que ya no
// les toca (hay otras más a su medida) o sin plantilla cuando ahora su rubro tiene, se rehacen con "Limpiar y rehacer"
// (abrirLimpieza). Solo los no contactados.
const VERSION_DEMO = 2;
function esViejo(l) {
  const an = l.analisis;
  if (!an || l.pipeline.etapa !== 'nuevo') return false;
  // De una versión anterior: cambia si su rubro tiene plantilla o si lo escribió Claude (el pedido nuevo trae más textos).
  if ((an.version || 1) < VERSION_DEMO) return an.modelo !== 'plantilla' || mejoresPara(l).length > 0;
  if (l.demo?.plantilla && l.demo.plantilla !== 'basica' && !PLANTILLAS.lista.some((p) => p.id === l.demo.plantilla)) return true;
  if (l.demo?.plantilla) return false;
  const asignada = an.plantilla && PLANTILLAS.lista.find((p) => p.id === an.plantilla);
  const mejores = mejoresPara(l);
  // Con una plantilla que ya no se usa o que dejó de ser de las que le tocan (llegaron otras más a su medida).
  return mejores.length > 0 && (!asignada || !asignada.activa || !mejores.some((p) => p.id === asignada.id));
}
// Color de su marca: el elegido a mano, el que vio Claude en la captura o el de su web.
function colorDetectado(lead) {
  const claude = hexNormal(lead.analisis?.contenido_demo?.color_marca);
  if (claude) return { color: claude, origen: 'la captura de su web' };
  const web = hexNormal(lead.auditoria?.color_web);
  return web ? { color: web, origen: 'su web' } : null;
}
function colorDemo(lead) {
  const elegido = lead.demo?.color;
  if (elegido === 'plantilla') return '';
  return hexNormal(elegido) || colorDetectado(lead)?.color || '';
}
// Logo: solo si se eligió (el que se detecta en su web a veces es otra imagen); si no, la demo usa su nombre.
function logoDemo(lead) {
  const logo = lead.demo?.logo;
  if (logo === 'web') return lead.auditoria?.logo || '';
  return /^https?:\/\//i.test(logo || '') ? logo : '';
}

/* ---------- reporte en Google Sheets ---------- */
// Cada cambio se manda solo a la planilla (api/planilla.js → planilla/Codigo.gs). Por navegador se guarda una huella
// de lo que ya se mandó de cada negocio, así solo viajan los cambios.
let PLANILLA = { huellas: {}, eventos: '', ultimo: null, error: null, url: null };
let planillaEnCurso = null;
const ESTADO_WEB = { ok: 'Tiene web', sin_web: 'Sin web', red_social: 'Solo redes', caida: 'Caída' };
const fechaHora = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${fechaLocal(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const actualizadoLead = (l) => [l.creado, l.auditoria?.auditado, l.analisis?.creado, l.pipeline.actualizado].filter(Boolean).sort().pop() || '';

function filaPlanilla(l) {
  const a = l.auditoria || {};
  const an = l.analisis;
  const p = l.pipeline;
  const [wa] = numeroWhatsapp(l);
  const demo = an ? DEMOS.get(l.id)?.url || '' : '';
  const notas = (p.notas || []).slice().reverse();
  return {
    Negocio: l.nombre,
    Etapa: NOMBRE_ETAPA[p.etapa],
    Prioridad: a.prioridad ?? '',
    Nicho: nombreNicho(l.nicho),
    Zona: nombreZona(l.zona),
    Localidad: localidadCorta(l),
    País: nombrePais(l),
    Teléfono: l.telefono || l.telefono_intl || '',
    WhatsApp: wa ? `https://wa.me/${wa}` : '',
    Email: a.email_web || l.email || '',
    Web: l.web || '',
    'Estado web': esReferido(l) ? 'Referido de Maná' : l.auditoria ? ESTADO_WEB[a.estado_web] || a.estado_web : 'Sin auditar',
    Problemas: esReferido(l) ? resumenReferido(l) : (a.motivos || []).join('; '),
    Rating: l.rating ?? '',
    Reseñas: l.resenas ?? '',
    'Google Maps': l.maps_url || '',
    Dirección: l.direccion || '',
    Responsable: p.responsable || '',
    Contactó: p.contacto_por || '',
    'Fecha de contacto': p.contactado_el || '',
    'Web nueva': p.web ? ESTADO_WEB_CLIENTE[p.web] || p.web : '',
    Intentos: p.intentos || 0,
    'Próximo seguimiento': p.proximo || '',
    Notas: notas.map((n) => `${fechaHora(n.fecha)} ${n.quien ? `${n.quien}: ` : ''}${n.texto}`).join(' | '),
    Demo: demo,
    'Mensaje WhatsApp': an ? (an.mensaje_whatsapp || '').replaceAll('{DEMO_URL}', demo) : '',
    'Mensaje preparado': an ? fechaHora(an.creado) : '',
    'Preparó': an?.quien || '',
    'Plantilla de la demo': an ? plantillaDe(l)?.nombre || 'Demo básica' : '',
    Textos: an ? origenTextos(an).t : '',
    Creado: fechaHora(l.creado),
    Actualizado: actualizadoLead(l),
    ID: l.id,
  };
}

function programarPlanilla(ms = 6000) {
  if (!CONF?.claves.planilla) return;
  clearTimeout(programarPlanilla.t);
  programarPlanilla.t = setTimeout(sincronizarPlanilla, ms);
}

// Mientras corre una búsqueda o auditoría se espera a que termine, para no mandar la misma fila diez veces.
function sincronizarPlanilla(forzar = false) {
  if (!CONF?.claves.planilla) return Promise.resolve();
  if (planillaEnCurso || TAREA) { programarPlanilla(); return planillaEnCurso || Promise.resolve(); }
  planillaEnCurso = enviarPlanilla(forzar === true).finally(() => { planillaEnCurso = null; });
  return planillaEnCurso;
}

// forzar: llama a la planilla aunque no haya cambios, para probar la conexión.
async function enviarPlanilla(forzar) {
  const cambios = [];
  await Promise.all(leads().filter((l) => l.analisis).map((l) => linkDemo(l)));
  for (const l of todos()) {
    const fila = filaPlanilla(l);
    const h = huella(JSON.stringify(fila));
    if (PLANILLA.huellas[l.id] !== h) cambios.push([fila, h]);
  }
  const borrar = Object.keys(PLANILLA.huellas).filter((id) => !E.leads[id]);
  const hasta = E.eventos[0]?.fecha || PLANILLA.eventos;
  const eventos = E.eventos.filter((x) => x.fecha > PLANILLA.eventos).reverse()
    .map((x) => ({ fecha: fechaHora(x.fecha), quien: x.quien || '', texto: x.texto, registro: `${x.fecha} ${x.texto}`.slice(0, 120) }));
  if (!forzar && !cambios.length && !borrar.length && !eventos.length) return;
  try {
    for (let i = 0; i === 0 || i < cambios.length; i += 150) {
      const tanda = cambios.slice(i, i + 150);
      const r = await api('planilla', i === 0 ? { leads: tanda.map(([f]) => f), borrar, eventos } : { leads: tanda.map(([f]) => f) });
      for (const [f, h] of tanda) PLANILLA.huellas[f.ID] = h;
      if (i === 0) { for (const id of borrar) delete PLANILLA.huellas[id]; PLANILLA.eventos = hasta; }
      PLANILLA.url = r.url || PLANILLA.url;
    }
    PLANILLA.ultimo = ahora();
    PLANILLA.error = null;
  } catch (e) {
    PLANILLA.error = e.message;
  }
  await idb.escribir('planilla', PLANILLA).catch(() => {});
}
const estadoPlanilla = () => (PLANILLA.error ? `Último envío con error: ${PLANILLA.error}`
  : PLANILLA.ultimo ? `Último envío: ${new Date(PLANILLA.ultimo).toLocaleString('es-AR')}.` : 'Todavía no se mandó nada.');

/* ---------- trazabilidad: qué se hizo con cada negocio, cuándo, con qué plantilla y dónde quedó ---------- */
// "hoy 14:32", "ayer 9:05" o "12/10 14:32". En una oración (frase), "hoy a las 14:32" o "el 12/10 a las 14:32".
function cuandoCorto(iso, frase = false) {
  if (!iso) return '';
  const d = new Date(iso);
  const hora = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  const dia = fechaLocal(d) === hoy() ? 'hoy' : fechaLocal(d) === enDias(-1) ? 'ayer' : d.toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: '2-digit' }) });
  if (!frase) return `${dia} ${hora}`;
  return `${/^\d/.test(dia) ? `el ${dia}` : dia} a las ${hora}`;
}
const nombresDe = (lista, max = 4) => {
  const n = lista.map((l) => l.nombre);
  return n.length <= max ? n.join(', ') : `${n.slice(0, max).join(', ')} y ${num(n.length - max)} más`;
};

// De dónde sale la plantilla de su demo: la de su rubro, la de su categoría, la general (para cualquier rubro) o ninguna.
const NIVEL_PLANTILLA = { rubro: 'de su rubro', categoria: 'de su categoría', general: 'la general', basica: 'sin plantilla' };
function nivelPlantilla(l, p) {
  if (!p) return 'basica';
  const cat = NICHOS[l.nicho]?.cat;
  return p.rubros?.includes(l.nicho) ? 'rubro' : cat && p.categorias?.includes(cat) ? 'categoria' : 'general';
}
function textoPlantilla(l, p = plantillaDe(l)) {
  const rubro = nombreNicho(l.nicho);
  if (!p) return l.demo?.plantilla === 'basica' ? 'elegida a mano' : `${rubro} no tiene plantilla`;
  const nivel = nivelPlantilla(l, p);
  const por = nivel === 'rubro' ? 'la de su rubro' : `la ${nivel === 'categoria' ? 'de su categoría' : 'general'}: ${rubro} no tiene una propia`;
  return `${por}${l.demo?.plantilla === p.id ? ', elegida a mano' : ''}`;
}
// Quién escribió los textos del mensaje y de la demo.
function origenTextos(an) {
  if (!an) return null;
  if (an.modelo === 'plantilla') return { ia: false, t: an.error ? 'textos base (Claude falló)' : 'textos base del rubro, sin Claude' };
  if (String(an.modelo || '').endsWith('+plantilla')) return { ia: false, t: 'textos base (Claude no los devolvió)' };
  return { ia: true, t: 'textos escritos por Claude para este negocio' };
}
// Qué tan hecha a medida está su demo: la plantilla de su rubro y los textos escritos para él. null: sin mensaje.
function adaptacion(l, p = plantillaDe(l)) {
  if (!l.analisis) return null;
  const nivel = nivelPlantilla(l, p);
  const propia = nivel === 'rubro';
  const ia = origenTextos(l.analisis).ia;
  const otra = nivel === 'basica' ? 'la demo básica (su rubro no tiene plantilla)' : 'una plantilla que no es de su rubro';
  if (propia && ia) return { clase: 'a-medida', t: 'A su medida', x: 'Plantilla de su rubro y textos escritos por Claude para este negocio.' };
  if (propia) return { clase: 'a-medias', t: 'A medias', x: 'Plantilla de su rubro, pero con sus textos de ejemplo: de este negocio solo tiene el nombre, el contacto y la ciudad.' };
  if (ia) return { clase: 'a-medias', t: 'A medias', x: `Textos escritos por Claude para este negocio, pero sobre ${otra}.` };
  return { clase: 'generica', t: 'Genérica', x: `Textos base, iguales para todo el rubro, sobre ${otra}.` };
}
const chipAdaptacion = (ad) => (ad ? `<span class="chip ${ad.clase}" title="${esc(ad.x)}">${ad.t}</span>` : '');

// Lo que hace falta una sola vez por pantalla: el orden de Contactar y los que esperan un batch.
const colaContactar = () => new Map(listosParaContactar(leads().filter((l) => filtroResponsable(l, 'mios'))).sort((a, b) => prioridad(b) - prioridad(a)).map((l, i) => [l.id, i]));
const contextoTraza = () => ({ cola: colaContactar(), batch: enBatchPendiente() });
// Dónde está cada negocio ahora: la pantalla donde aparece (href) o la pestaña de Seguimiento (pestana).
function dondeEsta(l, ctx = contextoTraza()) {
  const p = l.pipeline;
  if (esReferido(l) && p.etapa === 'nuevo') return { t: 'Referido de Maná: falta responderle', pestana: 'referidos' };
  if (p.etapa === 'nuevo') {
    if (!l.auditoria) return { t: 'Falta revisar su web (paso 2)', href: '#auditar' };
    if (ctx.batch.has(l.id)) return { t: 'Esperando el batch de Claude (paso 3)', href: '#analizar' };
    if (prioridad(l) < umbral()) return { t: `Debajo de la prioridad mínima (${umbral()}): no se contacta` };
    if (!l.analisis) return { t: 'Prioritario sin mensaje (paso 3)', href: '#analizar' };
    if (p.responsable && p.responsable !== E.ajustes.quien) return { t: `Para contactar: lo tiene ${p.responsable}`, pestana: 'contactar' };
    const i = ctx.cola.get(l.id) ?? 0;
    return i < tamanoLote() ? { t: `En Contactar ahora (puesto ${i + 1})`, href: '#lote' }
      : { t: `En la fila para contactar (puesto ${i + 1}, en unos ${cuenta(Math.floor(i / tamanoLote()) + 1, 'día', 'días')})`, pestana: 'contactar' };
  }
  if (p.etapa === 'contactado') {
    const cuando = p.contactado_el ? ` el ${new Date(`${p.contactado_el}T12:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' })}` : '';
    if (p.proximo && p.proximo <= hoy() && l.analisis) return { t: `Contactado${cuando}: el seguimiento es hoy`, href: '#lote' };
    return { t: `Contactado${cuando}${p.proximo ? `: seguimiento el ${new Date(`${p.proximo}T12:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' })}` : ', sin más seguimientos'}`, pestana: 'contactados' };
  }
  if (['respondio', 'llamada', 'propuesta'].includes(p.etapa)) return { t: `En conversación: ${NOMBRE_ETAPA[p.etapa]}`, pestana: 'conversacion' };
  if (p.etapa === 'ganado') return { t: 'Cliente', pestana: 'clientes' };
  return { t: `Descartado: ${NOMBRE_ETAPA[p.etapa]}`, pestana: 'descartados' };
}
// En Seguimiento abre la pestaña justa con el negocio buscado (lo resuelve el clic en data-planilla-buscar).
const enlaceDonde = (l, d) => (d.pestana ? `<a href="#planilla" data-planilla-buscar="${esc(l.id)}" data-pestana-ir="${d.pestana}">${esc(d.t)}</a>`
  : d.href ? `<a href="${d.href}">${esc(d.t)}</a>` : esc(d.t));

// El recorrido de un negocio, de punta a punta: cuándo se encontró, se revisó, se preparó y se contactó, y quién.
function recorrido(l) {
  const a = l.auditoria;
  const an = l.analisis;
  const p = l.pipeline;
  const pasos = [];
  if (l.creado) pasos.push({ f: l.creado, q: l.encontrado_por, t: esReferido(l) ? `Escribió por el formulario de Maná${l.referido?.pagina ? ` (desde ${l.referido.pagina})` : ''}` : l.fuente === 'csv' ? 'Importado de un CSV' : `Encontrado en Google Maps${l.busqueda ? ` buscando "${l.busqueda}"` : ''}` });
  if (a?.auditado) pasos.push({ f: a.auditado, q: a.quien, t: `Web revisada: prioridad ${a.prioridad ?? '–'}${a.prioridad >= umbral() ? ', quedó prioritario' : `, debajo de la mínima (${umbral()})`}` });
  if (an?.creado) {
    const pl = an.plantilla ? PLANTILLAS.lista.find((x) => x.id === an.plantilla) : null;
    const con = an.plantilla ? (pl ? `la plantilla ${pl.nombre}` : 'una plantilla que ya no está') : 'la demo básica';
    pasos.push({ f: an.creado, q: an.quien, t: `Mensaje y demo preparados${an.via_batch ? ' en batch' : ''}, con ${con} y ${origenTextos(an).t}` });
  }
  if (l.demo?.actualizado) pasos.push({ f: l.demo.actualizado, t: 'Demo cambiada a mano (plantilla, color o logo)' });
  // Los cambios de etapa y de la planilla quedan en la actividad con su autor: acá van los de este negocio.
  for (const ev of E.eventos) if (ev.texto.startsWith(`${l.nombre}: `)) pasos.push({ f: ev.fecha, q: ev.quien, t: ev.texto.slice(l.nombre.length + 2) });
  if (p.contactado_el && !pasos.some((x) => x.t.startsWith('Contactado'))) pasos.push({ f: `${p.contactado_el}T12:00`, dia: true, q: p.contacto_por, t: 'Contactado' });
  const v = vistasDe(l);
  if (v) pasos.push({ f: v.ultima, t: `Abrió su demo${v.vistas > 1 ? ` (${num(v.vistas)} veces, esta es la última)` : ''}` });
  return pasos.sort((x, y) => new Date(x.f) - new Date(y.f));
}

// Rubros con negocios para contactar que no tienen plantilla propia en su idioma: sus demos salen con la básica o con
// una que no es de su rubro. Primero los que más negocios tienen.
function rubrosSinPlantilla() {
  const grupos = {};
  for (const l of leads()) {
    if (l.pipeline.etapa !== 'nuevo' || !l.auditoria || prioridad(l) < umbral() || l.demo?.plantilla) continue;
    const p = plantillaDe(l);
    if (nivelPlantilla(l, p) === 'rubro') continue;
    const idioma = idiomaDe(l);
    const g = (grupos[`${l.nicho}|${idioma}`] ??= { nicho: l.nicho, idioma, n: 0, conMensaje: 0, usan: new Set() });
    g.n++;
    if (l.analisis) g.conMensaje++;
    g.usan.add(p ? p.nombre : 'la demo básica');
  }
  return Object.values(grupos).sort((a, b) => b.n - a.n);
}
const nombreRubroIdioma = (g) => `${nombreRubro(g.nicho)}${g.idioma === 'en' ? ' (en inglés)' : ''}`;
// Para un rubro escrito a mano no hay plantilla propia posible: lo cubre la general.
const botonArmar = (nicho, texto = 'Cómo armarla', clase = 'enlace-chico') => (NICHOS[nicho] ? `<button type="button" class="${clase}" data-armar-plantilla="${esc(nicho)}">${texto}</button>` : '<span class="tenue">(rubro escrito a mano: lo cubre la plantilla general)</span>');
// Mensajes sin mandar con textos base: con Claude se pueden rehacer con los datos de cada negocio.
const conTextosBase = () => {
  const enBatch = enBatchPendiente();
  return leads().filter((l) => l.analisis && l.pipeline.etapa === 'nuevo' && prioridad(l) >= umbral() && !origenTextos(l.analisis).ia && !enBatch.has(l.id))
    .sort((a, b) => prioridad(b) - prioridad(a));
};

// Columnas de las listas de lo hecho (encontrados, revisados, preparados): cada una sabe qué mostrar de un negocio.
const celdaFecha = (iso, quien) => (iso ? `<span class="cuando" title="${esc(fechaHora(iso))}">${esc(cuandoCorto(iso))}</span>${quien ? `<small>${esc(quien)}</small>` : ''}` : '–');
const COL_TRAZA = {
  encontrado: { t: 'Encontrado', c: (l) => celdaFecha(l.creado, l.encontrado_por) },
  revisada: { t: 'Revisada', c: (l) => celdaFecha(l.auditoria?.auditado, l.auditoria?.quien) },
  preparado: { t: 'Preparado', c: (l) => celdaFecha(l.analisis?.creado, l.analisis?.quien) },
  negocio: { t: 'Negocio', c: (l) => `<button type="button" class="enlace-chico" data-ver="${esc(l.id)}" title="Ver el detalle">${esc(l.nombre)}</button><small>${esc(nombreNicho(l.nicho))}${l.localidad ? `, ${esc(localidadCorta(l))}` : ''}</small>` },
  busqueda: { t: 'Cómo se encontró', c: (l) => esc(l.fuente === 'csv' ? 'Importado de un CSV' : l.busqueda || '–') },
  web: { t: 'Su web', c: (l) => (l.web ? `<a href="${esc(l.web)}" target="_blank" rel="noopener">${esc(dominioDe(l.web))}</a>${l.auditoria ? `<small>${esc(ESTADO_WEB[l.auditoria.estado_web] || '')}</small>` : ''}` : 'Sin web') },
  prioridad: { t: 'Prio.', num: true, c: (l) => (prioridad(l) < 0 ? '–' : `<span class="prio ${prioridad(l) >= 75 ? 'alta' : ''}">${prioridad(l)}</span>`) },
  problemas: { t: 'Qué tiene mal', c: (l) => esc((l.auditoria?.motivos || []).slice(0, 2).join('; ') || '–') },
  demo: { t: 'Plantilla de la demo', c: (l) => { const p = plantillaDe(l); return `${esc(p ? p.nombre : 'Demo básica')} ${chipAdaptacion(adaptacion(l, p))}<small>${esc(textoPlantilla(l, p))}</small>`; } },
  textos: { t: 'Textos', c: (l) => esc(origenTextos(l.analisis)?.t || '–') },
  donde: { t: 'Dónde está ahora', c: (l, ctx) => enlaceDonde(l, dondeEsta(l, ctx)) },
  ver: { t: '', c: (l) => `<span class="acciones-fila"><button type="button" class="boton chico" data-ver="${esc(l.id)}">Detalle</button>${l.analisis ? `<button type="button" class="boton chico" data-ver-demo="${esc(l.id)}">Demo</button>` : ''}</span>` },
};
// Tabla de negocios con lo que se hizo con cada uno. Muestra los primeros y se puede buscar uno o ver todos (filtrarTraza).
function tablaTraza(lista, columnas, { visibles = 15, vacio = 'Todavía no hay nada acá.' } = {}) {
  if (!lista.length) return `<p class="vacio">${vacio}</p>`;
  const ctx = contextoTraza();
  const filas = lista.slice(0, 300);
  const th = (k) => `<th${COL_TRAZA[k].num ? ' class="num"' : ''}>${COL_TRAZA[k].t}</th>`;
  const td = (k, l) => `<td${COL_TRAZA[k].num ? ' class="num"' : ''}>${COL_TRAZA[k].c(l, ctx)}</td>`;
  return `<div class="traza" data-traza>
    ${filas.length > visibles ? `<div class="barra-traza"><label>Buscar un negocio<input type="search" data-traza-buscar placeholder="Nombre, rubro o localidad" autocomplete="off"></label><span class="tenue" data-traza-cuenta>Los ${num(visibles)} más recientes de ${num(filas.length)}.</span></div>` : ''}
    <div class="tabla-scroll"><table><thead><tr>${columnas.map(th).join('')}</tr></thead>
    <tbody>${filas.map((l, i) => `<tr data-texto="${esc(sinTildes(`${l.nombre} ${nombreNicho(l.nicho)} ${l.localidad || ''}`))}"${i >= visibles ? ' hidden' : ''}>${columnas.map((k) => td(k, l)).join('')}</tr>`).join('')}</tbody></table></div>
    ${filas.length > visibles ? `<p><button type="button" class="boton chico" data-traza-mas data-visibles="${visibles}">Ver todos (${num(filas.length)})</button></p>` : ''}
    ${lista.length > filas.length ? `<p class="tenue">Se muestran los 300 más recientes. El resto, en <a href="#crm">Todos los negocios</a>.</p>` : ''}
  </div>`;
}
function filtrarTraza(caja) {
  const q = sinTildes($('[data-traza-buscar]', caja)?.value || '').trim();
  const todos = caja.dataset.todos === '1';
  const visibles = Number($('[data-traza-mas]', caja)?.dataset.visibles || 15);
  let n = 0;
  for (const tr of $$('tbody tr', caja)) {
    const coincide = !q || tr.dataset.texto.includes(q);
    if (coincide) n++;
    tr.hidden = !coincide || (!q && !todos && n > visibles);
  }
  const mas = $('[data-traza-mas]', caja);
  if (mas) mas.hidden = todos || Boolean(q);
  const cuentaEl = $('[data-traza-cuenta]', caja);
  if (cuentaEl) cuentaEl.textContent = q ? (n ? `${cuenta(n, 'coincide', 'coinciden')}.` : 'Ninguno coincide.') : todos ? `Todos: ${num($$('tbody tr', caja).length)}.` : `Los ${num(visibles)} más recientes de ${num($$('tbody tr', caja).length)}.`;
}

/* ---------- tareas largas en tandas ---------- */
let TAREA = null;
async function enTandas(items, tamano, paralelas, trabajo, alAvanzar) {
  TAREA = { cancelar: false };
  let hechos = 0;
  const tandas = [];
  for (let i = 0; i < items.length; i += tamano) tandas.push(items.slice(i, i + tamano));
  for (let i = 0; i < tandas.length; i += paralelas) {
    if (TAREA.cancelar) break;
    await Promise.all(tandas.slice(i, i + paralelas).map(async (t) => { await trabajo(t); hechos += t.length; alAvanzar?.(hechos, items.length); }));
    guardar();
  }
  const cancelada = TAREA.cancelar;
  TAREA = null;
  return cancelada;
}
function progreso(id, hechos, total, texto) {
  const barra = document.getElementById(`${id}-barra`);
  if (barra) barra.style.width = `${Math.round((hechos / Math.max(total, 1)) * 100)}%`;
  const t = document.getElementById(`${id}-texto`);
  if (t) t.textContent = texto ?? `${hechos} de ${total}`;
}
function log(id, texto) {
  const el = document.getElementById(`${id}-log`);
  if (!el) return;
  el.hidden = false;
  el.textContent = `${texto}\n${el.textContent}`.slice(0, 6000);
}
const bloqueProgreso = (id) => `<div class="progreso" id="${id}-prog" hidden><div id="${id}-barra"></div></div><p id="${id}-texto" class="tenue"></p><pre class="registro" id="${id}-log" hidden></pre>`;

/* =========================================================================================
   VISTAS
   ========================================================================================= */

/* ---------- el proceso: los 5 pasos, qué conviene hacer ahora y la ayuda de cada pantalla ---------- */
// Una sola fuente para el menú, la cabecera de cada paso, la Guía y el tutorial.
const PROCESO = [
  { id: 'buscar', t: 'Buscar negocios',
    que: 'Busca en Google Maps negocios del país, la zona y los rubros que elijas, y los suma a la lista con su teléfono, web y reseñas. Los que ya están no se repiten.',
    cuando: 'Cuando se acaban los negocios para contactar (Hoy te avisa). De a tandas chicas: de 1 a 3 rubros en una zona.',
    cuandoNo: 'Si todavía hay webs sin revisar o mensajes listos sin mandar: primero terminá eso. No busques todo de una: se gasta el cupo del día y la lista se llena de negocios que no vas a llegar a contactar.',
    limites: 'Google da 1.000 búsquedas gratis por mes y las limitamos a 30 por día, contando las de los dos. Cada localidad por cada búsqueda es una (con 2 o 3 páginas, cuenta 2 o 3). El día de Google arranca a las 4 o 5 de la mañana de Argentina. El panel no deja empezar una búsqueda que no entra.' },
  { id: 'auditar', t: 'Revisar sus webs',
    que: 'Entra a la web de cada negocio y anota qué tiene mal: si no se ve bien en el celular, si no es segura, si parece abandonada, si no tiene WhatsApp. Con eso y sus reseñas le pone una prioridad de 0 a 100.',
    cuando: 'Justo después de buscar. Si en Buscar quedó tildado "Revisar las webs al terminar", ya se hizo solo.',
    cuandoNo: 'No hace falta volver a revisar los ya revisados. PageSpeed no lo uses con cientos: tarda unos 20 segundos por web.',
    limites: 'Gratis. PageSpeed también (Google da 25.000 por día), pero es lento. Sin PageSpeed, son unos minutos cada 100 negocios.' },
  { id: 'analizar', t: 'Preparar mensajes',
    que: 'Para los negocios prioritarios escribe el mensaje de WhatsApp (y el email, si tienen) y arma su demo: una web de muestra con su nombre, sobre la plantilla de su rubro si hay una cargada en Plantillas. Con Claude sale personalizado; sin clave, con textos base.',
    cuando: 'Solo para los que vas a contactar en uno o dos días: el panel te sugiere cuántos. A la noche en modo batch (mitad de precio) para el día siguiente, o en el momento (directo).',
    cuandoNo: 'Si ya tenés mensajes listos para el lote de hoy. Preparar de más es plata tirada con Claude y los datos se desactualizan. No hace falta rehacer los ya preparados.',
    limites: 'Con plantillas, gratis. Con Claude, alrededor de 1 centavo de dólar por negocio y la mitad en batch: el panel muestra la estimación antes de empezar. El batch suele tardar menos de una hora (puede llegar a 24).' },
  { id: 'lote', t: 'Contactar',
    que: 'Junta los seguimientos de hoy y los negocios nuevos con mejor prioridad, con el mensaje y la demo listos. Vos mandás cada uno a mano.',
    cuando: 'Todos los días hábiles, primero los seguimientos. Para cada negocio: mirar la demo, mandar el WhatsApp y tocar "Marcar contactado".',
    cuandoNo: 'No mandes sin mirar la demo y el mensaje. Si el panel avisa que tu socio ya lo contactó, no lo repitas. Nada de envíos masivos ni desde tu WhatsApp personal.',
    limites: 'Recomendado: hasta 30 por día por número (es el tamaño del lote, en Configuración). Si muchos te bloquean o te reportan, WhatsApp puede suspender el número. Los seguimientos se agendan solos a los 3 y 7 días.' },
  { id: 'planilla', t: 'Seguimiento',
    que: 'La lista de todos los contactados: en qué quedó cada uno, quién lo tiene, cuándo volver a escribirle, notas y cómo va su web. La ven los dos al mismo tiempo.',
    cuando: 'Cada vez que alguien responde, después de cada llamada y al final del día.',
    cuandoNo: 'No hace falta pasar a "Contactado" a mano los que mandaste desde Contactar: el botón ya lo hace.',
    limites: 'Sin límites ni costo.' },
];
const pasoDe = (id) => PROCESO.find((p) => p.id === id);
const numeroPaso = (id) => PROCESO.findIndex((p) => p.id === id) + 1;
const cuenta = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`;

const tamanoLote = () => Number(E.ajustes.tamano_lote) || 30;
const listosParaContactar = (L) => L.filter((l) => l.analisis && l.pipeline.etapa === 'nuevo' && prioridad(l) >= umbral());
const seguimientosHoy = (L) => L.filter((l) => l.pipeline.etapa === 'contactado' && l.pipeline.proximo && l.pipeline.proximo <= hoy() && l.analisis);
const enConversacion = (L) => L.filter((l) => ['respondio', 'llamada', 'propuesta'].includes(l.pipeline.etapa));

// Búsquedas de Google usadas hoy y en el mes: las de la base (de los dos) o, sin base, las de este navegador.
function usoGoogle() {
  const lim = CONF?.limites || { diario: LIMITE_DIARIO, mes: CUPO_PLACES };
  const u = CONF?.uso || { hoy: usoHoy(), mes: usoPlaces() };
  return { hoy: u.hoy, mes: u.mes, diario: lim.diario, cupoMes: lim.mes, restan: Math.max(0, Math.min(lim.diario - u.hoy, lim.mes - u.mes)), compartido: Boolean(CONF?.uso) };
}

function estadoProceso() {
  const L = leads();
  const mios = L.filter((l) => filtroResponsable(l, 'mios'));
  return {
    L,
    seg: seguimientosHoy(mios).length,
    listos: listosParaContactar(mios).length,
    hechosHoy: L.filter((l) => l.pipeline.contactado_el === hoy() && (l.pipeline.contacto_por || '') === (E.ajustes.quien || '')).length,
    sinAuditar: L.filter((l) => !l.auditoria).length,
    batch: E.batches.filter((b) => !b.procesado).length,
    porPreparar: candidatosAnalisis(false).length,
    // Listos para contactar con el mensaje y la demo de antes de las plantillas nuevas.
    viejos: listosParaContactar(mios).filter(esViejo).length,
    // Del lote de hoy (lo que muestra Contactar), los que tienen textos base aunque ahora hay Claude.
    baseLote: CONF?.claves.anthropic ? (() => { const cola = colaContactar(); return conTextosBase().filter((l) => (cola.get(l.id) ?? Infinity) < tamanoLote()).length; })() : 0,
    // Los referidos de Maná también se conversan y se venden: cuentan acá (no en el embudo de la prospección).
    conversacion: enConversacion(todos()).length,
    referidos: referidosNuevos().length,
    lote: tamanoLote(),
    u: usoGoogle(),
  };
}

// La conducción: lo que conviene hacer ahora, en orden de importancia.
function siguientePaso(s = estadoProceso()) {
  const faltanHoy = s.lote - s.hechosHoy;
  if (!s.L.length && CONF && !CONF.claves.google) return { id: 'config', titulo: 'Falta la clave de Google', texto: 'Sin ella no se puede buscar. Se carga en Vercel; mientras tanto se puede importar un CSV en Buscar.', boton: 'Ver qué falta' };
  // Escribieron ellos: esperan respuesta y ya saben qué quieren. Van antes que todo.
  if (s.referidos) return { id: 'planilla', pestana: 'referidos', titulo: `Respondé ${cuenta(s.referidos, 'referido de Maná', 'referidos de Maná')}`, texto: 'Escribieron por el formulario del sitio de Maná contando qué necesitan. Respondé hoy y por donde prefieren: el botón ya arma el saludo.', boton: 'Ir a Referidos' };
  if (s.viejos && !TAREA) return { id: 'inicio', accion: 'limpieza', titulo: `Rehacé ${cuenta(s.viejos, 'mensaje y demo viejos', 'mensajes y demos viejos')}`, texto: 'Están listos para contactar pero se prepararon antes de las plantillas nuevas. Antes de mandarlos, rehacelos: cada negocio queda con la plantilla de su tipo. Lo ya contactado no se toca.', boton: 'Limpiar y rehacer' };
  if (s.seg) return { id: 'lote', titulo: `Hacé ${cuenta(s.seg, 'seguimiento', 'seguimientos')}`, texto: 'Son negocios que contactaste hace unos días y no respondieron. Van primero: el segundo mensaje suele traer respuestas que el primero no trajo.', boton: 'Ir a Contactar' };
  if (s.baseLote && !TAREA) return { id: 'analizar', bloque: 'bloque-rehacer', titulo: `Rehacé con Claude ${cuenta(s.baseLote, 'mensaje', 'mensajes')} del lote de hoy`, texto: `Están listos para mandar, pero se prepararon sin Claude: ni el mensaje ni la demo dicen algo propio del negocio. Con Claude salen con lo que dice su web (unos USD ${num(costoEstimado(s.baseLote), 2)}).`, boton: 'Ir a rehacerlos' };
  if (s.listos && faltanHoy > 0) return { id: 'lote', titulo: `Contactá ${cuenta(Math.min(s.listos, faltanHoy), 'negocio', 'negocios')}`, texto: `Ya tienen el mensaje y la demo listos. Hoy llevás ${num(s.hechosHoy)} de ${num(s.lote)}.`, boton: 'Ir a Contactar' };
  if (s.batch) return { id: 'analizar', titulo: 'Traé los mensajes del batch', texto: 'Hay un pedido a Claude en proceso. Tocá "Traer resultados": si todavía no terminó, el panel te avisa.', boton: 'Ir a Preparar mensajes' };
  if (s.sinAuditar) return { id: 'auditar', titulo: `Revisá ${cuenta(s.sinAuditar, 'web', 'webs')}`, texto: 'Son negocios encontrados que todavía no tienen prioridad. Es gratis.', boton: 'Ir a Revisar webs' };
  if (s.porPreparar && s.listos < s.lote) return { id: 'analizar', titulo: `Prepará los mensajes de ${cuenta(Math.min(s.porPreparar, s.lote - s.listos), 'negocio', 'negocios')}`, texto: 'Son los más prioritarios que todavía no tienen mensaje. Prepará solo lo que vas a mandar.', boton: 'Ir a Preparar mensajes' };
  if (s.listos) return { id: 'planilla', titulo: 'El lote de hoy está hecho', texto: `Contactaste ${num(s.hechosHoy)} hoy. Lo que quedó listo sigue mañana. Mientras, respondé y anotá en Seguimiento.`, boton: 'Ir a Seguimiento' };
  if (!s.u.restan) return { id: 'planilla', titulo: 'Hoy no quedan búsquedas', texto: `Se usaron las búsquedas de Google ${s.u.hoy >= s.u.diario ? 'de hoy. Mañana, desde las 4 o 5 de la mañana, se puede buscar de nuevo' : 'del mes. El mes que viene se puede buscar de nuevo'}. Mientras, seguí las conversaciones.`, boton: 'Ir a Seguimiento' };
  return { id: 'buscar', titulo: 'Buscá negocios nuevos', texto: `No quedan negocios para contactar ni para preparar. Hoy quedan ${cuenta(s.u.restan, 'búsqueda', 'búsquedas')} de Google.`, boton: 'Ir a Buscar' };
}

function estadoDePaso(id, s) {
  if (id === 'buscar') return `Hoy quedan ${num(s.u.restan)} de ${num(s.u.diario)} búsquedas`;
  if (id === 'auditar') return s.sinAuditar ? `${num(s.sinAuditar)} sin revisar` : 'Al día';
  if (id === 'analizar') return s.batch ? 'Hay un batch en proceso' : s.baseLote ? `${num(s.baseLote)} del lote para rehacer con Claude` : s.porPreparar ? `${num(s.porPreparar)} prioritarios sin mensaje` : 'Al día';
  if (id === 'lote') return `${cuenta(s.seg, 'seguimiento', 'seguimientos')} y ${num(s.listos)} listos. Hoy: ${num(s.hechosHoy)} de ${num(s.lote)}`;
  return `${num(s.conversacion)} en conversación${s.referidos ? ` y ${cuenta(s.referidos, 'referido nuevo', 'referidos nuevos')}` : ''}`;
}

// Menú: lo pendiente de cada paso y cuál toca ahora.
function pintarNav() {
  clearTimeout(pintarNav.t);
  if ($('#app').hidden) return;
  const s = estadoProceso();
  const sig = siguientePaso(s);
  const pendientes = {
    auditar: s.sinAuditar,
    analizar: s.batch || s.baseLote || Math.min(s.porPreparar, Math.max(0, s.lote - s.listos)),
    lote: s.seg + Math.min(s.listos, Math.max(0, s.lote - s.hechosHoy)),
    planilla: s.conversacion + s.referidos,
  };
  for (const a of $$('.lateral [data-nav]')) {
    const id = a.dataset.nav;
    a.classList.toggle('ahora', id === sig.id);
    const c = a.querySelector('.cuenta-nav');
    if (!c) continue;
    c.textContent = pendientes[id] ? num(pendientes[id]) : '';
    c.title = pendientes[id] ? `${num(pendientes[id])} pendientes` : '';
  }
}
const programarNav = () => { clearTimeout(pintarNav.t); pintarNav.t = setTimeout(pintarNav, 300); };

const botonAyuda = (id) => `<button type="button" class="boton chico boton-ayuda" data-tour="${id}">Cómo se usa esta pantalla</button>`;
const ayudaCerrada = (id) => { try { return localStorage.getItem(`radar-ayuda-${id}`) === 'cerrada'; } catch { return false; } };

// Cabecera de cada paso: número, qué hace, qué conviene hacer ahora y cuándo sí, cuándo no y límites.
function cabeceraPaso(id, extra = '') {
  const p = pasoDe(id);
  const sig = siguientePaso();
  return `
  <div class="cabecera"><div><p class="paso-num">Paso ${numeroPaso(id)} de ${PROCESO.length}</p><h1>${p.t}</h1><p>${p.que}</p></div><div class="cabecera-acciones">${extra}${botonAyuda(id)}</div></div>
  ${sig.id !== id ? `<p class="banner-proximo">Ahora conviene: <b>${esc(sig.titulo)}</b>. ${sig.accion === 'limpieza' ? `<button type="button" class="enlace-chico" data-limpieza>${esc(sig.boton)} →</button>` : `<a href="#${sig.id}"${sig.bloque ? ` data-ir-bloque="${sig.bloque}"` : ''}${sig.pestana ? ` data-abrir-pestana="${sig.pestana}"` : ''}>${esc(sig.boton)} →</a>`}</p>` : ''}
  <details class="ayuda-paso" data-ayuda="${id}"${ayudaCerrada(id) ? '' : ' open'}>
    <summary>Cuándo usar este paso, cuándo no y sus límites</summary>
    <div class="ayuda-grilla">
      <div><h3>Cuándo sí</h3><p>${p.cuando}</p></div>
      <div><h3>Cuándo no</h3><p>${p.cuandoNo}</p></div>
      <div><h3>Límites y costo</h3><p>${p.limites}</p></div>
    </div>
  </details>`;
}
function pieDePaso(id) {
  const i = PROCESO.findIndex((p) => p.id === id);
  const ant = PROCESO[i - 1];
  const sig = PROCESO[i + 1];
  return `<nav class="pie-paso" aria-label="Pasos">
    ${ant ? `<a class="boton" href="#${ant.id}">← ${i}. ${ant.t}</a>` : '<span></span>'}
    ${sig ? `<a class="boton primario" href="#${sig.id}">Siguiente: ${i + 2}. ${sig.t} →</a>` : '<a class="boton primario" href="#inicio">Volver a Hoy →</a>'}
  </nav>`;
}

/* ---------- tutorial ---------- */
const TOURS = {
  general: [
    { titulo: 'Bienvenidos a Radar', texto: '<p>En dos minutos te muestro cómo se usa. El trabajo tiene <b>5 pasos</b> y el panel te va diciendo cuál toca.</p><p>Avanzá con <b>Siguiente</b> o con las flechas del teclado. Podés salir con Esc y volver a verlo cuando quieras.</p>' },
    { el: '#nav-proceso', titulo: 'Los 5 pasos, en orden', texto: '<p><b>1</b> Buscar negocios, <b>2</b> revisar sus webs, <b>3</b> preparar los mensajes, <b>4</b> contactarlos y <b>5</b> seguir cada conversación.</p><p>El número a la derecha es lo pendiente de cada paso. El que conviene hacer ahora aparece marcado.</p>' },
    { vista: 'inicio', el: '#proximo-paso', titulo: 'Hoy: tu próximo paso', texto: '<p>Empezá siempre acá. El panel mira cómo está todo y te dice qué hacer ahora, en orden de importancia: primero los seguimientos, después los mensajes listos, después preparar más y recién al final buscar negocios nuevos.</p><p>Si dudás, tocá este botón y te lleva.</p>' },
    { vista: 'inicio', el: '#carril', titulo: 'Cómo viene cada paso', texto: '<p>Lo pendiente en cada uno y las búsquedas de Google que quedan hoy.</p>' },
    { vista: 'inicio', el: '#tareas', titulo: 'Qué hay que hacer', texto: '<p>Todo lo pendiente, en orden, con lo que queda de cada cupo más abajo.</p>' },
    { vista: 'buscar', el: '#donde-buscar', titulo: 'Paso 1: dónde buscar', texto: '<p>Elegí país y zona. Si la ciudad no está, elegí "Otra ciudad o barrio" y escribila.</p>' },
    { vista: 'buscar', el: '#rubros', titulo: 'Qué rubros', texto: '<p>Tildá de 1 a 3 rubros. Arriba de la lista podés filtrarla (por ejemplo, "dentista") o escribir uno que no esté.</p>' },
    { vista: 'buscar', el: '#resumen-busqueda', titulo: 'Antes de buscar, mirá esto', texto: '<p>Dice cuántas búsquedas de Google va a usar y cuántas quedan hoy. Son <b>30 por día y 1.000 por mes, contando las de los dos</b>: es lo que Google da gratis.</p><p>Si la búsqueda no entra, el botón no se activa: achicala con menos rubros, una sola zona o el modo muestra.</p>' },
    { vista: 'buscar', el: '#opcion-revisar', titulo: 'Revisión automática', texto: '<p>Con esto tildado, al terminar de buscar el panel revisa solo las webs de los negocios nuevos (el paso 2). Es gratis.</p>' },
    { vista: 'auditar', el: '#form-auditar', titulo: 'Paso 2: revisar webs', texto: '<p>Entra a la web de cada negocio y le pone una prioridad de 0 a 100: más alta si la web está mal y el negocio tiene muchas reseñas. Casi siempre ya se hizo sola después de buscar.</p><p>PageSpeed mide la velocidad y saca una captura del celular, pero tarda: usalo con pocos.</p>' },
    { vista: 'analizar', el: '#form-analizar', titulo: 'Paso 3: preparar mensajes', texto: '<p>Escribe el mensaje y arma la demo de los más prioritarios. Prepará solo los que vas a mandar: el panel sugiere la cantidad y muestra el costo antes de empezar.</p><p><b>Directo</b>: al momento. <b>Batch</b>: mitad de precio pero tarda, ideal a la noche para el día siguiente.</p>' },
    { vista: 'lote', el: '#lote-pasos', titulo: 'Paso 4: contactar', texto: '<p>Para cada negocio: mirá la demo, tocá WhatsApp (se abre con el mensaje escrito), mandalo y tocá <b>Marcar contactado</b>.</p><p>Ese último toque es importante: agenda los seguimientos a los 3 y 7 días y le avisa a tu socio que ya está hecho.</p>' },
    { vista: 'planilla', el: '.pestanas', titulo: 'Paso 5: seguimiento', texto: '<p>Cada negocio contactado pasa por estas pestañas. Cuando alguien responde, cambiá el Estado. Anotá notas y quién lo tiene a cargo: tu socio lo ve en segundos.</p>' },
    { el: '#btn-tutorial', titulo: 'La ayuda, siempre a mano', texto: '<p>Desde acá volvés a ver este recorrido. Y en cada pantalla, el botón <b>Cómo se usa esta pantalla</b> explica solo esa parte.</p>' },
    { titulo: 'Listo', texto: '<p>La regla es simple: <b>entrá a Hoy y hacé lo que dice el próximo paso</b>.</p><p>Todo lo que gasta plata o cupo te avisa antes, y lo que no entra en el cupo no se puede empezar.</p>' },
  ],
  inicio: [
    { vista: 'inicio', el: '#proximo-paso', titulo: 'Tu próximo paso', texto: '<p>Lo que conviene hacer ahora. Tocá el botón y te lleva a la pantalla justa.</p>' },
    { vista: 'inicio', el: '#carril', titulo: 'Los 5 pasos', texto: '<p>Cómo viene cada uno. Tocá cualquiera para ir.</p>' },
    { vista: 'inicio', el: '#tablero', titulo: 'Los números de hoy', texto: '<p>Cuántos negocios hay listos para contactar, para cuántos días de trabajo alcanzan, cómo va el lote de hoy y quiénes abrieron su demo.</p>' },
    { vista: 'inicio', el: '#tareas', titulo: 'Qué hay que hacer', texto: '<p>La lista completa, en orden. Lo hecho queda tildado; lo pendiente te lleva a la pantalla justa.</p>' },
    { vista: 'inicio', el: '#avisos', titulo: 'Para tener en cuenta', texto: '<p>Lo que falta configurar o salió mal (por ejemplo, la base o la planilla de Google).</p>', opcional: true },
    { vista: 'inicio', el: '#tablero-contactos', titulo: 'Contactos que quedan', texto: '<p>De dónde salen los próximos: los listos para mandar, los prioritarios sin mensaje y las webs sin revisar. Con menos de 3 días de trabajo, toca buscar.</p>' },
    { vista: 'inicio', el: '#tablero-cupos', titulo: 'Cupos y servicios', texto: '<p>Lo que queda de las búsquedas de Google (del día y del mes), el espacio de la base y lo gastado en Claude.</p>' },
    { vista: 'inicio', el: '#ultimos-preparados', titulo: 'Lo último preparado', texto: '<p>Los últimos mensajes, con la plantilla de su demo y dónde está cada negocio. "Ver todos" lleva a la lista completa.</p>', opcional: true },
    { vista: 'inicio', el: '#tablero-demos', titulo: 'Demos', texto: '<p>Qué plantilla usa cada demo, qué rubros no tienen una propia (con el botón para armarla) y, si hay mensajes viejos o sin Claude, el botón para rehacerlos.</p>' },
  ],
  buscar: [
    { vista: 'buscar', el: '#donde-buscar', titulo: 'País y zona', texto: '<p>El país define el idioma y el tono de los mensajes. "Todas las zonas" busca en todas las ciudades de la lista (gasta más); mejor una zona por vez.</p>' },
    { vista: 'buscar', el: '#rubros', titulo: 'Rubros', texto: '<p>Tildá de 1 a 3. "todos" marca una categoría entera (cuidado: gasta mucho).</p>' },
    { vista: 'buscar', el: '.elegir-rubros > .fila', titulo: 'Filtrar u otro rubro', texto: '<p>El filtro encuentra el rubro aunque lo escribas distinto (fontanero, plomero o plumber). Si no está, escribilo en "Otro rubro", en el idioma de la búsqueda.</p>' },
    { vista: 'buscar', el: '#campo-modo', titulo: 'Modo y páginas', texto: '<p><b>Muestra</b>: las 2 búsquedas principales de cada rubro y 20 resultados por búsqueda. Alcanza casi siempre. <b>Completo</b> usa todas las búsquedas del rubro y hasta 3 páginas: gasta mucho más.</p>' },
    { vista: 'buscar', el: '#resumen-busqueda', titulo: 'Cuánto gasta', texto: '<p>Cada localidad por cada búsqueda es una búsqueda de Google. Quedan 30 por día y 1.000 por mes entre los dos; el día de Google arranca a las 4 o 5 de la mañana. Si no entra, el botón no se activa.</p>' },
    { vista: 'buscar', el: '#opcion-revisar', titulo: 'Revisar al terminar', texto: '<p>Dejalo tildado: al terminar revisa las webs de los nuevos y te deja todo listo para preparar los mensajes.</p>' },
    { vista: 'buscar', el: '#bloque-encontrados', titulo: 'Lo que se encontró', texto: '<p>Los últimos negocios encontrados, con quién los buscó, con qué búsqueda y dónde está cada uno ahora. Tocá un nombre para ver todo su recorrido.</p>' },
    { vista: 'buscar', el: '#bloque-csv', titulo: 'Importar un CSV', texto: '<p>Si conseguís una lista en otro lado (Outscraper, Apify, una planilla), se carga acá. No gasta búsquedas.</p>' },
  ],
  auditar: [
    { vista: 'auditar', el: '#pendientes-auditar', titulo: 'Qué falta revisar', texto: '<p>Los negocios encontrados que todavía no tienen prioridad.</p>' },
    { vista: 'auditar', el: '#campo-psi', titulo: 'PageSpeed', texto: '<p>Mide la velocidad real en el celular y guarda una captura que después usa Claude. Tarda unos 20 segundos por web: usalo con los pocos que vas a contactar.</p>' },
    { vista: 'auditar', el: '#btn-auditar', titulo: 'Revisar', texto: '<p>Revisa primero los que tienen más reseñas. Se puede detener en cualquier momento: lo revisado queda guardado.</p>' },
    { vista: 'auditar', el: '#bloque-revisadas', titulo: 'Qué se revisó', texto: '<p>Cada web revisada, la última primero: qué tiene mal, la prioridad que le quedó y a dónde pasó el negocio (a Preparar mensajes o debajo de la prioridad mínima).</p>' },
  ],
  analizar: [
    { vista: 'analizar', el: '#cantidad-analizar', titulo: 'Cuántos', texto: '<p>El panel sugiere lo que falta para completar el lote de hoy. Más que eso suele ser desperdicio.</p>' },
    { vista: 'analizar', el: '#campo-modo-analisis', titulo: 'Directo o batch', texto: '<p><b>Directo</b>: listo en un minuto, para mandar hoy. <b>Batch</b>: mitad de precio, pero tarda (suele ser menos de una hora, puede llegar a 24). Ideal a la noche para el día siguiente.</p>' },
    { vista: 'analizar', el: '#costo-analisis', titulo: 'Cuánto cuesta', texto: '<p>La estimación antes de empezar. Sin clave de Claude es gratis porque se usan plantillas. El costo real queda registrado abajo, en Consumo.</p>' },
    { vista: 'analizar', el: '#previa-analizar', titulo: 'Con qué plantilla', texto: '<p>Antes de empezar, qué plantilla le toca a cada uno y qué rubros no tienen una propia (sus demos salen genéricas). Si son muchos, conviene armar la plantilla primero.</p>', opcional: true },
    { vista: 'analizar', el: '#bloque-preparados', titulo: 'Dónde quedó cada mensaje', texto: '<p>Todos los mensajes preparados, el último primero: cuándo y quién, con qué plantilla, si la demo está <b>a su medida</b> (plantilla de su rubro y textos de Claude) y dónde está el negocio ahora. Tocá el nombre para leer el mensaje.</p>' },
    { vista: 'analizar', el: '#bloque-batches', titulo: 'Batches', texto: '<p>Si mandaste un batch, volvé acá y tocá <b>Traer resultados</b>. Hoy te avisa cuando hay uno pendiente.</p>' },
  ],
  lote: [
    { vista: 'lote', el: '#lote-pasos', titulo: 'Cómo se contacta', texto: '<p>Tres toques por negocio: ver la demo, mandar el WhatsApp y marcar contactado.</p>' },
    { vista: 'lote', el: '#filtro-lote', titulo: 'De quién', texto: '<p>"Míos y sin asignar" evita escribirle a un negocio que tiene tu socio.</p>' },
    { vista: 'lote', el: '.tarjeta textarea', titulo: 'El mensaje', texto: '<p>Se puede editar antes de mandarlo. El link de la demo ya está adentro.</p>', opcional: true },
    { vista: 'lote', el: '.tarjeta .botones', titulo: 'Mandar', texto: '<p><b>WhatsApp</b> abre la conversación con el mensaje escrito. Al lado dice qué tan seguro es que ese número tenga WhatsApp. Si no tiene, usá Llamar o Email.</p>', opcional: true },
    { vista: 'lote', el: '.tarjeta [data-accion="contactado"]', titulo: 'Y marcar', texto: '<p>Después de mandar, tocá <b>Marcar contactado</b>: agenda el seguimiento y lo saca de la lista.</p>', opcional: true },
  ],
  planilla: [
    { vista: 'planilla', el: '.pestanas', titulo: 'Las etapas', texto: '<p>Para contactar, contactados, en conversación, clientes y descartados. Cada negocio se mueve solo cuando cambiás su Estado.</p>' },
    { vista: 'planilla', el: '#filtros-planilla', titulo: 'Buscar y filtrar', texto: '<p>Por nombre, localidad o nota, y por quién lo tiene a cargo. "Descargar para Excel" baja lo que estás viendo.</p>' },
    { vista: 'planilla', el: '.hoja thead', titulo: 'Las columnas', texto: '<p>Se edita en la misma celda: estado, quién contactó, fechas, a cargo, cómo va su web y notas (Enter para guardar la nota). Tocá un título para ordenar.</p>', opcional: true },
  ],
  crm: [
    { vista: 'crm', el: '#filtros-crm', titulo: 'Todos los negocios', texto: '<p>Los encontrados, revisados o no, con su etapa, cuándo se preparó su mensaje, con qué plantilla y dónde está. Filtrá por paso ("Con demo genérica o a medias", por ejemplo) u ordená por lo más reciente para encontrar lo último que hiciste. Tocá cualquiera para ver su detalle y su recorrido.</p>' },
  ],
  brecha: [
    { vista: 'brecha', el: '.vista .bloque', titulo: 'Dónde hay más oportunidad', texto: '<p>Qué rubros y zonas tienen peores webs y más negocios prioritarios. Sirve para decidir qué buscar la próxima vez.</p>', opcional: true },
  ],
  config: [
    { vista: 'config', el: '#form-ajustes', titulo: 'Cómo firmamos', texto: '<p>Tu nombre, la firma y la marca van en cada mensaje. <b>Prioridad mínima</b>: desde qué puntaje un negocio vale la pena. <b>Tamaño del lote</b>: cuántos contactás por día.</p>' },
    { vista: 'config', el: '#bloque-limites', titulo: 'Límites de Google', texto: '<p>Cuántas búsquedas se usaron hoy y en el mes, entre los dos.</p>' },
    { vista: 'config', el: '#bloque-datos', titulo: 'Datos', texto: '<p>Copias de seguridad y borrado. Borrar todo pide escribir BORRAR para que no pase por error.</p>' },
  ],
  plantillas: [
    { vista: 'plantillas', el: '#faltan-plantilla', titulo: 'Qué rubros necesitan una', texto: '<p>Los rubros con negocios para contactar que no tienen plantilla propia, el que más tiene primero. "Instrucciones para la IA" te da el pedido listo para ese rubro y "Cargar la plantilla" la sube.</p>' },
    { vista: 'plantillas', el: '#bloque-plantillas', titulo: 'Plantillas de demo', texto: '<p>Páginas completas por rubro, armadas por nosotros. La demo de cada negocio sale de la plantilla de su rubro, con su nombre, su contacto, su ciudad, los textos de su mensaje y el color de su marca.</p>' },
    { vista: 'plantillas', el: '#btn-nueva-plantilla', titulo: 'Agregar una', texto: '<p>Subí el archivo HTML, pegá el código o traela de un link. Elegí los rubros y probala con un negocio real antes de guardar.</p>' },
    { vista: 'plantillas', el: '#cobertura', titulo: 'Qué rubros tienen', texto: '<p>Cada rubro, en español y en inglés, con la plantilla que usa. Los que no tienen salen con la demo básica.</p><p>"Conviene armar primero" marca los rubros con más negocios para contactar.</p>' },
    { vista: 'plantillas', el: '#como-plantilla', titulo: 'Cómo armarla', texto: '<p>Las instrucciones para pegarle a la IA con la que armes la página, así queda lista para que Radar la adapte a cada negocio.</p>' },
  ],
  guia: [
    { vista: 'guia', el: '#guia-pasos .paso-guia', titulo: 'El manual', texto: '<p>Cada paso explicado: qué hace, cuándo usarlo, cuándo no y sus límites. Más abajo, las preguntas frecuentes sobre cupos y costos, y después la estrategia: números, rubros, oferta y cómo hacer la llamada.</p>' },
  ],
};

// Abre una pantalla y espera a que esté dibujada (el tutorial la necesita antes de iluminar algo).
let saltearHash = null;
async function irA(vista) {
  if (vistaActual() === vista && $('#vista').dataset.vista === vista) return;
  if (vistaActual() !== vista) { saltearHash = vista; location.hash = vista; }
  await mostrar();
}
function lanzarTour(nombre) {
  const pasos = TOURS[nombre];
  if (!pasos) return;
  if ($('#detalle').open) $('#detalle').close();
  iniciarTour(pasos, {
    irA,
    alTerminar: () => {
      try { localStorage.setItem('radar-tutorial-visto', '1'); } catch { /* se vuelve a ofrecer */ }
      if (repintar.pendiente) repintar();
    },
  });
}

/* ---------- Guía ---------- */
function vistaGuia() {
  return $('#tpl-guia').innerHTML;
}
function montarGuia() {
  $('#guia-pasos').innerHTML = PROCESO.map((p, i) => `<section class="paso-guia">
    <h3><span class="num">${i + 1}</span> ${p.t} <a href="#${p.id}">Ir</a></h3>
    <p>${p.que}</p>
    <dl><dt>Cuándo sí</dt><dd>${p.cuando}</dd><dt>Cuándo no</dt><dd>${p.cuandoNo}</dd><dt>Límites y costo</dt><dd>${p.limites}</dd></dl>
  </section>`).join('');

  const form = $('#calc-embudo');
  const pintar = () => {
    const v = Object.fromEntries([...new FormData(form)].map(([k, x]) => [k, Number(x)]));
    for (const o of $$('output', form)) o.textContent = `${num(v[o.dataset.para])}${o.dataset.sufijo || ''}`;
    const contactos = v.contactos * v.dias;
    const respuestas = contactos * v.respuesta / 100;
    const llamadas = respuestas * v.llamada / 100;
    const ventas = llamadas * v.cierre / 100;
    const escalones = [['Contactos', contactos], ['Respuestas', respuestas], ['Llamadas', llamadas], ['Ventas', ventas]];
    const ancho = (x) => `${Math.max(6, Math.sqrt(x / Math.max(contactos, 1)) * 100)}%`;
    $('#embudo').innerHTML = escalones.map(([t, x]) => `<div class="escalon"><span>${t} por mes</span><div class="barra" style="width:${ancho(x)}">${num(x, x < 10 ? 1 : 0)}</div></div>`).join('')
      + `<div class="totales">
          <div><b>USD ${num(ventas * v.ticket)}</b><span>por mes en webs</span></div>
          <div><b>USD ${num(ventas * 12 * v.plan / 100 * v.mensual)}</b><span>por mes de planes, al cumplir un año</span></div>
          <div><b>${num(ventas * 12)}</b><span>webs vendidas en un año</span></div>
        </div><p class="tenue" style="font-size:.85rem;margin-top:.6rem">Las barras están en escala comprimida para que se vean las cuatro.</p>`;
  };
  form.addEventListener('input', pintar);
  pintar();

  const costo = $('#calc-costo');
  const pintarCosto = () => {
    const f = new FormData(costo);
    const porLead = f.get('modelo') === 'haiku' ? 0.0042 : 0.011;
    const factor = f.get('batch') ? 0.5 : 1;
    const mes = Number(f.get('leads') || 0) * 22 * porLead * factor;
    $('#resultado-costo').innerHTML = `<b>USD ${num(mes, 2)}</b> por mes, unos USD ${num(porLead * factor, 4)} por negocio analizado. Estimación: el panel registra el costo real de cada análisis.`;
  };
  costo.addEventListener('input', pintarCosto);
  costo.addEventListener('change', pintarCosto);
  pintarCosto();
}

/* ---------- Hoy: el próximo paso y el tablero ---------- */
// Medidor de un cupo: lo usado sobre el total. Cerca del tope cambia de color y lo dice en palabras.
function medidor(titulo, usado, total, detalle, nota = '') {
  const pct = total ? Math.min(100, (usado / total) * 100) : 0;
  const nivel = pct >= 90 ? 'critico' : pct >= 70 ? 'alerta' : '';
  const estado = nivel === 'critico' ? 'Casi sin cupo. ' : nivel === 'alerta' ? 'Queda poco. ' : '';
  return `<div class="medidor ${nivel}">
    <div class="medidor-cabeza"><span>${titulo}</span><b>${detalle}</b></div>
    <div class="medidor-pista" role="meter" aria-label="${esc(titulo)}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${usado}"><div style="width:${pct}%"></div></div>
    ${estado || nota ? `<p class="medidor-nota">${estado ? `<b>${estado}</b>` : ''}${nota}</p>` : ''}
  </div>`;
}
// Barras horizontales de una sola serie (un solo color): cuánto hay en cada fila, con el valor al final.
function barras(filas, tope = Math.max(1, ...filas.map((f) => f.n))) {
  return `<div class="barras">${filas.map((f) => `<div class="barra-fila">
    <span class="barra-titulo">${f.href ? `<a href="${f.href}">${esc(f.t)}</a>` : esc(f.t)}</span>
    <span class="barra-pista" title="${esc(f.t)}: ${num(f.n)}"><span class="barra-relleno" style="width:${f.n ? Math.max(1.2, (f.n / tope) * 100) : 0}%"></span></span>
    <span class="barra-valor">${num(f.n)}${f.nota ? ` <small>${f.nota}</small>` : ''}</span>
  </div>`).join('')}</div>`;
}
// Contactados por día en las últimas 2 semanas: una columna por día, el detalle al pasar el mouse (o con el teclado).
function columnasDias(L) {
  const dias = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); dias.push(fechaLocal(d)); }
  const porDia = Object.fromEntries(dias.map((d) => [d, 0]));
  for (const l of L) if (porDia[l.pipeline.contactado_el] !== undefined) porDia[l.pipeline.contactado_el]++;
  const max = Math.max(1, ...Object.values(porDia));
  const nombreDia = (f) => new Date(`${f}T12:00`).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'numeric' });
  const total = Object.values(porDia).reduce((a, b) => a + b, 0);
  return `<div class="columnas" role="list">${dias.map((f, i) => {
    const n = porDia[f];
    const etiqueta = n && (n === max || i === dias.length - 1);
    return `<div class="columna${f === hoy() ? ' hoy' : ''}" role="listitem" tabindex="0" data-tip="${esc(nombreDia(f))}: ${cuenta(n, 'contactado', 'contactados')}" aria-label="${esc(nombreDia(f))}: ${cuenta(n, 'contactado', 'contactados')}">
      ${etiqueta ? `<span class="columna-valor">${num(n)}</span>` : ''}<span class="columna-barra" style="height:${n ? Math.max(4, (n / max) * 100) : 0}%"></span></div>`;
  }).join('')}</div>
  <div class="columnas-eje"><span>${esc(nombreDia(dias[0]))}</span><span>Hoy</span></div>
  <p class="tenue">${total ? `${cuenta(total, 'negocio contactado', 'negocios contactados')} en 14 días, ${num(total / 14, 1)} por día.` : 'Todavía no se contactó a nadie en estas dos semanas.'}</p>`;
}

// Lo que hay que hacer, en orden: lo hecho queda tildado para ver de un vistazo qué falta.
function tareasDeHoy(s, t) {
  const faltanHoy = Math.max(0, s.lote - s.hechosHoy);
  const tareas = [
    { hecho: !s.seg, t: s.seg ? `Mandar ${cuenta(s.seg, 'seguimiento', 'seguimientos')}` : 'Seguimientos de hoy al día', x: 'Los que no respondieron al primer mensaje.', href: '#lote' },
    { hecho: !t.abrieron.length, t: t.abrieron.length ? `Escribirles o llamar a ${cuenta(t.abrieron.length, 'negocio que abrió', 'negocios que abrieron')} su demo` : 'Nadie abrió su demo sin respuesta', x: 'Abrieron la demo y todavía no respondieron: es el mejor momento.', href: '#tablero-vistas' },
    { hecho: !s.conversacion, t: s.conversacion ? `Responder a ${cuenta(s.conversacion, 'negocio en conversación', 'negocios en conversación')}` : 'Sin conversaciones pendientes', x: 'Respondieron, hay una llamada o una propuesta en curso.', href: '#planilla' },
    { hecho: !t.viejos.length, t: t.viejos.length ? `Rehacer ${cuenta(t.viejos.length, 'mensaje y demo viejos', 'mensajes y demos viejos')}` : 'Mensajes y demos al día', x: 'Preparados antes de las plantillas nuevas: el botón los limpia y los rehace.', boton: t.viejos.length ? '<button type="button" class="boton chico" data-limpieza>Limpiar y rehacer</button>' : '' },
    ...(CONF?.claves.anthropic ? [{ hecho: !s.baseLote, t: s.baseLote ? `Rehacer con Claude ${cuenta(s.baseLote, 'mensaje del lote de hoy', 'mensajes del lote de hoy')}` : 'El lote de hoy tiene los textos de Claude', x: `Los preparados sin Claude no dicen nada propio del negocio: conviene rehacerlos antes de mandarlos.${t.base.length > s.baseLote ? ` En total hay ${num(t.base.length)} sin mandar con textos base.` : ''}`, href: '#analizar', bloque: 'bloque-rehacer' }] : []),
    { hecho: !t.faltan.length, t: t.faltan.length ? `Armar la plantilla de ${nombreRubroIdioma(t.faltan[0])}` : 'Los rubros que vas a contactar tienen plantilla', x: t.faltan.length ? `${cuenta(t.faltan[0].n, 'negocio para contactar sale', 'negocios para contactar salen')} con ${[...t.faltan[0].usan].join(' o ')}.${t.faltan.length > 1 ? ` Hay ${cuenta(t.faltan.length - 1, 'rubro más', 'rubros más')} sin plantilla: mirá Demos, más abajo.` : ''}` : 'Cada demo sale con la página de su rubro.', boton: t.faltan.length ? botonArmar(t.faltan[0].nicho, 'Cómo armarla', 'boton chico') : '' },
    { hecho: !faltanHoy || !t.listos, t: !faltanHoy ? 'Lote de hoy completo' : t.listos ? `Contactar ${cuenta(Math.min(faltanHoy, t.listos), 'negocio', 'negocios')} más hoy` : 'No hay mensajes listos para contactar', x: `Hoy llevás ${num(s.hechosHoy)} de ${num(s.lote)}.`, href: '#lote' },
    { hecho: t.listos >= s.lote || !s.porPreparar, t: t.listos >= s.lote ? 'Mensajes listos para el lote' : s.porPreparar ? `Preparar ${cuenta(Math.min(s.porPreparar, s.lote - t.listos), 'mensaje', 'mensajes')}` : 'No hay prioritarios sin mensaje', x: 'Que siempre haya al menos un lote listo.', href: '#analizar' },
    { hecho: !s.sinAuditar, t: s.sinAuditar ? `Revisar ${cuenta(s.sinAuditar, 'web', 'webs')}` : 'Webs revisadas', x: 'Gratis: les pone la prioridad.', href: '#auditar' },
    { hecho: t.dias >= 3 || !s.u.restan, t: t.dias >= 3 ? `Hay negocios para ${cuenta(Math.floor(t.dias), 'día', 'días')}: no hace falta buscar` : s.u.restan ? 'Buscar negocios nuevos' : 'Hoy no quedan búsquedas de Google', x: `Conviene buscar cuando quedan menos de 3 días de trabajo. Hoy quedan ${cuenta(s.u.restan, 'búsqueda', 'búsquedas')}.`, href: '#buscar' },
  ];
  const pendientes = tareas.filter((x) => !x.hecho).length;
  return `<section class="bloque tareas" id="tareas" aria-labelledby="t-tareas">
    <h2 id="t-tareas">Qué hay que hacer${pendientes ? ` <span class="chip">${num(pendientes)} pendientes</span>` : ' <span class="chip ganado">todo al día</span>'}</h2>
    <ol>${tareas.map((x) => `<li class="${x.hecho ? 'hecho' : ''}"><span class="tilde" aria-hidden="true">${x.hecho ? '✓' : ''}</span>
      <div><b>${x.href && !x.hecho ? `<a href="${x.href}"${x.bloque ? ` data-ir-bloque="${x.bloque}"` : ''}>${esc(x.t)}</a>` : esc(x.t)}</b><span class="tenue">${esc(x.x)}</span></div>${x.hecho ? '' : x.boton || ''}</li>`).join('')}</ol>
  </section>`;
}

// Los números del tablero, para todo el equipo (no solo los tuyos).
function datosTablero() {
  const L = leads();
  const listos = listosParaContactar(L).length;
  const porPreparar = candidatosAnalisis(false).length;
  const auditados = L.filter((l) => l.auditoria);
  const nuevos = L.filter((l) => l.pipeline.etapa === 'nuevo');
  const mes = hoy().slice(0, 7);
  const conCosto = L.filter((l) => l.analisis?.costo_usd != null);
  const abrieron = L.filter((l) => vistasDe(l) && ['contactado', 'nuevo'].includes(l.pipeline.etapa))
    .sort((a, b) => vistasDe(b).ultima.localeCompare(vistasDe(a).ultima));
  return {
    L, listos, porPreparar, auditados, abrieron,
    dias: (listos + porPreparar) / tamanoLote(),
    bajo: nuevos.filter((l) => l.auditoria && prioridad(l) < umbral()).length,
    viejos: L.filter(esViejo),
    faltan: rubrosSinPlantilla(),
    base: conTextosBase(),
    gastoMes: conCosto.filter((l) => (l.analisis.creado || '').startsWith(mes)).reduce((a, l) => a + l.analisis.costo_usd, 0),
    gastoTotal: conCosto.reduce((a, l) => a + l.analisis.costo_usd, 0),
    conCosto: conCosto.length,
  };
}

function vistaInicio() {
  const s = estadoProceso();
  const sig = siguientePaso(s);
  const t = datosTablero();
  const L = t.L;
  const etapa = (...e) => L.filter((l) => e.includes(l.pipeline.etapa)).length;
  const contactados = L.filter((l) => l.pipeline.etapa !== 'nuevo').length;
  const ventas = todos().filter((l) => l.pipeline.etapa === 'ganado').length;
  const u = s.u;

  // Lo que no es el próximo paso pero conviene saber: claves que faltan, errores y clientes en curso.
  const avisos = [];
  if (CONF && !CONF.claves.google) avisos.push('Falta cargar la clave de Google en Vercel para poder buscar. Mirá <a href="#config">Configuración</a>.');
  if (CONF && !CONF.claves.base) avisos.push('Falta conectar la base de datos: por ahora los datos quedan solo en este navegador. Mirá <a href="#config">Configuración</a>.');
  if (!E.ajustes.marca) avisos.push('Los mensajes firman "de un estudio de diseño web": completá la <b>Marca</b> en <a href="#config">Configuración</a>.');
  if (conBase() && SYNC.error) avisos.push(`No se pudo sincronizar con la base: ${esc(SYNC.error)}`);
  const enCurso = todos().filter((l) => l.pipeline.etapa === 'ganado' && l.pipeline.web !== 'publicada').length;
  if (enCurso) avisos.push(`${cuenta(enCurso, 'cliente tiene', 'clientes tienen')} la web sin publicar. Mirá la pestaña Clientes de <a href="#planilla">Seguimiento</a>.`);
  if (CONF?.claves.planilla && PLANILLA.error) avisos.push(`La planilla no se pudo actualizar: ${esc(PLANILLA.error)}`);
  if (PLANTILLAS.error) avisos.push(`No se pudieron traer las plantillas de demo: ${esc(PLANTILLAS.error)}`);

  // Cupos y servicios: lo que queda de cada uno.
  const base = CONF?.base;
  const claude = !CONF ? '<p class="tenue">Cargando…</p>' : CONF.claves.anthropic
    ? `<div class="medidor"><div class="medidor-cabeza"><span>Claude (mensajes con IA)</span><b>USD ${num(t.gastoMes, 2)} este mes</b></div>
        <p class="medidor-nota">${s.porPreparar ? `Preparar los ${num(s.porPreparar)} prioritarios pendientes cuesta unos USD ${num(costoEstimado(s.porPreparar), 2)} (la mitad en batch).` : 'No hay mensajes pendientes de preparar.'} El saldo se ve en console.anthropic.com.</p></div>`
    : '<div class="medidor"><div class="medidor-cabeza"><span>Claude (mensajes con IA)</span><b>Sin clave</b></div><p class="medidor-nota">Los mensajes salen con textos base: gratis, pero iguales para todo el rubro. Con la clave en Vercel cada demo sale con los textos del negocio.</p></div>';
  const cupos = `
    ${medidor('Google Places hoy', u.hoy, u.diario, `${num(u.hoy)} de ${num(u.diario)}`, `Quedan ${cuenta(Math.max(0, u.diario - u.hoy), 'búsqueda', 'búsquedas')}. Se renueva a las 4 o 5 de la mañana.`)}
    ${medidor('Google Places este mes', u.mes, u.cupoMes, `${num(u.mes)} de ${num(u.cupoMes)}`, `Lo gratis del mes. ${u.compartido ? 'Cuenta las de los dos.' : 'Solo las de este navegador.'}`)}
    ${base ? medidor('Base de datos (Supabase gratis)', base.bytes, base.limite, `${num(base.bytes / 1048576)} de ${num(base.limite / 1048576)} MB`) : ''}
    ${claude}
    <div class="medidor"><div class="medidor-cabeza"><span>PageSpeed (velocidad y captura)</span><b>Gratis</b></div><p class="medidor-nota">Hasta 25.000 por día: no hace falta contarlas.</p></div>`;

  // De dónde salen los próximos contactos.
  const reserva = barras([
    { t: 'Listos para mandar', n: t.listos, nota: `${num(t.listos / tamanoLote(), 1)} días`, href: '#lote' },
    { t: 'Prioritarios sin mensaje', n: t.porPreparar, nota: 'paso 3', href: '#analizar' },
    { t: 'Webs sin revisar', n: s.sinAuditar, nota: 'paso 2', href: '#auditar' },
    { t: 'Debajo de la prioridad mínima', n: t.bajo, nota: 'no conviene' },
  ]);
  const embudo = [['Encontrados', L.length], ['Webs revisadas', t.auditados.length], [`Prioritarios (${umbral()}+)`, t.auditados.filter((l) => prioridad(l) >= umbral()).length],
    ['Con mensaje y demo', L.filter((l) => l.analisis).length], ['Contactados', contactados], ['Abrieron la demo', L.filter((l) => vistasDe(l)).length],
    ['Respondieron', etapa('respondio', 'llamada', 'propuesta', 'ganado')], ['Llamada o propuesta', etapa('llamada', 'propuesta', 'ganado')], ['Ventas', etapa('ganado')]];
  const filasEmbudo = embudo.map(([nombre, n], i) => ({ t: nombre, n, nota: i && embudo[i - 1][1] ? `${num((n / embudo[i - 1][1]) * 100)}%` : '' }));

  // Demos: cuántos negocios tiene cada plantilla y cuántos mensajes conviene rehacer.
  const porPlantilla = {};
  for (const l of L) {
    if (!l.analisis || ['perdido', 'baja'].includes(l.pipeline.etapa)) continue;
    const p = plantillaDe(l);
    porPlantilla[p ? p.nombre : 'Demo básica'] = (porPlantilla[p ? p.nombre : 'Demo básica'] || 0) + 1;
  }
  const filasPlantillas = Object.entries(porPlantilla).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([nombre, n]) => ({ t: nombre, n }));
  const preparados = L.filter((l) => l.analisis).sort((a, b) => (b.analisis.creado || '').localeCompare(a.analisis.creado || ''));

  return `
  <div class="cabecera"><div><h1>Hola${E.ajustes.quien ? `, ${esc(E.ajustes.quien)}` : ''}</h1><p>Lo que conviene hacer ahora y cómo viene todo. Si dudás, tocá el botón del próximo paso.</p></div><div class="cabecera-acciones">${botonAyuda('inicio')}</div></div>
  <section class="proximo" id="proximo-paso" aria-labelledby="t-proximo">
    <p class="paso-num">Tu próximo paso${numeroPaso(sig.id) ? ` · paso ${numeroPaso(sig.id)} de ${PROCESO.length}` : ''}</p>
    <h2 id="t-proximo">${esc(sig.titulo)}</h2>
    <p>${esc(sig.texto)}</p>
    ${sig.accion === 'limpieza' ? `<button type="button" class="boton primario grande" data-limpieza>${esc(sig.boton)} →</button>` : `<a class="boton primario grande" href="#${sig.id}"${sig.bloque ? ` data-ir-bloque="${sig.bloque}"` : ''}${sig.pestana ? ` data-abrir-pestana="${sig.pestana}"` : ''}>${esc(sig.boton)} →</a>`}
  </section>
  <ol class="carril" id="carril" aria-label="Los 5 pasos">${PROCESO.map((p, i) => `<li${p.id === sig.id ? ' class="ahora"' : ''}><a href="#${p.id}"><span class="num">${i + 1}</span><b>${p.t}</b><span>${esc(estadoDePaso(p.id, s))}</span></a></li>`).join('')}</ol>

  <div class="kpis" id="tablero">
    <div class="kpi caliente"><span>Listos para contactar</span><b>${num(t.listos)}</b><small>con mensaje y demo</small></div>
    <div class="kpi"><span>Días de trabajo en reserva</span><b>${num(t.dias, t.dias < 10 ? 1 : 0)}</b><small>a ${num(tamanoLote())} por día, con los por preparar</small></div>
    <div class="kpi"><span>Contactados hoy</span><b>${num(s.hechosHoy)}<small> de ${num(s.lote)}</small></b><small>tu lote del día</small></div>
    <div class="kpi"><span>Seguimientos de hoy</span><b>${num(s.seg)}</b><small>tuyos y sin asignar</small></div>
    <div class="kpi"><span>Abrieron su demo</span><b>${num(t.abrieron.length)}</b><small>sin responder todavía</small></div>
    <div class="kpi"><span>En conversación</span><b>${num(s.conversacion)}</b><small>respondieron o hay llamada</small></div>
    <div class="kpi ganado"><span>Ventas</span><b>${num(ventas)}</b><small>${contactados ? `${num((etapa('ganado') / contactados) * 100, 1)}% de los contactados${ventas > etapa('ganado') ? `, más ${cuenta(ventas - etapa('ganado'), 'referido', 'referidos')} de Maná` : ''}` : ventas ? `${cuenta(ventas, 'referido', 'referidos')} de Maná` : 'todavía sin contactos'}</small></div>
  </div>

  ${bloqueReferidos()}
  ${tareasDeHoy(s, t)}
  ${preparados.length ? `<section class="bloque" id="ultimos-preparados" aria-labelledby="t-ultimos"><h2 id="t-ultimos">Lo último preparado</h2>
    <p class="tenue">Los últimos mensajes y demos, con la plantilla que usa cada uno y dónde están ahora. Tocá el nombre para ver el mensaje. <a href="#analizar" data-ir-bloque="bloque-preparados">Ver todos</a></p>
    ${tablaTraza(preparados.slice(0, 5), ['preparado', 'negocio', 'demo', 'donde', 'ver'], { visibles: 5 })}
  </section>` : ''}
  ${avisos.length ? `<section class="bloque" id="avisos"><h2>Para tener en cuenta</h2><ul class="acciones-sugeridas">${avisos.map((a) => `<li>${a}</li>`).join('')}</ul></section>` : ''}

  <div class="grilla-tablero">
    <section class="bloque" id="tablero-contactos" aria-labelledby="t-reserva"><h2 id="t-reserva">Contactos que quedan</h2>
      <p class="tenue">Negocios todavía sin contactar, de los dos. Con ${num(tamanoLote())} por día alcanzan para <b>${cuenta(Math.floor(t.dias), 'día', 'días')}</b>${t.dias < 3 ? ': conviene buscar más' : ''}.</p>
      ${reserva}
    </section>
    <section class="bloque" id="tablero-cupos" aria-labelledby="t-cupos"><h2 id="t-cupos">Cupos y servicios</h2>${cupos}</section>
  </div>

  <div class="grilla-tablero">
    <section class="bloque" id="embudo-hoy" aria-labelledby="t-embudo"><h2 id="t-embudo">De punta a punta</h2>
      <p class="tenue">Cuántos llegan a cada etapa y qué parte de la etapa anterior.</p>
      ${barras(filasEmbudo, Math.max(1, L.length))}
    </section>
    <section class="bloque" aria-labelledby="t-dias"><h2 id="t-dias">Contactados por día</h2>${columnasDias(L)}</section>
  </div>

  <div class="grilla-tablero">
    <section class="bloque" id="tablero-demos" aria-labelledby="t-demos"><h2 id="t-demos">Demos</h2>
      ${t.viejos.length ? `<div class="limpieza"><p><b>${cuenta(t.viejos.length, 'mensaje y demo hechos', 'mensajes y demos hechos')} antes de las plantillas nuevas.</b> Ninguno se mandó todavía: conviene rehacerlos para que salgan con su plantilla.</p><button type="button" class="boton primario" data-limpieza>Limpiar y rehacer</button></div>` : '<p class="tenue">Todos los mensajes sin mandar están hechos con las plantillas actuales.</p>'}
      ${CONF?.claves.anthropic && t.base.length ? `<div class="limpieza"><p><b>${cuenta(t.base.length, 'mensaje sin mandar tiene', 'mensajes sin mandar tienen')} textos base.</b> Se prepararon sin Claude: rehacelos para que el mensaje y la demo hablen de cada negocio.</p><a class="boton" href="#analizar" data-ir-bloque="bloque-rehacer">Rehacer con Claude</a></div>` : ''}
      ${filasPlantillas.length ? `<h3>Qué plantilla usa cada demo</h3>${barras(filasPlantillas)}<p class="tenue">Las del mismo rubro se turnan: a cada negocio le toca la de su tipo (en constructoras: desarrolladora, viviendas u obras para empresas; en salud: implantes, estética dental o centro integral; en arquitectura: estudio residencial, interiorismo o corporativo) y entre las que empatan, la que menos tiene. <a href="#plantillas">Ver plantillas</a></p>` : ''}
      <h3>Rubros sin plantilla propia</h3>
      ${t.faltan.length ? `<ul class="lista-vistas">${t.faltan.slice(0, 6).map((g) => `<li><span><b>${esc(nombreRubroIdioma(g))}</b> ${botonArmar(g.nicho)}</span><span class="tenue">${cuenta(g.n, 'negocio para contactar', 'negocios para contactar')}${g.conMensaje ? ` (${num(g.conMensaje)} ya con mensaje)` : ''}: hoy salen con ${esc([...g.usan].join(' o '))}.</span></li>`).join('')}</ul>
        ${t.faltan.length > 6 ? `<p class="tenue">Y ${cuenta(t.faltan.length - 6, 'rubro más', 'rubros más')}: la lista completa está en <a href="#plantillas" data-ir-bloque="faltan-plantilla">Plantillas</a>.</p>` : ''}`
        : '<p class="tenue">Todos los negocios para contactar tienen la plantilla de su rubro.</p>'}
    </section>
    <section class="bloque" id="tablero-vistas" aria-labelledby="t-vistas"><h2 id="t-vistas">Abrieron su demo</h2>
      ${t.abrieron.length ? `<ul class="lista-vistas">${t.abrieron.slice(0, 12).map((l) => `<li><button type="button" class="enlace-chico" data-detalle="${esc(l.id)}">${esc(l.nombre)}</button><span class="tenue">${esc(textoVistas(vistasDe(l)))} ${l.pipeline.etapa === 'nuevo' ? 'Todavía no está marcado como contactado.' : ''}</span></li>`).join('')}</ul>`
        : `<p class="tenue">${conBase() ? 'Cuando un negocio abre el link de su demo aparece acá: es el mejor momento para escribirle o llamarlo. Las vistas previas desde el panel no cuentan.' : 'Necesita la base de datos: sin ella los links de las demos no cuentan las visitas.'}</p>`}
    </section>
  </div>

  <div class="grilla-tablero">
    <section class="bloque"><h2>Claves en Vercel</h2>${CONF ? [['Base de datos (datos compartidos)', CONF.claves.base], ['Google Places (buscar)', CONF.claves.google], ['PageSpeed (velocidad y captura)', CONF.claves.pagespeed], ['Anthropic (mensajes con Claude)', CONF.claves.anthropic], ['Google Sheets (reporte)', CONF.claves.planilla]]
      .map(([x, ok]) => `<div class="estado-clave"><span class="punto ${ok ? 'ok' : ''}"></span>${x}: ${ok ? 'cargada' : 'falta'}</div>`).join('') : '<p class="tenue">Cargando…</p>'}
      ${t.conCosto ? `<p class="tenue" style="margin-top:.6rem">Gasto total en Claude: USD ${num(t.gastoTotal, 2)} en ${cuenta(t.conCosto, 'mensaje', 'mensajes')}.</p>` : ''}</section>
    <section class="bloque"><h2>Actividad reciente</h2>${E.eventos.length ? `<ul class="notas">${E.eventos.slice(0, 10).map((e) => `<li>${esc(e.texto)}<br><small>${new Date(e.fecha).toLocaleString('es-AR')}${e.quien ? `, ${esc(e.quien)}` : ''}</small></li>`).join('')}</ul>` : '<p class="tenue">Todavía no hay movimiento.</p>'}</section>
  </div>`;
}
function montarInicio() {
  $('#vista').onclick = (e) => {
    const d = e.target.closest('[data-detalle]');
    if (d) abrirDetalle(d.dataset.detalle);
  };
}

// Limpiar y rehacer: los mensajes y demos sin mandar hechos antes de las plantillas nuevas (esViejo) se rehacen con su
// plantilla, primero los prioritarios. Los que quedaron debajo de la prioridad mínima, si se tilda (sin Claude es gratis,
// así que vienen tildados). Lo ya contactado no se toca.
function abrirLimpieza() {
  if (TAREA) return aviso('Hay una tarea corriendo: esperá a que termine.');
  const enBatch = enBatchPendiente();
  const viejos = leads().filter((l) => esViejo(l) && !enBatch.has(l.id)).sort((a, b) => prioridad(b) - prioridad(a));
  const prioritarios = viejos.filter((l) => prioridad(l) >= umbral());
  const bajos = viejos.filter((l) => prioridad(l) < umbral());
  const conIA = Boolean(CONF?.claves.anthropic);
  const plantillas = asignarPlantillas(viejos);
  const reparto = {};
  for (const l of viejos) { const p = plantillas.get(l.id); const k = p ? p.nombre : 'Demo básica (su rubro no tiene plantilla)'; reparto[k] = (reparto[k] || 0) + 1; }
  const d = $('#detalle');
  d.classList.remove('ancho');
  d.oncancel = (e) => { if (TAREA) e.preventDefault(); };
  d.innerHTML = `<div class="interior">
    <button class="boton chico cerrar" data-cerrar-limpieza>Cerrar</button>
    <h2>Limpiar y rehacer mensajes y demos</h2>
    <p>Hay ${cuenta(viejos.length, 'negocio', 'negocios')} sin contactar con el mensaje y la demo hechos antes de las plantillas nuevas. Lo que ya se mandó no se toca.</p>
    <form id="form-limpieza">
      <ul class="acciones-sugeridas">
        <li><b>Rehacer ${cuenta(prioritarios.length, 'prioritario', 'prioritarios')}</b>: mensaje nuevo y demo con la plantilla que le toca a cada uno.</li>
        ${bajos.length ? `<li><label class="check"><input type="checkbox" name="bajos"${conIA ? '' : ' checked'}> <span>También los <b>${num(bajos.length)}</b> que quedaron debajo de la prioridad mínima (${umbral()})${conIA ? ': con Claude cuestan y hoy no se contactarían' : ''}.</span></label></li>` : ''}
      </ul>
      ${Object.keys(reparto).length ? `<h3>Cómo quedan repartidas las demos</h3>${barras(Object.entries(reparto).sort((a, b) => b[1] - a[1]).map(([t, n]) => ({ t, n })))}` : ''}
      <div class="fila" style="margin-top:1rem">
        ${conIA ? '<label>Modo<select name="modo"><option value="directo">Directo (listo en minutos)</option><option value="batch">Batch (mitad de precio, tarda)</option></select></label>' : ''}
        <p class="resumen" id="costo-limpieza" aria-live="polite"></p>
      </div>
      <div class="fila" style="margin-top:.6rem">
        <button class="boton primario" type="submit" id="btn-limpieza">Limpiar y rehacer</button>
        <button type="button" class="boton" data-cerrar-limpieza>Ahora no</button>
      </div>
      ${bloqueProgreso('limp')}
      <div id="limp-fin" class="fin-tarea" hidden></div>
    </form>
  </div>`;
  d.showModal();
  const form = $('#form-limpieza');
  const elegidos = () => (form.bajos?.checked ? viejos : prioritarios);
  const pintar = () => {
    const n = elegidos().length;
    const batch = form.modo?.value === 'batch';
    $('#costo-limpieza').textContent = !n ? 'No hay mensajes para rehacer.' : conIA
      ? `${cuenta(n, 'mensaje', 'mensajes')} con Claude: unos USD ${num(costoEstimado(n, undefined, batch), 2)}${batch ? ', a mitad de precio por ser batch' : ''}.`
      : `${cuenta(n, 'mensaje', 'mensajes')} con textos base: gratis, en ${n > 150 ? 'unos minutos' : 'menos de un minuto'}.`;
    $('#btn-limpieza').disabled = Boolean(TAREA) || !n;
  };
  form.onchange = pintar;
  pintar();
  d.onclick = (e) => {
    if (e.target.closest('[data-cerrar-limpieza]') && !TAREA) { d.close(); mostrar({ conservarScroll: true }); }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const lista = elegidos();
    const batch = form.modo?.value === 'batch';
    const usd = costoEstimado(lista.length, undefined, batch);
    if (!lista.length) return;
    if (usd >= 0.5 && !confirm(`Rehacer ${num(lista.length)} mensajes con Claude cuesta alrededor de USD ${num(usd, 2)}. ¿Seguir?`)) return;
    $('#btn-limpieza').disabled = true;
    // Las plantillas elegidas a mano que ya no existen vuelven a la automática.
    for (const l of lista) if (l.demo?.plantilla && l.demo.plantilla !== 'basica' && !PLANTILLAS.lista.some((p) => p.id === l.demo.plantilla)) l.demo = { ...l.demo, plantilla: '', actualizado: ahora() };
    try {
      $('#limp-prog').hidden = false;
      const r = await prepararMensajes(lista, { batch, id: 'limp' });
      registrar(`Limpieza de mensajes viejos: ${lista.length} rehechos${batch ? ' (batch enviado)' : ''}: ${nombresDe(lista)}`);
      guardar();
      $('#limp-fin').innerHTML = `<p><b>${batch ? `Batch enviado con ${cuenta(lista.length, 'negocio', 'negocios')}: traé los resultados en Preparar mensajes en un rato.` : `Listo: ${cuenta(lista.length, 'mensaje rehecho', 'mensajes rehechos')}${r.conIA ? ` (${num(r.conIA)} con Claude)` : ''}.`}</b>${r.cancelada ? ' Se detuvo antes de terminar: lo que falta sigue en la lista.' : ''}</p>
        ${batch ? '' : tablaTraza(lista.filter((l) => E.leads[l.id]), ['negocio', 'demo', 'textos', 'donde'], { visibles: 8 })}
        <a class="boton primario" href="#lote" data-cerrar-limpieza>Ir a Contactar →</a>`;
      $('#limp-fin').hidden = false;
      aviso('Mensajes y demos al día.');
    } catch (err) { aviso(err.message); pintar(); }
  };
}

/* ---------- Buscar ---------- */
// Google Places (Text Search con teléfono, web y reseñas) da 1.000 llamadas gratis por mes y lo limitamos a 30 por día.
// Con base de datos se cuentan las de los dos en el servidor (lib/uso.js); sin base, en cada navegador.
// El día es el de Google: arranca a la medianoche de California.
const CUPO_PLACES = 1000;
const LIMITE_DIARIO = 30;
const diaGoogle = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
const claveUsoPlaces = () => `radar-places-${diaGoogle().slice(0, 7)}`;
const claveUsoHoy = () => `radar-places-dia-${diaGoogle()}`;
const leerUso = (k) => { try { return Number(localStorage.getItem(k) || 0); } catch { return 0; } };
const usoPlaces = () => leerUso(claveUsoPlaces());
const usoHoy = () => leerUso(claveUsoHoy());
function sumarUsoPlaces(n) {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('radar-places-dia-') && k !== claveUsoHoy()) localStorage.removeItem(k);
    localStorage.setItem(claveUsoPlaces(), String(usoPlaces() + n));
    localStorage.setItem(claveUsoHoy(), String(usoHoy() + n));
  } catch { /* sin almacenamiento: solo se pierde el conteo */ }
}

// País e idioma viajan juntos en los selectores: "US" es Estados Unidos en inglés y "US:es", en español.
const valorPais = (pais, idioma) => (idioma === PAISES[pais].idiomas[0] ? pais : `${pais}:${idioma}`);
function leerPais(valor) {
  const [p, i] = String(valor || '').split(':');
  const pais = PAISES[p] ? p : 'AR';
  return { pais, idioma: PAISES[pais].idiomas.includes(i) ? i : PAISES[pais].idiomas[0] };
}
const opcionesPais = (actual) => Object.entries(PAISES).flatMap(([k, p]) => p.idiomas.map((i) => {
  const v = valorPais(k, i);
  const nombre = p.idiomas.length > 1 ? `${p.nombre} (${i === 'en' ? 'en inglés' : 'en español'})` : p.nombre;
  return `<option value="${v}"${v === actual ? ' selected' : ''}>${esc(nombre)}</option>`;
})).join('');
const CIUDAD = 'ciudad'; // zona escrita a mano
const opcionesZona = (pais, actual, vacio) => `${vacio ? `<option value="">${esc(vacio)}</option>` : ''}${Object.entries(ZONAS).filter(([, z]) => z.pais === pais)
  .map(([k, z]) => `<option value="${k}"${k === actual ? ' selected' : ''}>${esc(z.nombre)}</option>`).join('')}`;
// Todos los rubros del catálogo, agrupados por categoría (para importar un CSV).
const opcionesRubro = (actual = '') => Object.entries(CATEGORIAS).map(([kc, nc]) => `<optgroup label="${esc(nc)}">${Object.entries(NICHOS).filter(([, n]) => n.cat === kc)
  .map(([k, n]) => `<option value="${k}"${k === actual ? ' selected' : ''}>${esc(n.nombre)}</option>`).join('')}</optgroup>`).join('');
const sinTildes = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Lo último que se eligió en Buscar queda guardado en este navegador.
const BUSQUEDA_INICIAL = { pais: 'AR', zona: '', ciudad: '', rubros: [], otro: '', modo: 'muestra', paginas: '1', revisar: true };
function busquedaGuardada() {
  try { return { ...BUSQUEDA_INICIAL, ...JSON.parse(localStorage.getItem('radar-busqueda') || '{}') }; } catch { return { ...BUSQUEDA_INICIAL }; }
}

// Una consulta por rubro, localidad y búsqueda. Con "Todas las zonas", cada rubro usa sus zonas (zonasDelRubro).
function armarConsultas(s) {
  const { pais, idioma } = leerPais(s.pais);
  const rubros = [...s.rubros.filter((k) => NICHOS[k]), ...(s.otro ? [`${OTRO}${s.otro}`] : [])];
  const lista = [];
  for (const nicho of rubros) {
    const busquedas = nicho.startsWith(OTRO) ? [s.otro] : busquedasDe(nicho, pais, idioma).slice(0, s.modo === 'muestra' ? 2 : undefined);
    const lugares = s.zona === CIUDAD ? (s.ciudad ? [[null, s.ciudad]] : [])
      : (s.zona && ZONAS[s.zona]?.pais === pais ? [s.zona] : zonasDelRubro(nicho, pais)).flatMap((z) => ZONAS[z].localidades.map((loc) => [z, loc]));
    for (const [zona, localidad] of lugares) {
      for (const busqueda of busquedas) lista.push({ pais, idioma, nicho, zona, localidad, busqueda, texto: textoBusqueda(busqueda, localidad, pais, idioma) });
    }
  }
  return lista;
}

function vistaBuscar() {
  const s = busquedaGuardada();
  const { pais } = leerPais(s.pais);
  const elegidos = new Set(s.rubros);
  const e = estadoProceso();
  const pendiente = [e.sinAuditar ? cuenta(e.sinAuditar, 'web sin revisar', 'webs sin revisar') : '', e.listos ? cuenta(e.listos, 'negocio listo', 'negocios listos') + ' para contactar' : ''].filter(Boolean);
  const rubros = Object.entries(CATEGORIAS).map(([kc, nc]) => `<fieldset class="categoria" data-categoria="${kc}"><legend>${esc(nc)} <button type="button" class="enlace-chico" data-todos="${kc}">todos</button></legend>
    ${Object.entries(NICHOS).filter(([, n]) => n.cat === kc).map(([k, n]) => `<label class="check" data-texto="${esc(sinTildes([n.nombre, ...n.es, ...n.en, ...['AR', 'ES', 'MX'].flatMap((p) => n[p] || [])].join(' ')))}"><input type="checkbox" name="rubro" value="${k}"${elegidos.has(k) ? ' checked' : ''}> ${esc(n.nombre)}</label>`).join('')}
  </fieldset>`).join('');
  return `
  ${cabeceraPaso('buscar')}
  ${pendiente.length ? `<p class="nota">Todavía hay ${pendiente.join(' y ')}. Conviene terminar eso antes de buscar más: los negocios nuevos se acumulan y el cupo de Google no vuelve.</p>` : ''}
  <section class="bloque">
    <form id="form-buscar" class="buscador">
      <div class="fila" id="donde-buscar">
        <label>País<select name="pais">${opcionesPais(s.pais)}</select></label>
        <label>Zona<select name="zona">${opcionesZona(pais, s.zona, 'Todas las zonas')}<option value="${CIUDAD}"${s.zona === CIUDAD ? ' selected' : ''}>Otra ciudad o barrio…</option></select></label>
        <label id="campo-ciudad"${s.zona === CIUDAD ? '' : ' hidden'}>Ciudad o barrio<input name="ciudad" value="${esc(s.ciudad)}" placeholder="Ej.: Valencia, Austin, TX o Palermo, CABA"></label>
      </div>
      <p class="nota" id="nota-pais" hidden></p>
      <fieldset class="elegir-rubros">
        <legend>Rubros <span class="tenue" id="cuenta-rubros"></span> <button type="button" class="enlace-chico" id="btn-limpiar-rubros">ninguno</button></legend>
        <div class="fila">
          <label>Filtrar la lista<input type="search" id="filtro-rubros" placeholder="Ej.: dentista, fontanero, abogado, gym" autocomplete="off"></label>
          <label>Otro rubro, escrito a mano<input name="otro" value="${esc(s.otro)}" maxlength="60" placeholder="En el idioma de la búsqueda. Ej.: estudio de tatuajes"></label>
        </div>
        <div class="rubros" id="rubros">${rubros}</div>
      </fieldset>
      <div class="fila" id="campo-modo">
        <label>Modo<select name="modo"><option value="muestra"${s.modo === 'muestra' ? ' selected' : ''}>Muestra (recomendado)</option><option value="completo"${s.modo === 'completo' ? ' selected' : ''}>Completo (gasta mucho más)</option></select></label>
        <label>Páginas por búsqueda<select name="paginas">${['1', '2', '3'].map((n) => `<option${s.paginas === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      </div>
      <label class="check" id="opcion-revisar"><input type="checkbox" name="revisar"${s.revisar ? ' checked' : ''}> Al terminar, revisar las webs de los negocios nuevos (paso 2, gratis)</label>
      <p id="plantillas-busqueda" class="resumen" hidden></p>
      <p id="resumen-busqueda" class="resumen" aria-live="polite"></p>
      <div class="fila">
        <button class="boton primario" type="submit" id="btn-buscar">Buscar</button>
        <button class="boton" type="button" id="btn-cancelar" hidden>Detener</button>
      </div>
    </form>
    ${bloqueProgreso('bus')}
    <div id="bus-fin" class="fin-tarea" hidden></div>
  </section>
  <section class="bloque" id="bloque-encontrados"><h2>Últimos negocios encontrados</h2>
    <p class="tenue">Los más nuevos primero, con quién los buscó, con qué búsqueda y dónde está cada uno ahora. Tocá el nombre para ver su detalle.</p>
    ${tablaTraza(leads().filter((l) => l.creado).sort((a, b) => b.creado.localeCompare(a.creado)), ['encontrado', 'negocio', 'busqueda', 'web', 'prioridad', 'donde'], { vacio: 'Todavía no se buscó nada.' })}
  </section>
  <section class="bloque" id="bloque-csv">
    <h2>Importar un CSV</h2>
    <p>Sirve para cargar exportaciones de Outscraper, Apify o una planilla propia. Reconoce columnas como name, website, phone, address, rating, reviews y email. No gasta búsquedas de Google.</p>
    <form id="form-csv" class="fila">
      <label>Archivo<input type="file" name="archivo" accept=".csv,text/csv" required></label>
      <label>País<select name="pais">${opcionesPais(s.pais)}</select></label>
      <label>Rubro<select name="nicho" required><option value="">Elegí un rubro</option>${opcionesRubro(s.rubros[0])}</select></label>
      <label>Zona<select name="zona">${opcionesZona(pais, '', 'Sin zona')}</select></label>
      <button class="boton" type="submit">Importar</button>
    </form>
  </section>
  ${pieDePaso('buscar')}`;
}
function montarBuscar() {
  const form = $('#form-buscar');
  const seleccion = () => {
    const f = new FormData(form);
    return { pais: f.get('pais'), zona: f.get('zona'), ciudad: String(f.get('ciudad') || '').trim(), rubros: f.getAll('rubro'),
      otro: String(f.get('otro') || '').trim().slice(0, 60), modo: f.get('modo'), paginas: f.get('paginas') || '1', revisar: Boolean(f.get('revisar')) };
  };
  // Cuánto gasta la búsqueda elegida y si entra en lo que queda del cupo. Si no entra, no se puede empezar.
  const resumen = () => {
    const s = seleccion();
    try { localStorage.setItem('radar-busqueda', JSON.stringify(s)); } catch { /* no se recuerda la elección */ }
    const { pais, idioma } = leerPais(s.pais);
    const muestra = s.modo === 'muestra';
    form.paginas.disabled = muestra;
    $('#campo-ciudad').hidden = s.zona !== CIUDAD;
    const nota = [PAISES[pais].nota, idioma === 'es' && pais === 'US' ? PAISES[pais].nota_es : ''].filter(Boolean).join(' ');
    $('#nota-pais').hidden = !nota;
    $('#nota-pais').textContent = nota;
    const n = s.rubros.length + (s.otro ? 1 : 0);
    $('#cuenta-rubros').textContent = n ? `(${n} ${n === 1 ? 'elegido' : 'elegidos'})` : '';
    const consultas = armarConsultas(s);
    const paginas = muestra ? 1 : Number(s.paginas);
    const llamadas = consultas.length * paginas;
    const u = usoGoogle();
    const quien = u.compartido ? 'entre los dos' : 'en este navegador';
    const cupo = `Hoy quedan ${cuenta(u.restan, 'búsqueda', 'búsquedas')} (se usaron ${num(u.hoy)} de ${num(u.diario)} ${quien}; en el mes, ${num(u.mes)} de ${num(u.cupoMes)}).`;
    let texto;
    let entra = false;
    if (!n) texto = `Elegí al menos un rubro de la lista o escribí uno. ${cupo}`;
    else if (s.zona === CIUDAD && !s.ciudad) texto = `Escribí la ciudad o el barrio. ${cupo}`;
    else if (!u.restan) texto = `No quedan búsquedas ${u.hoy >= u.diario ? 'hoy: mañana, desde las 4 o 5 de la mañana, se puede buscar de nuevo' : 'este mes'}. Mientras, se puede revisar, preparar, contactar y seguir: nada de eso usa búsquedas.`;
    else if (llamadas > u.restan) texto = `Esta búsqueda usa ${cuenta(llamadas, 'búsqueda', 'búsquedas')} de Google y hoy quedan ${num(u.restan)}. Achicala: menos rubros, una sola zona${muestra ? '' : ', modo muestra'} u otra ciudad.`;
    else { texto = `Va a usar ${cuenta(llamadas, 'búsqueda', 'búsquedas')} de Google. ${cupo}`; entra = true; }
    $('#resumen-busqueda').textContent = texto;
    $('#resumen-busqueda').classList.toggle('alerta', !entra && Boolean(n));
    // Los rubros elegidos que no tienen plantilla propia en el idioma de la búsqueda: sus demos salen genéricas.
    const sinPlantilla = s.rubros.filter((k) => !plantillasDelRubro(k, idioma).some((p) => p.rubros?.includes(k)));
    const avisoPl = $('#plantillas-busqueda');
    avisoPl.hidden = !sinPlantilla.length;
    avisoPl.innerHTML = sinPlantilla.length ? `<b>Sin plantilla propia${idioma === 'en' ? ' en inglés' : ''}:</b> ${sinPlantilla.map((k) => `${esc(nombreRubro(k))}${plantillasDelRubro(k, idioma).length ? ' (sale con la de su categoría o la general)' : ' (sale con la demo básica)'} ${botonArmar(k)}`).join(', ')}. Se puede buscar igual, pero conviene armarla antes de preparar los mensajes.` : '';
    $('#btn-buscar').disabled = Boolean(TAREA) || !entra;
    return { s, consultas, paginas, llamadas, entra };
  };
  form.addEventListener('change', (e) => {
    // Al cambiar de país, las zonas son otras.
    if (e.target.name === 'pais') {
      const actual = form.zona.value;
      form.zona.innerHTML = `${opcionesZona(leerPais(form.pais.value).pais, '', 'Todas las zonas')}<option value="${CIUDAD}">Otra ciudad o barrio…</option>`;
      if (actual === CIUDAD) form.zona.value = CIUDAD;
    }
    resumen();
  });
  form.otro.oninput = resumen;
  form.ciudad.oninput = resumen;
  form.onclick = (e) => {
    const todos = e.target.closest('[data-todos]');
    if (todos) {
      const cajas = $$(`[data-categoria="${todos.dataset.todos}"] label:not([hidden]) input`, form);
      const marcar = !cajas.every((c) => c.checked);
      for (const c of cajas) c.checked = marcar;
      resumen();
    } else if (e.target.closest('#btn-limpiar-rubros')) {
      for (const c of $$('input[name="rubro"]', form)) c.checked = false;
      resumen();
    }
  };
  $('#filtro-rubros').oninput = (e) => {
    const q = sinTildes(e.target.value).trim();
    for (const l of $$('#rubros label')) l.hidden = Boolean(q) && !l.dataset.texto.includes(q);
    for (const c of $$('#rubros .categoria')) c.hidden = !$$('label:not([hidden])', c).length;
  };
  $('#filtro-rubros').onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault(); };
  resumen();
  // El cupo lo puede haber usado el otro: se trae el conteo actual de la base.
  if (conBase()) api('estado').then((c) => { CONF.uso = c.uso; CONF.limites = c.limites; if (form.isConnected && !TAREA) resumen(); }).catch(() => {});
  $('#btn-cancelar').onclick = () => { if (TAREA) TAREA.cancelar = true; };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!CONF.claves.google) return aviso('Falta la clave de Google en Vercel. Mirá Configuración.');
    const { s, consultas, paginas, entra } = resumen();
    if (!entra) return;
    const { pais } = leerPais(s.pais);
    const donde = s.zona === CIUDAD ? s.ciudad : s.zona ? nombreZona(s.zona) : 'todas las zonas';
    $('#btn-buscar').disabled = true; $('#btn-cancelar').hidden = false; $('#bus-prog').hidden = false; $('#bus-fin').hidden = true;
    const nuevos = [];
    let cortada = false;
    const cancelada = await enTandas(consultas, 3, 1, async (tanda) => {
      try {
        const r = await api('buscar', { consultas: tanda, paginas });
        if (r.uso) { CONF.uso = r.uso; CONF.limites = r.limites; } else sumarUsoPlaces(r.llamadas || 0);
        nuevos.push(...agregarLeads(r.leads));
        r.errores.forEach((x) => log('bus', x));
        if (r.limite && TAREA && !TAREA.cancelar) { TAREA.cancelar = true; cortada = true; log('bus', 'Se llegó al límite de búsquedas: la búsqueda se detuvo. Lo que falta, mañana.'); }
      } catch (err) { log('bus', err.message); }
    }, (h, t) => progreso('bus', h, t, `Buscando: ${h} de ${t}. ${cuenta(nuevos.length, 'negocio nuevo', 'negocios nuevos')}.`));
    registrar(`Búsqueda en ${PAISES[pais].nombre} (${donde}): ${nuevos.length} negocios nuevos${cancelada ? ' (detenida)' : ''}${nuevos.length ? `: ${nombresDe(nuevos.map((id) => E.leads[id]).filter(Boolean))}` : ''}`);
    guardar();
    // Conducción: lo nuevo se revisa solo y queda listo para el paso 3.
    let revision = null;
    if (s.revisar && nuevos.length && (!cancelada || cortada)) {
      revision = await revisarWebs(nuevos.map((id) => E.leads[id]).filter(Boolean), { id: 'bus' });
    }
    if (form.isConnected) {
      $('#btn-cancelar').hidden = true;
      resumen();
      const fin = $('#bus-fin');
      const sig = siguientePaso();
      const encontrados = nuevos.map((id) => E.leads[id]).filter(Boolean).sort((a, b) => prioridad(b) - prioridad(a) || a.nombre.localeCompare(b.nombre));
      fin.innerHTML = `<p><b>Listo: ${cuenta(nuevos.length, 'negocio nuevo', 'negocios nuevos')}.</b>${revision ? ` Se revisaron sus webs: ${cuenta(revision.calientes, 'quedó prioritario', 'quedaron prioritarios')} (los de prioridad ${umbral()} o más pasan a Preparar mensajes).` : ' Sus webs todavía no se revisaron.'}${nuevos.length ? ' Estos son, de mayor a menor prioridad:' : ' Los que aparecieron ya estaban en la lista.'}</p>
        ${encontrados.length ? tablaTraza(encontrados, ['negocio', 'web', 'prioridad', 'problemas', 'donde'], { visibles: 10 }) : ''}
        <a class="boton primario" href="#${sig.id}">Siguiente: ${esc(sig.titulo)} →</a>`;
      fin.hidden = false;
    }
    aviso(`${cuenta(nuevos.length, 'negocio nuevo', 'negocios nuevos')}.`);
  };
  const csv = $('#form-csv');
  csv.pais.onchange = () => { csv.zona.innerHTML = opcionesZona(leerPais(csv.pais.value).pais, '', 'Sin zona'); };
  csv.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const { pais, idioma } = leerPais(f.get('pais'));
    const filas = leerCsv(await f.get('archivo').text());
    const lista = filas.map((fila) => filaALead(fila, { nicho: f.get('nicho'), zona: f.get('zona') || null, pais, idioma })).filter(Boolean);
    const ids = agregarLeads(lista);
    const nuevos = ids.length;
    registrar(`Importación CSV: ${nuevos} negocios nuevos${nuevos ? `: ${nombresDe(ids.map((id) => E.leads[id]))}` : ''}`);
    guardar();
    aviso(`Importados ${nuevos} negocios nuevos de ${lista.length} filas. Siguiente: revisar sus webs.`);
    mostrar({ conservarScroll: true });
  };
}

function leerCsv(texto) {
  const filas = [];
  let fila = [], campo = '', comillas = false;
  const sep = (texto.split('\n')[0].match(/;/g) || []).length > (texto.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') comillas = false; else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && texto[i + 1] === '\n') i++; fila.push(campo); filas.push(fila); fila = []; campo = ''; }
    else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  const [cabecera, ...resto] = filas.filter((f) => f.some((x) => x.trim()));
  if (!cabecera) return [];
  const claves = cabecera.map((h) => h.replace(/^\uFEFF/, '').trim().toLowerCase());
  return resto.map((f) => Object.fromEntries(claves.map((k, i) => [k, (f[i] || '').trim()])));
}
const ALIAS = {
  nombre: ['nombre', 'name', 'title', 'business_name'], web: ['web', 'website', 'site', 'url', 'sitio'],
  telefono: ['telefono', 'teléfono', 'phone', 'phone_number'], telefono_intl: ['telefono_intl', 'international_phone', 'phone_international'],
  direccion: ['direccion', 'dirección', 'address', 'full_address'], rating: ['rating', 'calificacion', 'stars', 'totalscore'],
  resenas: ['resenas', 'reseñas', 'reviews', 'reviews_count', 'userratingcount', 'reviewscount'], place_id: ['place_id', 'placeid', 'google_id'],
  maps_url: ['maps_url', 'location_link', 'google_maps_url'], localidad: ['localidad', 'city', 'ciudad'], email: ['email', 'email_1', 'correo'],
};
const valorCsv = (fila, campo) => ALIAS[campo].map((a) => fila[a]).find((v) => v) || null;
function filaALead(fila, { nicho, zona, pais, idioma }) {
  const nombre = valorCsv(fila, 'nombre');
  if (!nombre) return null;
  const web = valorCsv(fila, 'web');
  const rating = valorCsv(fila, 'rating');
  return {
    id: valorCsv(fila, 'place_id') || `csv-${slug(nombre)}-${slug(web || '').slice(0, 20)}`,
    place_id: valorCsv(fila, 'place_id'), pais, idioma, nicho, zona, localidad: valorCsv(fila, 'localidad'), busqueda: 'importado', nombre,
    direccion: valorCsv(fila, 'direccion'), telefono: valorCsv(fila, 'telefono'), telefono_intl: valorCsv(fila, 'telefono_intl'),
    web, email: valorCsv(fila, 'email'), maps_url: valorCsv(fila, 'maps_url'),
    rating: rating ? Number(String(rating).replace(',', '.')) : null, resenas: Number(valorCsv(fila, 'resenas') || 0) || 0, fuente: 'csv',
  };
}

/* ---------- Revisar webs (auditar) ---------- */
// Revisa las webs y les pone prioridad. La usan este paso y Buscar, que revisa solo lo nuevo al terminar.
async function revisarWebs(lista, { psi = false, id = 'aud' } = {}) {
  const revisados = [];
  const calientes = () => revisados.filter((l) => prioridad(l) >= umbral());
  const cancelada = await enTandas(lista, psi ? 3 : 10, 3, async (tanda) => {
    try {
      const r = await api('auditar', { psi, leads: tanda.map(({ id: i, web, rating, resenas }) => ({ id: i, web, rating, resenas })) });
      for (const [i, a] of Object.entries(r.resultados)) {
        if (!E.leads[i]) continue;
        E.leads[i].auditoria = { ...a, quien: E.ajustes.quien || null };
        revisados.push(E.leads[i]);
      }
    } catch (err) { log(id, err.message); }
  }, (h, t) => progreso(id, h, t, `Revisando webs: ${h} de ${t}. ${cuenta(calientes().length, 'prioritario', 'prioritarios')}.`));
  const prioritarios = calientes().sort((a, b) => prioridad(b) - prioridad(a));
  registrar(`Revisión de webs: ${revisados.length}, ${prioritarios.length} prioritarias${cancelada ? ' (detenida)' : ''}${prioritarios.length ? `: ${nombresDe(prioritarios)}` : ''}`);
  guardar();
  return { calientes: prioritarios.length, cancelada, revisados };
}
const minutosRevision = (n, psi) => Math.max(1, Math.ceil(psi ? (n * 25) / 9 / 60 : n / 60));

function vistaAuditar() {
  const pendientes = leads().filter((l) => !l.auditoria).length;
  return `
  ${cabeceraPaso('auditar')}
  <section class="bloque">
    <p id="pendientes-auditar">${pendientes ? `<b>${num(pendientes)}</b> negocios sin revisar de ${num(leads().length)}.` : `Todas las webs están revisadas (${num(leads().length)} negocios): no hay nada que hacer acá.`}</p>
    <form id="form-auditar" class="fila">
      <label>Cuántos<input type="number" name="limite" min="1" max="2000" value="${Math.min(Math.max(pendientes, 1), 300)}"></label>
      <label class="check" id="campo-psi"><input type="checkbox" name="psi"> Incluir PageSpeed (lento: unos 20 segundos por web)</label>
      <label class="check"><input type="checkbox" name="todos"> Volver a revisar los ya revisados</label>
      <button class="boton primario" type="submit" id="btn-auditar">Revisar webs</button>
      <button class="boton" type="button" id="btn-cancelar" hidden>Detener</button>
    </form>
    <p class="tenue" id="tiempo-auditar" aria-live="polite"></p>
    ${bloqueProgreso('aud')}
    <div id="aud-fin" class="fin-tarea" hidden></div>
  </section>
  <section class="bloque" id="bloque-revisadas"><h2>Webs revisadas</h2>
    <p class="tenue">Las últimas primero: qué se encontró en cada web, la prioridad que le quedó y a dónde pasó el negocio. Con prioridad ${umbral()} o más va a Preparar mensajes; con menos no se contacta (la mínima se cambia en <a href="#config">Configuración</a>).</p>
    ${tablaTraza(leads().filter((l) => l.auditoria?.auditado).sort((a, b) => b.auditoria.auditado.localeCompare(a.auditoria.auditado)), ['revisada', 'negocio', 'web', 'prioridad', 'problemas', 'donde'], { vacio: 'Todavía no se revisó ninguna web.' })}
  </section>
  ${pieDePaso('auditar')}`;
}
function montarAuditar() {
  const form = $('#form-auditar');
  const elegidos = () => {
    const f = new FormData(form);
    return leads().filter((l) => f.get('todos') || !l.auditoria).sort((a, b) => (b.resenas || 0) - (a.resenas || 0)).slice(0, Math.max(0, Number(f.get('limite')) || 0));
  };
  const pintar = () => {
    const n = elegidos().length;
    const psi = form.psi.checked;
    $('#tiempo-auditar').textContent = n ? `${cuenta(n, 'web', 'webs')}: unos ${cuenta(minutosRevision(n, psi), 'minuto', 'minutos')}. Se puede detener cuando quieras: lo revisado queda guardado.` : '';
    $('#btn-auditar').disabled = Boolean(TAREA) || !n;
  };
  form.oninput = pintar;
  form.onchange = pintar;
  pintar();
  $('#btn-cancelar').onclick = () => { if (TAREA) TAREA.cancelar = true; };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const lista = elegidos();
    if (!lista.length) return aviso('No hay webs para revisar.');
    const psi = form.psi.checked;
    const repetidas = lista.filter((l) => l.auditoria).length;
    if (repetidas > 20 && !confirm(`Vas a volver a revisar ${num(repetidas)} webs que ya estaban revisadas. No hace falta, salvo que hayan pasado meses. ¿Seguir?`)) return;
    if (psi && lista.length > 30 && !confirm(`Con PageSpeed, ${num(lista.length)} webs tardan unos ${num(minutosRevision(lista.length, true))} minutos. Conviene usarlo solo con los pocos que vas a contactar. ¿Seguir?`)) return;
    $('#btn-auditar').disabled = true; $('#btn-cancelar').hidden = false; $('#aud-prog').hidden = false; $('#aud-fin').hidden = true;
    const r = await revisarWebs(lista, { psi, id: 'aud' });
    if (form.isConnected) {
      $('#btn-cancelar').hidden = true;
      pintar();
      const sig = siguientePaso();
      const revisados = r.revisados.slice().sort((a, b) => prioridad(b) - prioridad(a));
      $('#aud-fin').innerHTML = `<p><b>Listo: ${cuenta(revisados.length, 'web revisada', 'webs revisadas')}, ${cuenta(r.calientes, 'quedó prioritaria', 'quedaron prioritarias')}.</b> Las prioritarias pasan a Preparar mensajes; el resto queda debajo de la prioridad mínima (${umbral()}). De mayor a menor prioridad:</p>
        ${tablaTraza(revisados, ['negocio', 'web', 'prioridad', 'problemas', 'donde'], { visibles: 10 })}
        <a class="boton primario" href="#${sig.id}">Siguiente: ${esc(sig.titulo)} →</a>`;
      $('#aud-fin').hidden = false;
    }
    aviso('Revisión terminada.');
  };
}

/* ---------- Brecha ---------- */
function vistaBrecha() {
  const auditados = leads().filter((l) => l.auditoria);
  if (!auditados.length) return `<div class="cabecera"><div><h1>Brecha por rubro</h1></div></div><p class="vacio">Todavía no hay webs revisadas. Buscá negocios y revisá sus webs primero.</p>`;
  const anioViejo = new Date().getFullYear() - 3;
  // Por país, rubro y zona (o la ciudad escrita a mano, si se buscó fuera de las zonas).
  const grupos = {};
  for (const l of auditados) (grupos[JSON.stringify([paisDe(l), l.nicho, l.zona || localidadCorta(l) || '-'])] ??= []).push(l);
  const pct = (arr, f) => (arr.length ? Math.round((arr.filter(f).length / arr.length) * 100) : null);
  const conPais = variosPaises();
  const filas = Object.entries(grupos).map(([k, arr]) => {
    const [pais, nicho, zona] = JSON.parse(k);
    const conWeb = arr.filter((l) => l.auditoria.estado_web === 'ok');
    const conPsi = conWeb.filter((l) => l.auditoria.psi_movil != null);
    return {
      pais, nicho, zona, n: arr.length,
      sinWeb: pct(arr, (l) => l.auditoria.estado_web === 'sin_web'), redes: pct(arr, (l) => l.auditoria.estado_web === 'red_social'),
      caida: pct(arr, (l) => l.auditoria.estado_web === 'caida'), https: pct(conWeb, (l) => !l.auditoria.https || l.auditoria.ssl_ok === 0),
      movil: pct(conWeb, (l) => !l.auditoria.viewport), lenta: pct(conPsi, (l) => l.auditoria.psi_movil < 50),
      vieja: pct(conWeb, (l) => l.auditoria.copyright_anio && l.auditoria.copyright_anio <= anioViejo),
      contacto: pct(conWeb, (l) => !l.auditoria.whatsapp_web && !l.auditoria.tiene_form),
      serios: pct(arr, (l) => l.auditoria.estado_web !== 'ok' || !l.auditoria.viewport),
      calientes: arr.filter((l) => prioridad(l) >= umbral()).length,
    };
  });
  const ranking = Object.values(filas.reduce((acc, f) => {
    const r = (acc[f.nicho] ??= { nicho: f.nicho, n: 0, serios: 0, calientes: 0 });
    r.n += f.n; r.serios += (f.serios * f.n) / 100; r.calientes += f.calientes;
    return acc;
  }, {})).sort((a, b) => b.calientes - a.calientes);
  const p = (x) => (x == null ? '–' : `${x}%`);
  return `
  <div class="cabecera"><div><h1>Brecha por rubro</h1><p>Qué rubro y qué zona tienen peores webs y más negocios prioritarios: sirve para decidir qué buscar la próxima vez. "Problemas serios" es no tener web, usar solo redes, tenerla caída o no adaptada al celular.</p></div><div class="cabecera-acciones">${botonAyuda('brecha')}</div></div>
  <section class="bloque"><h2>Ranking de rubros</h2>
    <div class="tabla-scroll"><table><thead><tr><th>Rubro</th><th class="num">Auditados</th><th class="num">Con problemas serios</th><th class="num">Prioritarios</th></tr></thead><tbody>
    ${ranking.map((r) => `<tr><td>${esc(nombreNicho(r.nicho))}</td><td class="num">${num(r.n)}</td><td class="num">${Math.round((r.serios / r.n) * 100)}%</td><td class="num"><b>${num(r.calientes)}</b></td></tr>`).join('')}
    </tbody></table></div></section>
  <section class="bloque"><h2>Por rubro y zona</h2>
    <div class="tabla-scroll"><table><thead><tr>${conPais ? '<th>País</th>' : ''}<th>Rubro</th><th>Zona</th><th class="num">Auditados</th><th class="num">Sin web</th><th class="num">Solo redes</th><th class="num">Caída</th><th class="num">Sin HTTPS</th><th class="num">No apta celular</th><th class="num">Lenta</th><th class="num">Copyright viejo</th><th class="num">Sin WhatsApp ni form</th><th class="num">Prioritarios</th></tr></thead><tbody>
    ${filas.sort((a, b) => a.pais.localeCompare(b.pais) || nombreNicho(a.nicho).localeCompare(nombreNicho(b.nicho)) || b.calientes - a.calientes).map((f) => `<tr>${conPais ? `<td>${esc(PAISES[f.pais].corto)}</td>` : ''}<td>${esc(nombreNicho(f.nicho))}</td><td>${esc(nombreZona(f.zona))}</td><td class="num">${f.n}</td><td class="num">${p(f.sinWeb)}</td><td class="num">${p(f.redes)}</td><td class="num">${p(f.caida)}</td><td class="num">${p(f.https)}</td><td class="num">${p(f.movil)}</td><td class="num">${p(f.lenta)}</td><td class="num">${p(f.vieja)}</td><td class="num">${p(f.contacto)}</td><td class="num"><b>${f.calientes}</b></td></tr>`).join('')}
    </tbody></table></div></section>`;
}

/* ---------- Analizar ---------- */
const enBatchPendiente = () => new Set(E.batches.filter((b) => !b.procesado).flatMap((b) => Object.values(b.mapa)));
const candidatosAnalisis = (rehacer) => {
  const pendientes = enBatchPendiente();
  return leads().filter((l) => l.auditoria && prioridad(l) >= umbral() && (rehacer || !l.analisis)
    && !['baja', 'perdido'].includes(l.pipeline.etapa) && !pendientes.has(l.id)).sort((a, b) => prioridad(b) - prioridad(a));
};
// plantilla: la de su demo, para que Claude escriba los textos para ese sitio.
const leadParaApi = (l, plantilla) => ({ id: l.id, nombre: l.nombre, pais: l.pais, idioma: l.idioma, nicho: l.nicho, localidad: l.localidad, rating: l.rating, resenas: l.resenas, email: l.email, auditoria: l.auditoria, plantilla: plantilla?.nombre || '' });
const ajustesMensaje = () => ({ firma: E.ajustes.firma || E.ajustes.quien, marca: E.ajustes.marca, firma_web: E.ajustes.firma_web });

// Tokens aproximados por negocio (captura del celular + texto de su web, y la respuesta) para estimar el costo.
const TOKENS_POR_NEGOCIO = { entrada: 2900, salida: 1000 };
function costoEstimado(n, modelo, batch) {
  if (!CONF?.claves.anthropic) return 0;
  const [entrada, salida] = CONF.modelos.precios[modelo || CONF.modelos.principal] || [2, 10];
  return (n * (TOKENS_POR_NEGOCIO.entrada * entrada + TOKENS_POR_NEGOCIO.salida * salida)) / 1e6 * (batch ? 0.5 : 1);
}

// Cuántos hay para preparar y cuántos conviene, según lo que ya está listo para el lote del día.
function situacionAnalizar(s = estadoProceso()) {
  const cand = s.porPreparar;
  const faltan = Math.max(0, s.lote - s.listos);
  const sugerido = Math.min(cand, faltan);
  const texto = !cand
    ? `No hay negocios prioritarios sin mensaje.${s.sinAuditar ? ' Primero revisá las webs pendientes (paso 2).' : ' Para tener más, buscá negocios (paso 1).'}`
    : `<b>${num(cand)}</b> prioritarios sin mensaje. Ya hay ${cuenta(s.listos, 'negocio listo', 'negocios listos')} para contactar y el lote del día es de ${num(s.lote)}: ${faltan ? `conviene preparar <b>${num(sugerido)}</b>` : '<b>alcanzan para hoy</b>, no hace falta preparar más'}.`;
  return { cand, faltan, sugerido, texto };
}

function vistaAnalizar() {
  const s = estadoProceso();
  const { cand, faltan, sugerido, texto: situacion } = situacionAnalizar(s);
  const conCosto = leads().filter((l) => l.analisis?.costo_usd != null);
  const porModelo = conCosto.reduce((a, l) => { const m = (a[l.analisis.modelo] ??= { n: 0, usd: 0, ti: 0, to: 0 }); m.n++; m.usd += l.analisis.costo_usd; m.ti += l.analisis.tokens_entrada || 0; m.to += l.analisis.tokens_salida || 0; return a; }, {});
  const modelos = CONF?.modelos?.disponibles || [];
  const conIA = Boolean(CONF?.claves.anthropic);
  const base = conIA ? conTextosBase() : [];
  return `
  ${cabeceraPaso('analizar')}
  ${CONF && !conIA ? '<p class="nota">No hay clave de Anthropic: los mensajes salen de plantillas (gratis, pero menos personalizados). El modo batch necesita la clave.</p>' : ''}
  ${!E.ajustes.marca ? '<p class="nota">Los mensajes van a firmar "de un estudio de diseño web". Para usar el nombre del estudio, completá la <a href="#config">Marca en Configuración</a> antes de preparar.</p>' : ''}
  ${base.length ? `<section class="limpieza" id="bloque-rehacer" aria-label="Mensajes con textos base"><p id="texto-rehacer">${textoRehacer(base.length, s.baseLote)}</p>
    <form id="form-rehacer" class="fila">
      <label>Cuántos<input type="number" name="cantidad" min="1" max="${base.length}" value="${Math.min(base.length, s.baseLote || tamanoLote())}"></label>
      <label>Modo<select name="modo"><option value="directo">Directo (listo en minutos)</option><option value="batch">Batch (mitad de precio, tarda)</option></select></label>
      <button class="boton primario" type="submit" id="btn-rehacer-claude"${TAREA ? ' disabled' : ''}>Rehacer con Claude</button>
      <p class="resumen" id="costo-rehacer" aria-live="polite"></p>
    </form></section>` : ''}
  <section class="bloque">
    <p id="situacion-analizar">${situacion}</p>
    <form id="form-analizar" class="fila">
      <label id="cantidad-analizar">Cuántos<input type="number" name="cantidad" min="1" max="${Math.max(cand, 1)}" value="${Math.max(1, sugerido || Math.min(cand, s.lote))}"></label>
      <label id="campo-modo-analisis">Modo<select name="modo"><option value="directo">Directo (listo en el momento)</option><option value="batch"${conIA ? '' : ' disabled'}>Batch (mitad de precio, tarda)</option></select></label>
      <label>Modelo<select name="modelo"><option value="">Automático${CONF ? ` (${esc(CONF.modelos.principal)}${CONF.modelos.economico ? ` / ${esc(CONF.modelos.economico)}` : ''})` : ''}</option>${modelos.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" name="rehacer"> Rehacer los que ya tienen mensaje</label>
      ${cand && !faltan ? '<label class="check" id="campo-forzar"><input type="checkbox" name="forzar"> Preparar igual, aunque ya alcanza para hoy</label>' : ''}
      <button class="boton primario" type="submit" id="btn-analizar">Preparar mensajes</button>
    </form>
    <p id="costo-analisis" class="resumen" aria-live="polite"></p>
    <div id="previa-analizar"></div>
    ${bloqueProgreso('ana')}
    <div id="ana-fin" class="fin-tarea" hidden></div>
  </section>
  <section class="bloque" id="bloque-preparados"><h2>Mensajes preparados</h2>
    <p class="tenue">Los más nuevos primero: cuándo y quién lo preparó, con qué plantilla salió la demo, si está hecha a su medida y dónde está el negocio ahora. Tocá el nombre para leer el mensaje.</p>
    <p class="tenue leyenda">${chipAdaptacion({ clase: 'a-medida', t: 'A su medida', x: '' })} plantilla de su rubro y textos de Claude. ${chipAdaptacion({ clase: 'a-medias', t: 'A medias', x: '' })} le falta una de las dos. ${chipAdaptacion({ clase: 'generica', t: 'Genérica', x: '' })} ni plantilla de su rubro ni textos de Claude.</p>
    <div id="lista-preparados">${tablaPreparados()}</div>
  </section>
  <section class="bloque" id="bloque-batches"><h2>Batches</h2>
    <p class="tenue">Un batch suele estar listo en menos de una hora (puede tardar hasta 24). Cuando vuelvas, tocá "Traer resultados": Hoy te avisa si hay uno pendiente.</p>
    ${E.batches.length ? `<div class="tabla-scroll"><table><thead><tr><th>Enviado</th><th class="num">Negocios</th><th>Estado</th><th></th></tr></thead><tbody>
    ${E.batches.slice().reverse().map((b) => { const del = Object.values(b.mapa).map((id) => E.leads[id]).filter(Boolean); return `<tr><td>${new Date(b.creado).toLocaleString('es-AR')}</td><td class="num">${Object.keys(b.mapa).length}<small class="tenue">${esc(nombresDe(del, 3))}</small></td><td>${b.procesado ? 'Resultados guardados' : esc(b.estado || 'en proceso')}</td><td>${b.procesado ? '' : `<button class="boton chico" data-batch="${esc(b.id)}">Traer resultados</button>`}</td></tr>`; }).join('')}
    </tbody></table></div>` : '<p class="tenue">No mandaron batches todavía.</p>'}
  </section>
  <section class="bloque"><h2>Consumo</h2>
    ${conCosto.length ? `<div class="tabla-scroll"><table><thead><tr><th>Modelo</th><th class="num">Mensajes</th><th class="num">Tokens entrada</th><th class="num">Tokens salida</th><th class="num">USD</th><th class="num">USD por negocio</th></tr></thead><tbody>
    ${Object.entries(porModelo).map(([m, x]) => `<tr><td>${esc(m)}</td><td class="num">${x.n}</td><td class="num">${num(x.ti)}</td><td class="num">${num(x.to)}</td><td class="num">${num(x.usd, 4)}</td><td class="num">${num(x.usd / x.n, 4)}</td></tr>`).join('')}
    </tbody></table></div>` : '<p class="tenue">Sin mensajes con IA todavía.</p>'}
  </section>
  ${pieDePaso('analizar')}`;
}
// plantilla: la que se le asignó (asignarPlantillas) y queda fija para su demo; '' si salió con la demo básica.
function guardarAnalisis(id, datos, plantilla = '') {
  if (!E.leads[id]) return;
  E.leads[id].analisis = { ...datos, plantilla, version: VERSION_DEMO, creado: ahora(), quien: E.ajustes.quien || null };
}
// Prepara el mensaje y la demo de una lista de negocios (Preparar mensajes y la limpieza). Cada uno queda con su plantilla.
// Directo: en tandas de 3, con el progreso en el bloque "id". Batch: manda el pedido y queda pendiente en E.batches.
// mantener: cada uno sigue con la plantilla que tenía (para rehacer solo los textos).
async function prepararMensajes(lista, { batch = false, modelo, id = 'ana', mantener = false } = {}) {
  const asignadas = asignarPlantillas(lista, { mantener });
  const plantillaId = (lid) => asignadas.get(lid)?.id || '';
  const paraApi = (l) => leadParaApi(l, asignadas.get(l.id));
  if (batch) {
    const r = await api('analizar', { accion: 'batch-enviar', leads: lista.map(paraApi), ajustes: ajustesMensaje(), modelo });
    E.batches.push({ id: r.id, creado: ahora(), estado: r.estado, mapa: r.mapa, procesado: false, plantillas: Object.fromEntries(lista.map((l) => [l.id, plantillaId(l.id)])) });
    registrar(`Batch enviado con ${lista.length} negocios: ${nombresDe(lista)}`);
    guardar();
    return { conIA: 0, batch: true };
  }
  let conIA = 0;
  const cancelada = await enTandas(lista, 3, 2, async (tanda) => {
    try {
      const r = await api('analizar', { accion: 'directo', leads: tanda.map(paraApi), ajustes: ajustesMensaje(), modelo });
      for (const [lid, datos] of Object.entries(r.resultados)) { guardarAnalisis(lid, datos, plantillaId(lid)); if (datos.modelo !== 'plantilla') conIA++; }
      r.errores?.forEach((x) => log(id, x));
    } catch (err) { log(id, err.message); }
  }, (h, total) => progreso(id, h, total, `Preparando: ${h} de ${total}.`));
  return { conIA, cancelada };
}
const textoRehacer = (n, delLote) => `<b>${cuenta(n, 'mensaje sin mandar tiene', 'mensajes sin mandar tienen')} textos base</b>${delLote ? `, ${num(delLote)} del lote de hoy` : ''}. Se prepararon sin Claude: ni el mensaje ni la demo dicen algo propio del negocio. Conviene rehacer solo los que vas a mandar pronto (van primero los de mayor prioridad); cada uno sigue con su plantilla.`;
// Antes de preparar: qué plantilla le va a tocar a cada uno y qué rubros no tienen una propia.
function previaPreparar(lista) {
  if (!lista.length) return '';
  const asignadas = asignarPlantillas(lista, { mantener: true });
  const reparto = {};
  const sinPropia = {};
  for (const l of lista) {
    const p = asignadas.get(l.id);
    const k = p ? p.nombre : 'Demo básica';
    reparto[k] = (reparto[k] || 0) + 1;
    if (nivelPlantilla(l, p) !== 'rubro' && l.demo?.plantilla !== 'basica') sinPropia[l.nicho] = (sinPropia[l.nicho] || 0) + 1;
  }
  const filas = lista.map((l) => {
    const p = asignadas.get(l.id);
    return `<tr><td><button type="button" class="enlace-chico" data-ver="${esc(l.id)}">${esc(l.nombre)}</button><small>${esc(nombreNicho(l.nicho))}${l.localidad ? `, ${esc(localidadCorta(l))}` : ''}</small></td>
      <td class="num">${prioridad(l)}</td><td>${esc(p ? p.nombre : 'Demo básica')}<small>${esc(textoPlantilla(l, p))}</small></td><td>${l.analisis ? `Se rehace (el anterior es ${esc(cuandoCorto(l.analisis.creado, true))})` : 'Nuevo'}</td></tr>`;
  }).join('');
  return `<div class="previa">
    <p><b>Las demos van a salir con:</b> ${Object.entries(reparto).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${esc(t)} (${num(n)})`).join(', ')}. ${CONF?.claves.anthropic ? 'Claude escribe el mensaje y los textos de la demo de cada uno con lo que dice su web.' : 'Sin Claude: textos base del rubro.'}</p>
    ${Object.keys(sinPropia).length ? `<p class="aviso-plantilla"><b>Sin plantilla de su rubro:</b> ${Object.entries(sinPropia).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${esc(nombreRubro(k))} (${num(n)}) ${botonArmar(k)}`).join(', ')}. Sus demos salen con la demo básica o con una plantilla que no es de su rubro. Si vas a contactar muchos de estos, conviene armarla antes.</p>` : ''}
    <details data-previa><summary>Ver a quiénes y con qué plantilla (${num(lista.length)})</summary>
      <div class="tabla-scroll"><table class="traza"><thead><tr><th>Negocio</th><th class="num">Prio.</th><th>Plantilla que le toca</th><th>Mensaje</th></tr></thead><tbody>${filas}</tbody></table></div>
    </details>
  </div>`;
}
// Al terminar: cuántos salieron, cuáles fallaron y la lista de los preparados en esta tanda (desde: cuándo empezó).
function finPreparar(lista, { conIA = 0, cancelada = false } = {}, desde = '') {
  const hechos = lista.map((l) => E.leads[l.id]).filter((l) => l?.analisis && l.analisis.creado >= desde);
  const fallaron = hechos.filter((l) => l.analisis.error).length;
  $('#situacion-analizar').innerHTML = situacionAnalizar().texto;
  $('#ana-fin').innerHTML = `<p><b>Listo: ${cuenta(hechos.length, 'mensaje preparado', 'mensajes preparados')}${CONF?.claves.anthropic ? `, ${num(conIA)} con Claude` : ''}.</b>${fallaron ? ` ${cuenta(fallaron, 'salió', 'salieron')} con textos base porque Claude falló: el motivo está arriba, en el registro.` : ''}${cancelada ? ' Se detuvo antes de terminar: lo que falta sigue para preparar.' : ''} Están en Contactar y también abajo, en Mensajes preparados.</p>
    ${tablaTraza(hechos, ['negocio', 'demo', 'textos', 'donde', 'ver'], { visibles: 10 })}
    <a class="boton primario" href="#lote">Siguiente: 4. Contactar →</a>`;
  $('#ana-fin').hidden = false;
  const listaPreparados = $('#lista-preparados');
  if (listaPreparados) listaPreparados.innerHTML = tablaPreparados();
}
const tablaPreparados = () => tablaTraza(leads().filter((l) => l.analisis).sort((a, b) => (b.analisis.creado || '').localeCompare(a.analisis.creado || '')),
  ['preparado', 'negocio', 'demo', 'textos', 'donde', 'ver'], { vacio: 'Todavía no se preparó ningún mensaje.' });

function montarAnalizar() {
  const form = $('#form-analizar');
  const elegidos = () => candidatosAnalisis(form.rehacer.checked).slice(0, Math.max(0, Number(form.cantidad.value) || 0));
  // Costo antes de empezar, y el botón solo se activa si tiene sentido preparar.
  const pintar = () => {
    const lista = elegidos();
    const n = lista.length;
    const batch = form.modo.value === 'batch';
    const usd = costoEstimado(n, form.modelo.value, batch);
    const bloqueado = form.forzar && !form.forzar.checked && !form.rehacer.checked;
    $('#costo-analisis').textContent = !n ? 'No hay negocios para preparar.'
      : bloqueado ? 'Ya hay mensajes listos para el lote de hoy. Si igual querés preparar más, tildá "Preparar igual".'
        : CONF?.claves.anthropic ? `${cuenta(n, 'mensaje', 'mensajes')}: costo estimado USD ${num(usd, 2)} (unos USD ${num(usd / n, 3)} por negocio${batch ? ', a mitad de precio por ser batch' : ''}).`
          : `${cuenta(n, 'mensaje', 'mensajes')} con plantillas: gratis.`;
    $('#btn-analizar').disabled = Boolean(TAREA) || !n || bloqueado;
    // Qué plantilla le toca a cada uno, antes de gastar (se mantiene abierta la lista si estaba abierta).
    const abierta = $('#previa-analizar [data-previa]')?.open;
    $('#previa-analizar').innerHTML = !TAREA && n && !bloqueado ? previaPreparar(lista) : '';
    if (abierta && $('#previa-analizar [data-previa]')) $('#previa-analizar [data-previa]').open = true;
    return { n, batch, usd };
  };
  form.oninput = pintar;
  form.onchange = pintar;
  pintar();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const { batch, usd } = pintar();
    const lista = elegidos();
    if (!lista.length) return aviso('No hay negocios para preparar. ¿Revisaste las webs? ¿La prioridad mínima es muy alta?');
    if (usd >= 0.5 && !confirm(`Preparar ${num(lista.length)} mensajes con Claude cuesta alrededor de USD ${num(usd, 2)}. ¿Seguir?`)) return;
    const modelo = form.modelo.value || undefined;
    $('#btn-analizar').disabled = true;
    try {
      if (batch) {
        await prepararMensajes(lista, { batch: true, modelo, mantener: true });
        aviso('Batch enviado. Volvé en un rato y tocá "Traer resultados".');
        mostrar();
        return;
      }
      $('#previa-analizar').innerHTML = '';
      $('#ana-prog').hidden = false;
      $('#ana-fin').hidden = true;
      const desde = ahora();
      const r = await prepararMensajes(lista, { modelo, mantener: true });
      registrar(`Mensajes preparados para ${cuenta(lista.length, 'negocio', 'negocios')}${CONF?.claves.anthropic ? ` (${r.conIA} con Claude)` : ''}: ${nombresDe(lista)}`);
      guardar();
      if (form.isConnected) finPreparar(lista, r, desde);
      aviso('Mensajes listos. Siguiente paso: Contactar.');
    } catch (err) { aviso(err.message); } finally { if (form.isConnected) pintar(); }
  };
  // Los preparados sin Claude se rehacen con Claude, primero los de mayor prioridad y cada uno con la plantilla que tenía.
  const formRehacer = $('#form-rehacer');
  if (formRehacer) {
    const aRehacer = () => conTextosBase().slice(0, Math.max(0, Number(formRehacer.cantidad.value) || 0));
    const costoRehacer = () => {
      const n = aRehacer().length;
      const batch = formRehacer.modo.value === 'batch';
      $('#costo-rehacer').textContent = n ? `${cuenta(n, 'mensaje', 'mensajes')}: unos USD ${num(costoEstimado(n, undefined, batch), 2)}${batch ? ', a mitad de precio por ser batch' : ''}. Los primeros: ${nombresDe(aRehacer(), 3)}.` : '';
      $('#btn-rehacer-claude').disabled = Boolean(TAREA) || !n;
    };
    formRehacer.oninput = costoRehacer;
    formRehacer.onchange = costoRehacer;
    costoRehacer();
    formRehacer.onsubmit = async (e) => {
      e.preventDefault();
      if (TAREA) return aviso('Hay una tarea corriendo: esperá a que termine.');
      const lista = aRehacer();
      const batch = formRehacer.modo.value === 'batch';
      const usd = costoEstimado(lista.length, undefined, batch);
      if (!lista.length) return;
      if (usd >= 0.5 && !confirm(`Rehacer ${num(lista.length)} mensajes con Claude cuesta alrededor de USD ${num(usd, 2)}. ¿Seguir?`)) return;
      $('#btn-rehacer-claude').disabled = true;
      $('#btn-analizar').disabled = true;
      try {
        if (batch) {
          await prepararMensajes(lista, { batch: true, mantener: true });
          aviso('Batch enviado. Volvé en un rato y tocá "Traer resultados".');
          mostrar();
          return;
        }
        $('#previa-analizar').innerHTML = '';
        $('#ana-prog').hidden = false;
        $('#ana-fin').hidden = true;
        $('#ana-prog').scrollIntoView({ block: 'center', behavior: 'smooth' });
        const desde = ahora();
        const r = await prepararMensajes(lista, { mantener: true });
        registrar(`Mensajes rehechos con Claude para ${cuenta(lista.length, 'negocio', 'negocios')}: ${nombresDe(lista)}`);
        guardar();
        if (form.isConnected) finPreparar(lista, r, desde);
        if (formRehacer.isConnected) {
          const quedan = conTextosBase().length;
          if (!quedan) $('#bloque-rehacer').remove();
          else {
            const { baseLote } = estadoProceso();
            $('#texto-rehacer').innerHTML = textoRehacer(quedan, baseLote);
            formRehacer.cantidad.max = quedan;
            formRehacer.cantidad.value = Math.min(quedan, baseLote || tamanoLote());
            costoRehacer();
          }
        }
        aviso('Mensajes rehechos con Claude.');
      } catch (err) { aviso(err.message); if (formRehacer.isConnected) costoRehacer(); } finally { if (form.isConnected) pintar(); }
    };
  }
  $('#vista').onclick = async (e) => {
    const b = e.target.closest('[data-batch]');
    if (!b) return;
    const lote = E.batches.find((x) => x.id === b.dataset.batch);
    b.disabled = true;
    try {
      const leadsPorCustomId = Object.fromEntries(Object.entries(lote.mapa).filter(([, id]) => E.leads[id]).map(([cid, id]) => [cid, leadParaApi(E.leads[id])]));
      const r = await api('analizar', { accion: 'batch-resultados', id: lote.id, leadsPorCustomId, ajustes: ajustesMensaje() });
      lote.estado = r.estado;
      if (r.estado !== 'ended') { aviso('Todavía está en proceso. Probá en un rato.'); guardar(); mostrar(); return; }
      for (const [id, datos] of Object.entries(r.resultados)) guardarAnalisis(id, datos, lote.plantillas?.[id] || '');
      lote.procesado = true;
      registrar(`Batch recibido: ${Object.keys(r.resultados).length} mensajes: ${nombresDe(Object.keys(r.resultados).map((id) => E.leads[id]).filter(Boolean))}`);
      guardar();
      aviso('Mensajes guardados. Siguiente paso: Contactar.');
      mostrar();
    } catch (err) { aviso(err.message); b.disabled = false; }
  };
}

/* ---------- Contactar (lote del día) ---------- */
function filtroResponsable(l, filtro) {
  if (filtro === 'todos') return true;
  if (filtro === 'mios') return !l.pipeline.responsable || l.pipeline.responsable === E.ajustes.quien;
  return !l.pipeline.responsable;
}
function vistaLote() {
  const filtro = sessionStorage.getItem('radar-filtro-lote') || 'mios';
  const L = leads().filter((l) => filtroResponsable(l, filtro));
  const seg = seguimientosHoy(L);
  const nuevos = listosParaContactar(L).sort((a, b) => prioridad(b) - prioridad(a)).slice(0, tamanoLote());
  const conPais = variosPaises();
  const s = estadoProceso();
  const filtroHtml = `<label>Mostrar<select id="filtro-lote"><option value="mios"${filtro === 'mios' ? ' selected' : ''}>Míos y sin asignar</option><option value="libres"${filtro === 'libres' ? ' selected' : ''}>Sin asignar</option><option value="todos"${filtro === 'todos' ? ' selected' : ''}>Todos</option></select></label>`;
  return `
  ${cabeceraPaso('lote', filtroHtml)}
  <section class="bloque pasos-lote" id="lote-pasos">
    <h2>Para cada negocio, tres toques</h2>
    <ol>
      <li><b>Ver demo</b>: que el nombre, el teléfono y los textos estén bien.</li>
      <li><b>WhatsApp</b>: se abre con el mensaje escrito y lo mandás. Si no tiene, usá Llamar o Email.</li>
      <li><b>Marcar contactado</b>: agenda el seguimiento y le avisa a tu socio que ya está hecho.</li>
    </ol>
    <p class="${s.hechosHoy >= s.lote ? 'alerta' : 'tenue'}">Hoy contactaste ${num(s.hechosHoy)} de ${num(s.lote)} recomendados${s.hechosHoy >= s.lote ? ': lote completo. Mandar muchos más el mismo día arriesga que WhatsApp suspenda el número.' : '.'}</p>
  </section>
  ${seg.length ? `<h2>Seguimientos de hoy (${seg.length})</h2><div class="lote">${seg.map((l) => tarjeta(l, true, conPais)).join('')}</div>` : ''}
  <h2 style="margin-top:1.5rem">Primer contacto (${nuevos.length})</h2>
  ${nuevos.length ? `<div class="lote">${nuevos.map((l) => tarjeta(l, false, conPais)).join('')}</div>` : '<p class="vacio">No hay negocios con mensaje listos. Pasá por <a href="#analizar">Preparar mensajes</a>.</p>'}
  ${pieDePaso('lote')}`;
}

function tarjeta(l, esSeguimiento, conPais) {
  const a = l.auditoria || {};
  const [wa, conf] = numeroWhatsapp(l);
  const email = a.email_web || l.email;
  const problemas = (l.analisis.problemas || []).slice(0, 3);
  const an = l.analisis;
  const p = plantillaDe(l);
  return `<article class="tarjeta${esSeguimiento ? ' seguimiento' : ''}" data-id="${esc(l.id)}" data-seg="${esSeguimiento ? l.pipeline.intentos : ''}" data-etapa="${l.pipeline.etapa}" data-intentos="${l.pipeline.intentos || 0}">
    <header><h3>${esc(l.nombre)}</h3><span class="prio ${prioridad(l) >= 75 ? 'alta' : ''}">${prioridad(l)}</span></header>
    <p class="meta">${esc(nombreNicho(l.nicho))}, ${esc(l.localidad || '')}${conPais ? ` (${esc(paisCorto(l))})` : ''}. ${l.rating ? `${String(l.rating).replace('.', ',')} en Google (${l.resenas} reseñas). ` : ''}${a.url_final && a.estado_web === 'ok' ? `<a href="${esc(a.url_final)}" target="_blank" rel="noopener">Su web</a>. ` : 'Sin web propia. '}${esSeguimiento ? `Intento ${l.pipeline.intentos + 1} de 3.` : ''}</p>
    <p class="origen">${chipAdaptacion(adaptacion(l, p))} Mensaje preparado ${esc(cuandoCorto(an.creado, true))}${an.quien ? ` por ${esc(an.quien)}` : ''}, con ${esc(origenTextos(an).t)}. Demo: <b>${esc(p ? p.nombre : 'básica')}</b> (${esc(textoPlantilla(l, p))}).</p>
    ${vistasDe(l) ? `<p class="vio-demo">${textoVistas(vistasDe(l))}</p>` : ''}
    ${!esSeguimiento && problemas.length ? `<ul>${problemas.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    <label>Mensaje<textarea data-mensaje>Preparando el link de la demo…</textarea></label>
    <div class="botones">
      <button class="boton wa" data-accion="wa" ${wa ? `data-numero="${wa}"` : 'disabled'}>WhatsApp</button>
      ${email && !esSeguimiento ? `<button class="boton" data-accion="email" data-email="${esc(email)}">Email</button>` : ''}
      ${l.telefono || l.telefono_intl ? `<a class="boton" href="tel:+${esc(telefonoIntl(l))}">Llamar</a>` : ''}
      <button class="boton" data-accion="copiar">Copiar</button>
      <a class="boton" data-demo target="_blank" rel="noopener">Ver demo</a>
      <span class="confianza">${CONFIANZA[wa ? conf : '']}</span>
    </div>
    <div class="botones">
      <button class="boton primario" data-accion="contactado">Marcar contactado</button>
      <span class="recordatorio" hidden>¿Ya lo mandaste? Tocá Marcar contactado.</span>
      <button class="boton" data-accion="respondio">Respondió</button>
      <button class="boton peligro" data-accion="baja">No le escribimos más</button>
      <button class="boton" data-accion="detalle">Detalle</button>
    </div>
  </article>`;
}
async function montarLote() {
  $('#filtro-lote').onchange = (e) => { sessionStorage.setItem('radar-filtro-lote', e.target.value); mostrar(); };
  // Los links se arman todos juntos: los cortos se guardan en la base en un solo pedido.
  await Promise.all($$('.tarjeta').map(async (t) => {
    const l = E.leads[t.dataset.id];
    const url = await linkDemo(l);
    t.querySelector('[data-demo]').href = verDemo(url);
    const texto = t.dataset.seg ? seguimiento(l, Number(t.dataset.seg), url, E.ajustes.firma || E.ajustes.quien) : (l.analisis.mensaje_whatsapp || '').replaceAll('{DEMO_URL}', url);
    t.querySelector('[data-mensaje]').value = texto;
  }));
  // Si escribís un mensaje, la vista no se repinta sola con lo que llega de la base (se perdería lo escrito).
  $('#vista').oninput = () => { $('#vista').dataset.editado = '1'; };
  $('#vista').onclick = async (e) => {
    const b = e.target.closest('[data-accion]');
    if (!b) return;
    const t = b.closest('.tarjeta');
    const l = E.leads[t.dataset.id];
    if (!l) { aviso('Este negocio ya no está: lo borraron.'); t.remove(); return; }
    const texto = t.querySelector('[data-mensaje]').value;
    const accion = b.dataset.accion;
    // Puede que el otro lo haya contactado mientras tanto: avisar antes de escribirle de nuevo.
    const p = l.pipeline;
    if (accion !== 'copiar' && accion !== 'detalle' && (p.etapa !== t.dataset.etapa || String(p.intentos || 0) !== t.dataset.intentos)
      && !confirm(`${p.actualizado_por || p.contacto_por || 'Tu compañero'} ya lo pasó a "${NOMBRE_ETAPA[p.etapa]}"${p.actualizado ? ` (${haceCuanto(p.actualizado)})` : ''}. ¿Seguir igual?`)) return;
    // Pasado el lote del día se pregunta una vez: muchos mensajes el mismo día arriesgan el número.
    if (['wa', 'email'].includes(accion) && !t.dataset.seg && sessionStorage.getItem('radar-lote-extra') !== hoy()) {
      const s = estadoProceso();
      if (s.hechosHoy >= s.lote) {
        if (!confirm(`Hoy ya contactaste ${s.hechosHoy} y el lote recomendado es de ${s.lote}. Mandar muchos más el mismo día arriesga que WhatsApp suspenda el número. ¿Seguir igual?`)) return;
        sessionStorage.setItem('radar-lote-extra', hoy());
      }
    }
    const recordar = () => { t.classList.add('enviado'); t.querySelector('.recordatorio').hidden = false; };
    if (accion === 'wa') { window.open(`https://wa.me/${b.dataset.numero}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener'); recordar(); }
    else if (accion === 'email') {
      const url = await linkDemo(l);
      location.href = `mailto:${b.dataset.email}?subject=${encodeURIComponent(l.analisis.email_asunto || asuntoEmail(l))}&body=${encodeURIComponent((l.analisis.email_cuerpo || texto).replaceAll('{DEMO_URL}', url))}`;
      recordar();
    } else if (accion === 'copiar') { await navigator.clipboard.writeText(texto); aviso('Mensaje copiado.'); }
    else if (accion === 'detalle') abrirDetalle(l.id);
    else {
      marcar(l, accion === 'baja' ? 'baja' : accion);
      Object.assign(t.dataset, { etapa: l.pipeline.etapa, intentos: String(l.pipeline.intentos || 0) });
      t.style.opacity = '.4';
      aviso(accion === 'contactado' ? `Listo. El seguimiento queda para el ${l.pipeline.proximo || '—'}.` : 'Actualizado.');
      setTimeout(mostrar, 500);
    }
  };
}

/* ---------- Negocios: todos, con o sin analizar ---------- */
// Los filtros de rubro y país ofrecen solo lo que hay en la lista (y lo elegido, aunque ya no esté).
const opcionesFiltro = (claves, actual, nombre) => [...new Set([...claves, actual].filter(Boolean))]
  .sort((a, b) => nombre(a).localeCompare(nombre(b))).map((k) => `<option value="${esc(k)}"${k === actual ? ' selected' : ''}>${esc(nombre(k))}</option>`).join('');
const filtroRubro = (actual) => `<label>Rubro<select name="nicho"><option value="">Todos</option>${opcionesFiltro(todos().map((l) => l.nicho), actual, nombreNicho)}</select></label>`;
const filtroPais = (actual) => (variosPaises() || actual ? `<label>País<select name="pais"><option value="">Todos</option>${opcionesFiltro(todos().map(paisDe), actual, (k) => PAISES[k]?.nombre || k)}</select></label>` : '');

// En qué paso está cada negocio, para filtrar.
const PASOS_CRM = {
  referidos: ['Referidos de Maná', esReferido],
  sin_revisar: ['Sin revisar su web', (l) => !l.auditoria && !esReferido(l)],
  sin_mensaje: ['Prioritarios sin mensaje', (l) => l.auditoria && !l.analisis && l.pipeline.etapa === 'nuevo' && prioridad(l) >= umbral()],
  con_mensaje: ['Con mensaje, sin contactar', (l) => l.analisis && l.pipeline.etapa === 'nuevo'],
  genericas: ['Con demo genérica o a medias', (l) => l.analisis && l.pipeline.etapa === 'nuevo' && adaptacion(l)?.clase !== 'a-medida'],
  contactados: ['Ya contactados', (l) => l.pipeline.etapa !== 'nuevo'],
  bajos: ['Debajo de la prioridad mínima', (l) => l.auditoria && l.pipeline.etapa === 'nuevo' && prioridad(l) < umbral()],
};
const recienteDe = (iso) => (a, b) => (iso(b) || '').localeCompare(iso(a) || '');
const ORDEN_CRM = {
  prioridad: ['Prioridad', (a, b) => prioridad(b) - prioridad(a)],
  preparado: ['Mensaje más reciente', recienteDe((l) => l.analisis?.creado)],
  revisado: ['Revisado más reciente', recienteDe((l) => l.auditoria?.auditado)],
  encontrado: ['Encontrado más reciente', recienteDe((l) => l.creado)],
  cambio: ['Último movimiento', recienteDe(actualizadoLead)],
};
function vistaCrm() {
  const f = JSON.parse(sessionStorage.getItem('radar-filtro-crm') || '{}');
  const texto = (f.q || '').toLowerCase();
  const conPais = variosPaises();
  const paso = PASOS_CRM[f.paso];
  const orden = ORDEN_CRM[f.orden] || ORDEN_CRM.prioridad;
  const lista = todos().filter((l) => (!f.etapa || l.pipeline.etapa === f.etapa) && (!f.nicho || l.nicho === f.nicho) && (!f.pais || paisDe(l) === f.pais)
    && (!paso || paso[1](l)) && (!f.resp || (f.resp === '-' ? !l.pipeline.responsable : l.pipeline.responsable === f.resp))
    && (!texto || `${l.nombre} ${l.localidad} ${l.web || ''}`.toLowerCase().includes(texto)))
    .sort(orden[1]);
  const responsables = [...new Set(todos().map((l) => l.pipeline.responsable).filter(Boolean))];
  const ctx = contextoTraza();
  const fila = (l) => {
    const an = l.analisis;
    const p = an ? plantillaDe(l) : null;
    return `<tr class="clic" data-id="${esc(l.id)}"><td><b>${esc(l.nombre)}</b><small>${esc(localidadCorta(l))}${conPais ? ` (${esc(paisCorto(l))})` : ''}</small></td><td>${esc(nombreNicho(l.nicho))}</td>
      <td class="num">${prioridad(l) < 0 ? '–' : prioridad(l)}</td><td><span class="chip ${l.pipeline.etapa}">${NOMBRE_ETAPA[l.pipeline.etapa]}</span>${l.pipeline.responsable ? `<small>${esc(l.pipeline.responsable)}</small>` : ''}</td>
      <td>${an ? `${esc(cuandoCorto(an.creado))}${an.quien ? `<small>${esc(an.quien)}</small>` : ''}` : '–'}</td>
      <td>${an ? `${esc(p ? p.nombre : 'Demo básica')} ${chipAdaptacion(adaptacion(l, p))}` : '–'}</td>
      <td>${enlaceDonde(l, dondeEsta(l, ctx))}</td></tr>`;
  };
  return `
  <div class="cabecera"><div><h1>Todos los negocios</h1><p>Los encontrados, revisados o no, con su etapa, cuándo se les preparó el mensaje, con qué plantilla y dónde está cada uno. Sirve para buscar uno puntual: tocalo para ver el detalle, su mensaje, su demo y todo su recorrido. El día a día está en <a href="#planilla">Seguimiento</a>.</p></div><div class="cabecera-acciones">${botonAyuda('crm')}</div></div>
  <form id="filtros-crm" class="fila" style="margin-bottom:1rem">
    <label>Buscar<input name="q" value="${esc(f.q || '')}" placeholder="Nombre, localidad o web"></label>
    <label>En qué paso<select name="paso"><option value="">Todos</option>${Object.entries(PASOS_CRM).map(([k, [t]]) => `<option value="${k}"${f.paso === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    <label>Etapa<select name="etapa"><option value="">Todas</option>${ETAPAS.map((e) => `<option value="${e}"${f.etapa === e ? ' selected' : ''}>${NOMBRE_ETAPA[e]}</option>`).join('')}</select></label>
    ${filtroRubro(f.nicho)}
    ${filtroPais(f.pais)}
    <label>Responsable<select name="resp"><option value="">Todos</option><option value="-"${f.resp === '-' ? ' selected' : ''}>Sin asignar</option>${responsables.map((r) => `<option${f.resp === r ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label>
    <label>Ordenar por<select name="orden">${Object.entries(ORDEN_CRM).map(([k, [t]]) => `<option value="${k}"${(f.orden || 'prioridad') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
  </form>
  ${lista.length ? `<p class="tenue">${num(lista.length)} negocios${lista.length > 300 ? ', mostrando los primeros 300' : ''}.</p>
  <div class="tabla-scroll"><table class="traza"><thead><tr><th>Negocio</th><th>Rubro</th><th class="num">Prio.</th><th>Etapa</th><th>Mensaje preparado</th><th>Plantilla de la demo</th><th>Dónde está ahora</th></tr></thead><tbody>
  ${lista.slice(0, 300).map(fila).join('')}
  </tbody></table></div>` : '<p class="vacio">No hay negocios con esos filtros.</p>'}`;
}
function montarCrm() {
  const form = $('#filtros-crm');
  const aplicar = () => { sessionStorage.setItem('radar-filtro-crm', JSON.stringify(Object.fromEntries(new FormData(form)))); mostrar(); };
  form.onchange = aplicar;
  form.q.oninput = () => { clearTimeout(aplicar.t); aplicar.t = setTimeout(aplicar, 400); };
  form.onsubmit = (e) => { e.preventDefault(); aplicar(); };
  $('#vista').onclick = (e) => { const tr = e.target.closest('tr[data-id]'); if (tr && !e.target.closest('a, button')) abrirDetalle(tr.dataset.id); };
}

/* ---------- Referidos de Maná: los que escriben solos desde el sitio del estudio ---------- */
// Lo que contaron en el formulario (claves de lib/referidos.js, guardadas por api/referidos.js).
const ref = (l) => l.referido || {};
const textosDe = (claves, dic) => (claves || []).map((k) => dic[k]).filter(Boolean);
const resumenReferido = (l) => [PROYECTOS[ref(l).proyecto], OBJETIVOS[ref(l).objetivo], PRESUPUESTOS[ref(l).presupuesto], PLAZOS[ref(l).plazo]].filter(Boolean).join(' · ');
const referidosNuevos = () => todos().filter((l) => esReferido(l) && l.pipeline.etapa === 'nuevo')
  .sort((a, b) => (ref(b).recibido || '').localeCompare(ref(a).recibido || ''));
const PARA_SALUDO = { cero: 'una web nueva', rediseno: 'mejorar tu web', landing: 'una landing page', tienda: 'una tienda online', plataforma: 'una plataforma a medida', nose: 'tu web' };
// Por dónde responderle, primero lo que eligió, con el saludo ya escrito. La videollamada se arregla por WhatsApp o email.
function contactoReferido(l) {
  const r = ref(l);
  const [wa] = numeroWhatsapp(l);
  const quien = E.ajustes.quien ? `, soy ${E.ajustes.quien}` : '';
  const empresa = r.empresa && r.empresa !== r.contacto ? ` para ${r.empresa}` : '';
  const saludo = `Hola ${String(r.contacto || '').split(' ')[0]}${quien} de Maná. Recibimos tu consulta por ${PARA_SALUDO[r.proyecto] || 'tu web'}${empresa}. ¿Te viene bien que lo charlemos?`;
  const tel = String(l.telefono_intl || l.telefono || '').replace(/[^\d+]/g, '');
  const opciones = [
    wa && { id: 'whatsapp', t: 'WhatsApp', href: `https://wa.me/${wa}?text=${encodeURIComponent(saludo)}` },
    l.email && { id: 'email', t: 'Email', href: `mailto:${l.email}?subject=${encodeURIComponent('Tu consulta en Maná')}&body=${encodeURIComponent(saludo)}` },
    tel && { id: 'llamada', t: 'Llamar', href: `tel:${tel}` },
  ].filter(Boolean);
  const prefiere = r.preferencia === 'video' ? (wa ? 'whatsapp' : 'email') : r.preferencia;
  return opciones.map((o) => ({ ...o, pref: o.id === prefiere })).sort((a, b) => b.pref - a.pref);
}
function detalleReferido(l) {
  const r = ref(l);
  const plantilla = r.plantilla && PLANTILLAS.lista.find((p) => p.id === r.plantilla);
  const desde = [r.pagina, plantilla ? `mirando el diseño ${plantilla.nombre}` : '', r.para ? `con el link para ${r.para}` : ''].filter(Boolean).join(', ');
  const filas = [
    ['Contacto', r.contacto], ['Empresa', r.empresa], ['Qué quiere', PROYECTOS[r.proyecto]], ['Para qué', OBJETIVOS[r.objetivo]],
    ['Lo que necesita', textosDe(r.funciones, FUNCIONES).join(', ')], ['Ya tiene', textosDe(r.contenido, CONTENIDOS).join(', ')],
    ['Web actual', r.tiene_web === false ? 'No tiene' : ''], ['Presupuesto', PRESUPUESTOS[r.presupuesto]], ['Plazo', PLAZOS[r.plazo]],
    ['Prefiere', PREFERENCIAS[r.preferencia]], ['Escribió desde', desde],
  ].filter(([, v]) => v);
  return `<h3>Lo que contó en Maná</h3>
    <p class="tenue">Escribió ${esc(cuandoCorto(r.recibido || l.creado, true))} por el formulario "Hablemos" del sitio.</p>
    <dl>${filas.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    ${r.mensaje ? `<blockquote class="mensaje-referido">${esc(r.mensaje)}</blockquote>` : ''}
    <p class="acciones-referido">${contactoReferido(l).map((o) => `<a class="boton${o.pref ? ' primario' : ''}" href="${esc(o.href)}" target="_blank" rel="noopener">${esc(o.t)}${o.pref ? ' (prefiere)' : ''}</a>`).join(' ')}</p>`;
}
// En Hoy: los que esperan respuesta y, si no hay, los últimos que llegaron.
function bloqueReferidos() {
  const lista = todos().filter(esReferido).sort((a, b) => (ref(b).recibido || '').localeCompare(ref(a).recibido || ''));
  if (!lista.length) return '';
  const nuevos = lista.filter((l) => l.pipeline.etapa === 'nuevo');
  const ver = (nuevos.length ? nuevos : lista).slice(0, 6);
  return `<section class="bloque referidos-hoy" id="referidos-hoy" aria-labelledby="t-referidos"><h2 id="t-referidos">Referidos de Maná${nuevos.length ? ` <span class="chip mana">${num(nuevos.length)} sin responder</span>` : ''}</h2>
    <p class="tenue">${nuevos.length ? 'Escribieron por el sitio del estudio y esperan respuesta.' : 'Todos respondidos. Los últimos que llegaron:'} <a href="#planilla" data-abrir-pestana="referidos">Ver todos</a></p>
    <ul class="lista-vistas">${ver.map((l) => `<li><span><button type="button" class="enlace-chico" data-detalle="${esc(l.id)}">${esc(l.nombre)}</button> <span class="tenue">${esc(haceCuanto(ref(l).recibido || l.creado))}</span></span>
      <span class="tenue">${esc(resumenReferido(l) || 'Sin detalles')}</span>
      ${l.pipeline.etapa === 'nuevo' ? `<span class="responder">${contactoReferido(l).map((o) => `<a href="${esc(o.href)}" target="_blank" rel="noopener"${o.pref ? ' class="pref"' : ''}>${esc(o.t)}</a>`).join('')}</span>` : `<span class="tenue">${esc(NOMBRE_ETAPA[l.pipeline.etapa])}${l.pipeline.responsable ? `, lo tiene ${esc(l.pipeline.responsable)}` : ''}</span>`}</li>`).join('')}</ul>
  </section>`;
}

/* ---------- Planilla: el CRM ---------- */
// Un negocio entra a la planilla cuando se analiza (o si ya se lo contactó). Cada pestaña es un momento del seguimiento
// y las celdas se editan ahí mismo: el cambio va a la base y el otro lo ve en segundos.
const PESTANAS = [
  { id: 'referidos', t: 'Referidos de Maná', f: esReferido, orden: ['recibido', -1], columnas: () => COLUMNAS_REFERIDOS },
  { id: 'contactar', t: 'Para contactar', f: (l) => l.pipeline.etapa === 'nuevo' && !esReferido(l), orden: ['prioridad', -1] },
  { id: 'contactados', t: 'Contactados', f: (l) => l.pipeline.etapa === 'contactado', orden: ['proximo', 1] },
  { id: 'conversacion', t: 'En conversación', f: (l) => ['respondio', 'llamada', 'propuesta'].includes(l.pipeline.etapa), orden: ['actualizado', -1] },
  { id: 'clientes', t: 'Clientes', f: (l) => l.pipeline.etapa === 'ganado', orden: ['actualizado', -1] },
  { id: 'descartados', t: 'Descartados', f: (l) => ['perdido', 'baja'].includes(l.pipeline.etapa), orden: ['actualizado', -1] },
  { id: 'todos', t: 'Todos', f: () => true, orden: ['actualizado', -1] },
];
const enPlanilla = (l) => esReferido(l) || Boolean(l.analisis) || l.pipeline.etapa !== 'nuevo';
const PESTANA_INICIAL = 'contactar';
// A qué pestaña de etapa pasó un negocio (las de Referidos y Todos no son una etapa).
const pestanaDeEtapa = (l) => PESTANAS.find((x) => !['todos', 'referidos'].includes(x.id) && x.f(l));
const opciones = (lista, actual) => lista.map(([v, t]) => `<option value="${esc(v)}"${v === (actual || '') ? ' selected' : ''}>${esc(t)}</option>`).join('');
const opcionesGente = (gente, actual) => opciones([['', '—'], ...[...new Set([...gente, actual].filter(Boolean))].map((n) => [n, n])], actual);
const fechaCelda = (campo, valor, nombre) => `<input type="date" data-campo="${campo}" value="${esc(valor || '')}" aria-label="${nombre}">`;

const COLUMNAS_PLANILLA = [
  { id: 'negocio', t: 'Negocio', v: (l) => l.nombre.toLowerCase(), c: (l) => `<button type="button" class="enlace" data-detalle title="Ver detalle">${esc(l.nombre)}</button>${esReferido(l) ? '<small class="de-mana">Referido de Maná</small>' : ''}` },
  { id: 'rubro', t: 'Rubro', v: (l) => nombreNicho(l.nicho), c: (l) => esc(nombreNicho(l.nicho)) },
  { id: 'localidad', t: 'Localidad', v: localidadCorta, c: (l) => esc(localidadCorta(l)) },
  { id: 'pais', t: 'País', soloVarios: true, v: nombrePais, c: (l) => esc(paisCorto(l)) },
  { id: 'prioridad', t: 'Prio.', num: true, v: prioridad, c: (l) => (prioridad(l) < 0 ? '–' : `<span class="prio ${prioridad(l) >= 75 ? 'alta' : ''}">${prioridad(l)}</span>`) },
  { id: 'telefono', t: 'Teléfono', v: (l) => l.telefono || l.telefono_intl || '', c: (l) => {
    const [wa] = numeroWhatsapp(l);
    const tel = l.telefono || l.telefono_intl || '';
    return wa ? `<a href="https://wa.me/${wa}" target="_blank" rel="noopener" title="Abrir WhatsApp">${esc(tel || `+${wa}`)}</a>` : esc(tel || '–');
  } },
  { id: 'preparado', t: 'Mensaje y demo', v: (l) => l.analisis?.creado || '', c: (l) => {
    const an = l.analisis;
    if (!an) return '–';
    const p = plantillaDe(l);
    const ad = adaptacion(l, p);
    return `<span title="${esc(`Preparado ${cuandoCorto(an.creado, true)}${an.quien ? ` por ${an.quien}` : ''}, con ${origenTextos(an).t}. Demo: ${p ? p.nombre : 'básica'} (${textoPlantilla(l, p)}). ${ad.x}`)}">${esc(cuandoCorto(an.creado))} ${chipAdaptacion(ad)}<small>${esc(p ? p.nombre : 'Demo básica')}</small></span>`;
  } },
  { id: 'etapa', t: 'Estado', v: (l) => ETAPAS.indexOf(l.pipeline.etapa), c: (l) => `<select data-campo="etapa" class="etapa ${l.pipeline.etapa}" aria-label="Estado">${opciones(ETAPAS.map((e) => [e, NOMBRE_ETAPA[e]]), l.pipeline.etapa)}</select>` },
  { id: 'contacto_por', t: 'Contactó', v: (l) => l.pipeline.contacto_por || '', c: (l, gente) => `<select data-campo="contacto_por" aria-label="Contactó">${opcionesGente(gente, l.pipeline.contacto_por)}</select>` },
  { id: 'contactado_el', t: 'Fecha de contacto', v: (l) => l.pipeline.contactado_el || '', c: (l) => fechaCelda('contactado_el', l.pipeline.contactado_el, 'Fecha de contacto') },
  { id: 'proximo', t: 'Próximo seguimiento', v: (l) => l.pipeline.proximo || '', c: (l) => fechaCelda('proximo', l.pipeline.proximo, 'Próximo seguimiento') },
  { id: 'responsable', t: 'A cargo', v: (l) => l.pipeline.responsable || '', c: (l, gente) => `<select data-campo="responsable" aria-label="A cargo">${opcionesGente(gente, l.pipeline.responsable)}</select>` },
  { id: 'web', t: 'Su web nueva', v: (l) => Object.keys(ESTADO_WEB_CLIENTE).indexOf(l.pipeline.web || ''), c: (l) => `<select data-campo="web" class="web ${l.pipeline.web || ''}" aria-label="Su web nueva">${opciones(Object.entries(ESTADO_WEB_CLIENTE), l.pipeline.web)}</select>` },
  { id: 'nota', t: 'Notas', v: (l) => ultimaNota(l)?.fecha || '', c: (l) => {
    const n = ultimaNota(l);
    return `${n ? `<div class="ultima-nota" title="${esc(n.texto)}">${esc(n.texto)}<small>${esc(n.quien || '')}${n.quien ? ', ' : ''}${esc(haceCuanto(n.fecha))}</small></div>` : ''}<input data-campo="nota" placeholder="Agregar nota…" aria-label="Agregar nota">`;
  } },
  { id: 'actualizado', t: 'Último cambio', v: (l) => l.pipeline.actualizado || '', c: (l) => `${esc(haceCuanto(l.pipeline.actualizado))}${l.pipeline.actualizado_por ? `<small>${esc(l.pipeline.actualizado_por)}</small>` : ''}` },
];
// La pestaña de Referidos de Maná muestra lo que contaron en el formulario en vez de lo de la prospección.
const COLUMNAS_REFERIDOS = [
  { id: 'negocio', t: 'Quién', v: (l) => l.nombre.toLowerCase(), c: (l) => `<button type="button" class="enlace" data-detalle title="Ver detalle">${esc(l.nombre)}</button>${ref(l).contacto && ref(l).contacto !== l.nombre ? `<small>${esc(ref(l).contacto)}</small>` : ''}` },
  { id: 'recibido', t: 'Llegó', v: (l) => ref(l).recibido || l.creado || '', c: (l) => `${esc(cuandoCorto(ref(l).recibido || l.creado))}${l.pipeline.etapa === 'nuevo' ? '<small><span class="chip mana">Sin responder</span></small>' : ''}` },
  { id: 'proyecto', t: 'Qué quiere', v: (l) => PROYECTOS[ref(l).proyecto] || '', c: (l) => `<b>${esc(PROYECTOS[ref(l).proyecto] || '–')}</b><small>${esc([nombreNicho(l.nicho), OBJETIVOS[ref(l).objetivo]].filter(Boolean).join(' · '))}</small>` },
  { id: 'presupuesto', t: 'Presupuesto y plazo', v: (l) => Object.keys(PRESUPUESTOS).indexOf(ref(l).presupuesto), c: (l) => `${esc(PRESUPUESTOS[ref(l).presupuesto] || '–')}<small>${esc(PLAZOS[ref(l).plazo] || '')}</small>` },
  { id: 'responder', t: 'Responderle', v: (l) => PREFERENCIAS[ref(l).preferencia] || '', c: (l) => `<span class="responder">${contactoReferido(l).map((o) => `<a href="${esc(o.href)}" target="_blank" rel="noopener"${o.pref ? ' class="pref" title="Lo que prefiere"' : ''}>${esc(o.t)}</a>`).join('')}</span>` },
  { id: 'mensaje', t: 'Lo que contó', v: (l) => ref(l).mensaje || '', c: (l) => (ref(l).mensaje ? `<div class="ultima-nota" title="${esc(ref(l).mensaje)}">${esc(ref(l).mensaje)}</div>` : `<span class="tenue">${esc(textosDe(ref(l).funciones, FUNCIONES).join(', ') || '–')}</span>`) },
  ...['etapa', 'responsable', 'proximo', 'nota', 'actualizado'].map((id) => COLUMNAS_PLANILLA.find((c) => c.id === id)),
];
const ORDEN_DESCENDENTE = ['prioridad', 'preparado', 'nota', 'actualizado', 'recibido'];
const columnasPlanilla = () => (variosPaises() ? COLUMNAS_PLANILLA : COLUMNAS_PLANILLA.filter((c) => !c.soloVarios));
const columnasDe = (pestana) => (pestana.columnas ? pestana.columnas() : columnasPlanilla());

function filasPlanilla() {
  const f = JSON.parse(sessionStorage.getItem('radar-planilla') || '{}');
  const pestana = PESTANAS.find((p) => p.id === f.pestana) || PESTANAS.find((p) => p.id === PESTANA_INICIAL);
  const texto = (f.q || '').toLowerCase();
  const base = todos().filter((l) => enPlanilla(l) && (!f.pais || paisDe(l) === f.pais)
    && (!f.resp || (f.resp === '-' ? !l.pipeline.responsable : l.pipeline.responsable === f.resp))
    && (!texto || `${l.nombre} ${l.localidad || ''} ${(l.pipeline.notas || []).map((n) => n.texto).join(' ')}`.toLowerCase().includes(texto)));
  const [col, dir] = f.orden || pestana.orden;
  const c = columnasDe(pestana).find((x) => x.id === col) || COLUMNAS_PLANILLA[0];
  const vacio = (v) => v === '' || v == null || v === -1;
  const filas = base.filter(pestana.f).sort((a, b) => {
    const va = c.v(a);
    const vb = c.v(b);
    if (vacio(va) !== vacio(vb)) return vacio(va) ? 1 : -1; // los vacíos siempre al final
    return (typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb))) * dir || a.nombre.localeCompare(b.nombre);
  });
  return { f, pestana, base, filas, col, dir };
}

function vistaPlanilla() {
  const { f, pestana, base, filas, col, dir } = filasPlanilla();
  const gente = usuarios();
  const columnas = columnasDe(pestana);
  const sinResponder = referidosNuevos().length;
  return `
  ${cabeceraPaso('planilla')}
  <div class="pestanas" role="tablist" aria-label="Momento del seguimiento">${PESTANAS.map((p) => `<button type="button" role="tab" data-pestana="${p.id}" aria-selected="${p === pestana}"${p.id === 'referidos' && sinResponder ? ` class="hay-nuevos" title="${esc(cuenta(sinResponder, 'referido sin responder', 'referidos sin responder'))}"` : ''}>${p.t} <span class="cuenta">${num(base.filter(p.f).length)}</span></button>`).join('')}</div>
  ${pestana.id === 'referidos' ? '<p class="tenue nota-referidos">Escribieron por el formulario "Hablemos" del sitio de Maná. Respondé por donde prefieren (el botón resaltado): el saludo ya va escrito. Cuando cambies el Estado, también aparecen en la pestaña de esa etapa.</p>' : ''}
  <form id="filtros-planilla" class="barra-hoja">
    <label>Buscar<input name="q" value="${esc(f.q || '')}" placeholder="Negocio, localidad o nota"></label>
    <label>A cargo<select name="resp"><option value="">Todos</option><option value="-"${f.resp === '-' ? ' selected' : ''}>Sin asignar</option>${gente.map((n) => `<option${f.resp === n ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    ${filtroPais(f.pais)}
    <span class="tenue">${num(filas.length)} ${filas.length === 1 ? 'negocio' : 'negocios'}</span>
    <button class="boton chico" type="button" id="btn-csv"${filas.length ? '' : ' disabled'}>Descargar para Excel</button>
  </form>
  ${filas.length ? `<div class="hoja-scroll"><table class="hoja">
    <thead><tr>${columnas.map((c, i) => `<th class="${i ? '' : 'fija'}${c.num ? ' num' : ''}" aria-sort="${c.id === col ? (dir > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-orden="${c.id}">${c.t}${c.id === col ? (dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}</tr></thead>
    <tbody>${filas.map((l) => `<tr data-id="${esc(l.id)}">${columnas.map((c, i) => `<td class="${i ? '' : 'fija'}${c.num ? ' num' : ''}">${c.c(l, gente)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`
    : `<p class="vacio">${pestana.id === 'referidos' ? 'Todavía no escribió nadie por el sitio de Maná. Cuando alguien complete "Hablemos", aparece acá en segundos.' : todos().some(enPlanilla) ? 'No hay negocios en esta pestaña.' : 'Todavía no hay negocios acá: entran cuando se les prepara el mensaje en <a href="#analizar">Preparar mensajes</a>.'}</p>`}
  ${pieDePaso('planilla')}`;
}

const NOMBRE_CAMPO = { contacto_por: 'contactó', contactado_el: 'fecha de contacto', proximo: 'próximo seguimiento', responsable: 'a cargo', web: 'web nueva' };
function editarCelda(l, campo, valor) {
  const p = l.pipeline;
  if (campo === 'etapa') { if (ETAPAS.includes(valor) && valor !== p.etapa) marcar(l, valor); return; }
  if (!NOMBRE_CAMPO[campo]) return;
  // Anotar quién lo contactó en uno que estaba "Para contactar" lo pasa a Contactado.
  if (campo === 'contacto_por' && valor && p.etapa === 'nuevo') { p.contacto_por = valor; marcar(l, 'contactado'); return; }
  p[campo] = valor || (campo === 'web' ? '' : null);
  if (campo === 'contacto_por' && valor) p.contactado_el ||= hoy();
  tocar(l, `${l.nombre}: ${NOMBRE_CAMPO[campo]} → ${valor ? (campo === 'web' ? ESTADO_WEB_CLIENTE[valor] : valor) : '—'}`);
}

function montarPlanilla() {
  const vista = $('#vista');
  const form = $('#filtros-planilla');
  const filtro = (cambios) => sessionStorage.setItem('radar-planilla', JSON.stringify({ ...JSON.parse(sessionStorage.getItem('radar-planilla') || '{}'), ...cambios }));
  const aplicar = async (enfocar) => {
    filtro(Object.fromEntries(new FormData(form)));
    await mostrar({ conservarScroll: true });
    if (enfocar) { const q = $('#filtros-planilla [name="q"]'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  };
  form.onchange = (e) => { if (e.target.name !== 'q') aplicar(false); };
  form.q.oninput = () => { clearTimeout(aplicar.t); aplicar.t = setTimeout(() => aplicar(true), 400); };
  form.onsubmit = (e) => { e.preventDefault(); aplicar(true); };
  vista.onclick = (e) => {
    const p = e.target.closest('[data-pestana]');
    if (p) { filtro({ pestana: p.dataset.pestana, orden: null }); mostrar(); return; }
    const o = e.target.closest('[data-orden]');
    if (o) {
      const { col, dir } = filasPlanilla();
      const id = o.dataset.orden;
      filtro({ orden: [id, id === col ? -dir : ORDEN_DESCENDENTE.includes(id) ? -1 : 1] });
      mostrar({ conservarScroll: true });
      return;
    }
    if (e.target.closest('[data-detalle]')) abrirDetalle(e.target.closest('tr').dataset.id);
    else if (e.target.closest('#btn-csv')) descargarPlanilla();
  };
  // Cada celda se guarda al cambiarla. Las notas, con Enter o al salir de la celda.
  vista.onchange = (e) => {
    const campo = e.target.dataset?.campo;
    const l = campo && E.leads[e.target.closest('tr')?.dataset.id];
    if (!l) return;
    const pestana = filasPlanilla().pestana;
    if (campo === 'nota') { const texto = e.target.value.trim(); if (!texto) return; agregarNota(l, texto); } else editarCelda(l, campo, e.target.value);
    if (!pestana.f(l)) aviso(`${l.nombre} pasó a ${pestanaDeEtapa(l)?.t || 'otra pestaña'}.`);
    mostrar({ conservarScroll: true });
  };
  vista.onkeydown = (e) => { if (e.key === 'Enter' && e.target.dataset?.campo === 'nota') { e.preventDefault(); e.target.blur(); } };
}

function descargarPlanilla() {
  const { pestana, filas } = filasPlanilla();
  const columnas = [
    ['Negocio', (l) => l.nombre], ['Rubro', (l) => nombreNicho(l.nicho)], ['Localidad', localidadCorta], ['País', nombrePais],
    ['Prioridad', (l) => (prioridad(l) < 0 ? '' : prioridad(l))], ['Teléfono', (l) => l.telefono || l.telefono_intl || ''], ['Web actual', (l) => l.web || ''],
    ['Mensaje preparado', (l) => fechaHora(l.analisis?.creado)], ['Preparó', (l) => l.analisis?.quien || ''],
    ['Plantilla de la demo', (l) => (l.analisis ? plantillaDe(l)?.nombre || 'Demo básica' : '')], ['Textos', (l) => origenTextos(l.analisis)?.t || ''],
    ['Estado', (l) => NOMBRE_ETAPA[l.pipeline.etapa]], ['Contactó', (l) => l.pipeline.contacto_por || ''], ['Fecha de contacto', (l) => l.pipeline.contactado_el || ''],
    ['Próximo seguimiento', (l) => l.pipeline.proximo || ''], ['A cargo', (l) => l.pipeline.responsable || ''],
    ['Su web nueva', (l) => (l.pipeline.web ? ESTADO_WEB_CLIENTE[l.pipeline.web] : '')],
    ['Notas', (l) => (l.pipeline.notas || []).map((n) => `${fechaHora(n.fecha)} ${n.quien ? `${n.quien}: ` : ''}${n.texto}`).join(' | ')],
    ['Origen', (l) => (esReferido(l) ? 'Referido de Maná' : 'Prospección')], ['Email', (l) => l.email || l.auditoria?.email_web || ''],
    ['Pedido en Maná', (l) => (esReferido(l) ? resumenReferido(l) : '')], ['Lo que contó', (l) => ref(l).mensaje || ''],
  ];
  // Excel toma como fórmula lo que empieza con = + - @: se antepone un apóstrofo.
  const celda = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;
  const csv = `﻿${[columnas.map(([t]) => celda(t)).join(';'), ...filas.map((l) => columnas.map(([, f]) => celda(f(l))).join(';'))].join('\r\n')}`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `planilla-${pestana.id}-${hoy()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function abrirDetalle(id) {
  const l = E.leads[id];
  if (!l) return;
  const a = l.auditoria || {};
  const an = l.analisis;
  const d = $('#detalle');
  const demo = an ? await linkDemo(l) : null;
  // La demo: con qué plantilla, qué color y qué logo.
  const dm = l.demo || {};
  const usada = plantillaDe(l);
  // Sin elegir una a mano: la que se le asignó al preparar su mensaje o, si todavía no tiene, la que le tocaría.
  const automatica = plantillaDe({ ...l, demo: {} });
  const enfoque = enfoqueDe(l);
  const vistas = vistasDe(l);
  const detectado = colorDetectado(l);
  const logoLink = /^https?:\/\//i.test(dm.logo || '') ? dm.logo : '';
  const donde = dondeEsta(l);
  const textos = origenTextos(an);
  const ad = adaptacion(l, usada);
  const pasos = recorrido(l);
  d.classList.remove('ancho');
  d.oncancel = null;
  d.innerHTML = `<div class="interior">
    <button class="boton chico cerrar" data-cerrar>Cerrar</button>
    <h2>${esc(l.nombre)}</h2>
    <p class="donde"><b>Dónde está ahora:</b> ${enlaceDonde(l, donde)}</p>
    <dl>
      <dt>Rubro</dt><dd>${esc(nombreNicho(l.nicho))}${enfoque ? ` <span class="tenue">(${esc(nombreEnfoque(l.nicho, enfoque))})</span>` : ''}</dd>
      <dt>Localidad</dt><dd>${esc(l.localidad || '')}</dd>
      <dt>País</dt><dd>${esc(esReferido(l) && !l.pais ? ref(l).pais_otro || 'Otro país' : nombrePais(l))}${PAISES[paisDe(l)].idiomas.length > 1 || idiomaDe(l) === 'en' ? ` (mensajes en ${idiomaDe(l) === 'en' ? 'inglés' : 'español'})` : ''}</dd>
      <dt>Dirección</dt><dd>${esc(l.direccion || '–')}</dd>
      <dt>Teléfono</dt><dd>${esc(l.telefono || l.telefono_intl || '–')}</dd>
      <dt>Web</dt><dd>${l.web ? `<a href="${esc(l.web)}" target="_blank" rel="noopener">${esc(l.web)}</a>` : '–'}</dd>
      <dt>Email</dt><dd>${esc(a.email_web || l.email || '–')}</dd>
      <dt>Google</dt><dd>${l.rating ? `${l.rating} (${l.resenas} reseñas)` : '–'}${l.maps_url ? `, <a href="${esc(l.maps_url)}" target="_blank" rel="noopener">ver en Maps</a>` : ''}</dd>
      <dt>Prioridad</dt><dd>${a.prioridad ?? '–'}${a.prioridad != null ? ` (web ${a.score_oportunidad}, negocio ${a.score_valor})` : ''}</dd>
    </dl>
    ${esReferido(l) ? detalleReferido(l) : `${a.motivos?.length ? `<h3>Problemas detectados</h3><ul>${a.motivos.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
    <h3>Mensaje</h3>
    ${an ? `<p class="tenue">Preparado ${esc(cuandoCorto(an.creado, true))}${an.quien ? ` por <b>${esc(an.quien)}</b>` : ''}${an.via_batch ? ', en batch' : ''}, con ${esc(textos.t)}${textos.ia ? ` (${esc(an.modelo)}${an.costo_usd != null ? `, USD ${num(an.costo_usd, 4)}` : ''})` : ''}.</p>
      <p style="white-space:pre-wrap">${esc((an.mensaje_whatsapp || '').replaceAll('{DEMO_URL}', demo))}</p>
      ${an.email_cuerpo ? `<details><summary>Email: ${esc(an.email_asunto)}</summary><p style="white-space:pre-wrap">${esc(an.email_cuerpo.replaceAll('{DEMO_URL}', demo))}</p></details>` : ''}`
    : `<p class="tenue">Todavía no tiene mensaje: ${esc(donde.t.charAt(0).toLowerCase() + donde.t.slice(1))}.</p>`}
    <h3>Demo</h3>
    <p>${demo ? `<a class="boton" href="${esc(verDemo(demo))}" target="_blank" rel="noopener">Ver demo</a> ` : ''}Plantilla: <b>${esc(usada ? usada.nombre : 'Demo básica')}</b>, ${esc(textoPlantilla(l, usada))}.${demo ? '' : ' <span class="tenue">El link se arma cuando tiene mensaje (paso 3).</span>'}</p>
    ${ad ? `<p>${chipAdaptacion(ad)} ${esc(ad.x)}</p>` : ''}
    ${esViejo(l) ? '<p class="tenue">Está hecha con una versión anterior: se rehace con "Limpiar y rehacer" en Hoy o con "Analizar de nuevo".</p>' : ''}
    ${nivelPlantilla(l, usada) !== 'rubro' && dm.plantilla !== 'basica' ? `<p class="aviso-plantilla">${esc(nombreNicho(l.nicho))} no tiene plantilla propia${idiomaDe(l) === 'en' ? ' en inglés' : ''}: cuando la armes, sus demos (y las de los demás negocios del rubro) la usan. ${botonArmar(l.nicho)}</p>` : ''}
    ${an && !textos.ia && CONF?.claves.anthropic ? '<p class="tenue">Con "Analizar de nuevo" (abajo de todo) Claude escribe el mensaje y los textos de la demo con lo que dice su web.</p>' : ''}
    ${vistas ? `<p class="vio-demo">${textoVistas(vistas)}</p>` : ''}
    <form id="form-demo" class="fila">
      <label>Página<select name="plantilla">
        <option value="">Automática: ${esc(automatica ? automatica.nombre : 'demo básica (su rubro no tiene plantilla)')}</option>
        ${PLANTILLAS.lista.filter((p) => p.idioma === idiomaDe(l)).map((p) => `<option value="${esc(p.id)}"${dm.plantilla === p.id ? ' selected' : ''}>${esc(p.nombre)}${p.activa ? '' : ' (borrador)'}</option>`).join('')}
        <option value="basica"${dm.plantilla === 'basica' ? ' selected' : ''}>Demo básica</option>
      </select></label>
      <label>Color de su marca<select name="modo_color">
        <option value="">${detectado ? `Automático: el de ${esc(detectado.origen)}` : 'Automático: no se detectó, queda el de la plantilla'}</option>
        <option value="elegido"${hexNormal(dm.color) ? ' selected' : ''}>Elegido a mano</option>
        <option value="plantilla"${dm.color === 'plantilla' ? ' selected' : ''}>El de la plantilla</option>
      </select></label>
      <label>Color<input type="color" name="color" value="${esc(hexNormal(dm.color) || detectado?.color || '#2450b8')}"></label>
      <label>Logo<select name="logo">
        <option value="">Su nombre, en texto</option>
        ${a.logo ? `<option value="web"${dm.logo === 'web' ? ' selected' : ''}>El que está en su web</option>` : ''}
        <option value="link"${logoLink ? ' selected' : ''}>Otro (link a la imagen)</option>
      </select></label>
      <label id="campo-logo"${logoLink ? '' : ' hidden'}>Link del logo<input type="url" name="logo_link" value="${esc(logoLink)}" placeholder="https://…"></label>
      <button class="boton" type="submit">Guardar demo</button>
    </form>
    ${a.logo ? `<p class="tenue logo-web">Logo encontrado en su web: <img src="${esc(a.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer"> Fijate que sea el logo y no otra imagen antes de usarlo.</p>` : ''}`}
    <h3>Recorrido</h3>
    ${pasos.length ? `<ol class="recorrido">${pasos.map((x) => `<li>${esc(x.t)}<small>${esc(x.dia ? new Date(x.f).toLocaleDateString('es-AR') : cuandoCorto(x.f))}${x.q ? `, ${esc(x.q)}` : ''}</small></li>`).join('')}</ol>` : '<p class="tenue">Sin movimientos todavía.</p>'}
    <h3>Seguimiento</h3>
    ${l.pipeline.actualizado_por ? `<p class="tenue">Último cambio: ${esc(l.pipeline.actualizado_por)}, ${esc(haceCuanto(l.pipeline.actualizado))}.</p>` : ''}
    <form id="form-detalle" class="fila">
      <label>Etapa<select name="etapa">${opciones(ETAPAS.map((e) => [e, NOMBRE_ETAPA[e]]), l.pipeline.etapa)}</select></label>
      <label>Contactó<select name="contacto_por">${opcionesGente(usuarios(), l.pipeline.contacto_por)}</select></label>
      <label>Fecha de contacto<input type="date" name="contactado_el" value="${esc(l.pipeline.contactado_el || '')}"></label>
      <label>A cargo<input name="responsable" list="lista-gente" value="${esc(l.pipeline.responsable || '')}"></label>
      <datalist id="lista-gente">${usuarios().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <label>Próximo seguimiento<input type="date" name="proximo" value="${esc(l.pipeline.proximo || '')}"></label>
      <label>Su web nueva<select name="web">${opciones(Object.entries(ESTADO_WEB_CLIENTE), l.pipeline.web)}</select></label>
      <button class="boton primario" type="submit">Guardar</button>
    </form>
    <h3 style="margin-top:1.2rem">Notas</h3>
    <ul class="notas">${(l.pipeline.notas || []).slice().reverse().map((n) => `<li>${esc(n.texto)}<br><small>${new Date(n.fecha).toLocaleString('es-AR')}${n.quien ? `, ${esc(n.quien)}` : ''}</small></li>`).join('') || '<li class="tenue">Sin notas.</li>'}</ul>
    <form id="form-nota" class="fila"><label>Nueva nota<input name="texto" required placeholder="Ej.: pidió presupuesto, llamar el martes 18 h"></label><button class="boton" type="submit">Agregar</button></form>
    <p style="margin-top:1.2rem">${esReferido(l) ? '' : '<button class="boton chico" data-reanalizar>Analizar de nuevo</button> '}<button class="boton chico peligro" data-eliminar>Eliminar negocio</button></p>
  </div>`;
  d.showModal();
  d.onclick = async (e) => {
    if (e.target === d || e.target.closest('[data-cerrar]')) { d.close(); return; }
    if (e.target.closest('[data-eliminar]') && confirm(`¿Eliminar ${l.nombre}? Se borra también para tu compañero.`)) { borrarLead(id); registrar(`Eliminado: ${l.nombre}`); guardar(); d.close(); mostrar(); }
    if (e.target.closest('[data-reanalizar]')) {
      if (!l.auditoria) return aviso('Primero hay que auditarlo.');
      e.target.disabled = true;
      try {
        const [p] = asignarPlantillas([l], { mantener: true }).values();
        const r = await api('analizar', { accion: 'directo', leads: [leadParaApi(l, p)], ajustes: ajustesMensaje() });
        guardarAnalisis(id, r.resultados[id], p?.id || ''); guardar(); abrirDetalle(id);
      } catch (err) { aviso(err.message); e.target.disabled = false; }
    }
  };
  $('#form-detalle').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    // Solo se pisan los campos que se tocaron en el formulario: al cambiar la etapa, marcar() ya agenda el seguimiento.
    const antes = { ...l.pipeline };
    const etapa = f.get('etapa');
    if (etapa !== l.pipeline.etapa) marcar(l, etapa);
    for (const campo of ['contacto_por', 'contactado_el', 'responsable', 'proximo', 'web']) {
      const valor = String(f.get(campo) || '').trim();
      if (valor !== (antes[campo] || '')) l.pipeline[campo] = valor || (campo === 'web' ? '' : null);
    }
    tocar(l);
    aviso('Guardado.'); d.close(); mostrar({ conservarScroll: true });
  };
  $('#form-nota').onsubmit = (e) => {
    e.preventDefault();
    agregarNota(l, new FormData(e.target).get('texto'));
    abrirDetalle(id);
  };
  const formDemo = $('#form-demo');
  if (!formDemo) return; // los referidos de Maná no tienen demo
  formDemo.onchange = (e) => {
    if (e.target.name === 'color') formDemo.modo_color.value = 'elegido';
    if (e.target.name === 'logo') $('#campo-logo').hidden = e.target.value !== 'link';
  };
  formDemo.onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(formDemo);
    const modo = f.get('modo_color');
    let logo = f.get('logo');
    if (logo === 'link') {
      logo = String(f.get('logo_link') || '').trim();
      if (!/^https?:\/\//i.test(logo)) return aviso('Pegá el link de la imagen del logo, con https://');
    }
    l.demo = { plantilla: f.get('plantilla') || '', color: modo === 'elegido' ? f.get('color') : modo === 'plantilla' ? 'plantilla' : '', logo: logo || '', actualizado: ahora() };
    guardar();
    aviso('Demo guardada.');
    abrirDetalle(id);
  };
}

/* ---------- Plantillas de demo ---------- */
const NOMBRE_IDIOMA = { es: 'Español', en: 'Inglés' };
const pesoTexto = (bytes) => (bytes >= 1e6 ? `${num(bytes / 1e6, 1)} MB` : `${num(Math.max(1, Math.round(bytes / 1e3)))} KB`);
const paisesDeIdioma = (idioma) => Object.keys(PAISES).filter((k) => PAISES[k].idiomas.includes(idioma));
const cuandoFue = (iso) => { const t = haceCuanto(iso); return /^(hace|reci)/.test(t) ? t : `el ${t}`; };
const dominioDe = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
// Un negocio inventado para probar una plantilla, con los datos que suele tener uno real de cada idioma.
const NEGOCIOS_EJEMPLO = {
  es: { nombre: 'Nombre del Negocio', localidad: 'Palermo, CABA', direccion: 'Av. Santa Fe 1234, CABA', telefono: '011 4555-0000', telefono_intl: '+54 9 11 4555-0000', pais: 'AR', idioma: 'es' },
  en: { nombre: 'Business Name', localidad: 'Austin, TX', direccion: '1234 Congress Ave, Austin, TX', telefono: '(512) 555-0100', telefono_intl: '+1 512-555-0100', pais: 'US', idioma: 'en' },
};
const negocioEjemplo = (idioma, nicho) => ({ id: 'ejemplo', nicho: nicho || `${OTRO}ejemplo`, rating: 4.8, resenas: 127, maps_url: '', ...NEGOCIOS_EJEMPLO[idioma === 'en' ? 'en' : 'es'] });

// Las plantillas activas de un rubro e idioma, en cualquier país, de la más específica a la más general.
function plantillasDelRubro(nicho, idioma) {
  const cat = NICHOS[nicho]?.cat;
  const puntos = (p) => (!p.activa || p.idioma !== idioma ? 0 : p.rubros?.includes(nicho) ? 3 : cat && p.categorias?.includes(cat) ? 2 : p.categorias?.includes(TODOS_LOS_RUBROS) ? 1 : 0);
  return PLANTILLAS.lista.map((p) => [puntos(p), p]).filter(([n]) => n).sort((a, b) => b[0] - a[0]).map(([, p]) => p);
}
function alcancePlantilla(p) {
  const partes = (p.categorias || []).filter((k) => CATEGORIAS[k]).map((k) => `${CATEGORIAS[k]} (toda la categoría)`);
  partes.push(...(p.rubros || []).map(nombreRubro));
  if (p.categorias?.includes(TODOS_LOS_RUBROS)) partes.push('cualquier rubro que no tenga una propia');
  return partes.join(', ') || 'ningún rubro';
}
// Qué cambia Radar en una plantilla y qué conviene corregir (sale de analizarPlantilla en lib/demo.js).
function cambiosPlantilla(r, ejemplo = {}) {
  if (!r) return { cambia: [], avisos: [] };
  const c = r.campos || {};
  const ej = r.ejemplos || {};
  const veces = (n, uno, varios) => (n === 1 ? uno : `${varios} (${n})`);
  const cambia = [];
  const nombre = (c.nombre || 0) + (ej.nombre || 0);
  if (nombre) cambia.push(veces(nombre, 'el nombre', 'el nombre'));
  for (const [k, t] of [['telefono', 'el teléfono'], ['ciudad', 'la ciudad'], ['direccion', 'la dirección']]) { const n = (c[k] || 0) + (ej[k] || 0); if (n) cambia.push(veces(n, t, t)); }
  const wa = (r.whatsapp || 0) + (c.whatsapp || 0);
  if (wa) cambia.push(wa === 1 ? 'el botón de WhatsApp' : `${wa} botones de WhatsApp`);
  const tel = (r.llamar || 0) + (c.llamar || 0);
  if (tel) cambia.push(tel === 1 ? 'el botón de llamar' : `${tel} botones de llamar`);
  if (r.email) cambia.push('el email');
  if (r.mapas || c.mapa) cambia.push('el mapa');
  if (c.puntaje) cambia.push('el puntaje de Google');
  const textos = ['titulo', 'bajada', 'sobre', 'boton'].filter((k) => c[k]).length + Object.keys(c).filter((k) => k.startsWith('servicio')).length;
  if (textos) cambia.push(`${textos === 1 ? 'un texto' : `${textos} textos`} del mensaje preparado`);
  if (r.logo) cambia.push('el logo');
  if (ejemplo.color && !ejemplo.fijo) cambia.push('el color principal y sus tonos');
  const avisos = [];
  if (!nombre) avisos.push('No encontré dónde va el nombre del negocio: escribí {{nombre}} en la página o completá el nombre del negocio de ejemplo.');
  if (!wa && !tel) avisos.push('No tiene botones de WhatsApp ni para llamar: la demo vende más si el botón principal le escribe al negocio.');
  if (r.app) avisos.push('Parece una app (React, Vite o parecida) publicada en otro lado: puede quedar en blanco. Mirá la vista previa y, si no se ve, exportala como un solo archivo HTML.');
  if (r.bytes > 1.5e6) avisos.push(`Pesa ${pesoTexto(r.bytes)}: en el celular va a tardar en abrir. Casi siempre son imágenes pegadas adentro; mejor links a las imágenes.`);
  if (!ejemplo.color && !ejemplo.fijo) avisos.push('No tiene color principal elegido: todas las demos van a salir con sus colores, no con los de cada negocio.');
  if (r.formularios) avisos.push(`${r.formularios === 1 ? 'El formulario no manda' : 'Los formularios no mandan'} nada en la demo: muestra un aviso de cómo llegarían las consultas.`);
  return { cambia, avisos };
}
const listaCambios = (r, ejemplo) => {
  const { cambia, avisos } = cambiosPlantilla(r, ejemplo);
  return `${cambia.length ? `<p class="cambia"><b>Radar cambia:</b> ${esc(cambia.join(', '))}.</p>` : ''}${avisos.length ? `<ul class="avisos-plantilla">${avisos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}`;
};

// Tipos de negocio de los rubros elegidos (enfoques en lib/config.js), para las plantillas pensadas para uno en particular.
const enfoquesDe = (rubros) => {
  const vistos = new Map();
  for (const k of rubros) for (const [e, x] of Object.entries(NICHOS[k]?.enfoques || {})) if (!vistos.has(e)) vistos.set(e, x.nombre);
  return vistos;
};
const NOMBRE_GENERAL = 'Los que no muestran un tipo claro';
const textoEnfoques = (p) => (p.enfoques?.length ? p.enfoques.map((e) => (e === 'general' ? 'sin tipo claro' : nombreEnfoque(p.rubros?.find((k) => NICHOS[k]?.enfoques?.[e]) || 'construccion', e) || e)).join(', ') : '');

function vistaPlantillas() {
  const lista = PLANTILLAS.lista;
  // Negocios que todavía se pueden contactar, por rubro e idioma: dónde una plantilla rinde más.
  const pendientes = {};
  for (const l of leads()) {
    if (['ganado', 'perdido', 'baja'].includes(l.pipeline.etapa)) continue;
    const k = `${l.nicho}|${idiomaDe(l)}`;
    pendientes[k] = (pendientes[k] || 0) + 1;
  }
  const primero = Object.entries(pendientes).filter(([k]) => { const [nicho, idioma] = k.split('|'); return NICHOS[nicho] && !plantillasDelRubro(nicho, idioma).length; })
    .sort((a, b) => b[1] - a[1]).slice(0, 3);
  // Las del nivel más específico: si son varias, se turnan entre los negocios del rubro.
  const celda = (nicho, idioma) => {
    const todas = plantillasDelRubro(nicho, idioma);
    if (!todas.length) return '<span class="tenue">Demo básica</span>';
    const p = todas[0];
    const nivel = (x) => (x.rubros?.includes(nicho) ? 3 : x.categorias?.includes(NICHOS[nicho]?.cat) ? 2 : 1);
    const mismas = todas.filter((x) => nivel(x) === nivel(p));
    const por = p.rubros?.includes(nicho) ? '' : p.categorias?.includes(NICHOS[nicho]?.cat) ? ' <span class="tenue">(la de su categoría)</span>' : ' <span class="tenue">(la general)</span>';
    return `${mismas.length > 1 ? `<span class="chip">${num(mismas.length)} se turnan</span> ` : ''}${mismas.map((x) => `<button type="button" class="enlace-chico" data-pl-editar="${esc(x.id)}">${esc(x.nombre)}</button>`).join(', ')}${por}`;
  };
  const cubiertos = Object.keys(NICHOS).filter((k) => plantillasDelRubro(k, 'es').length).length;
  const faltan = rubrosSinPlantilla();
  const filas = Object.entries(CATEGORIAS).map(([kc, nc]) => `<tr class="grupo-fila"><th colspan="5">${esc(nc)}</th></tr>
    ${Object.entries(NICHOS).filter(([, n]) => n.cat === kc).map(([k, n]) => `<tr><td>${esc(n.nombre)}</td><td class="num">${num(pendientes[`${k}|es`] || 0)}${pendientes[`${k}|en`] ? ` / ${num(pendientes[`${k}|en`])} en inglés` : ''}</td><td>${celda(k, 'es')}</td><td>${celda(k, 'en')}</td>
      <td><button type="button" class="boton chico" data-pl-nueva="${k}">Agregar</button></td></tr>`).join('')}`).join('');
  const sinBase = CONF && !conBase();
  return `
  <div class="cabecera"><div><h1>Plantillas de demo</h1><p>Páginas completas por rubro que Radar usa como base de cada demo: les pone el nombre, el contacto, la ciudad, los textos del mensaje y el color de cada negocio. Los rubros sin plantilla siguen con la demo básica.</p></div>
    <div class="cabecera-acciones"><button type="button" class="boton primario" id="btn-nueva-plantilla"${sinBase ? ' disabled' : ''}>Agregar plantilla</button>${botonAyuda('plantillas')}</div></div>
  ${sinBase ? '<p class="nota">Las plantillas se guardan en la base de datos compartida y falta <code>DATABASE_URL</code> en Vercel.</p>' : ''}
  ${PLANTILLAS.error ? `<p class="nota">No se pudieron traer las plantillas: ${esc(PLANTILLAS.error)}</p>` : ''}
  <section class="bloque" id="faltan-plantilla"><h2>Rubros que necesitan plantilla</h2>
    ${faltan.length ? `<p>Tienen negocios prioritarios para contactar, pero no una plantilla de su rubro: sus demos salen con la básica o con una que no es de su rubro. Primero los que más negocios tienen.</p>
      <div class="tabla-scroll"><table class="traza"><thead><tr><th>Rubro</th><th class="num">Para contactar</th><th class="num">Ya con mensaje</th><th>Hoy salen con</th><th></th></tr></thead><tbody>
      ${faltan.map((g) => `<tr><td><b>${esc(nombreRubroIdioma(g))}</b></td><td class="num">${num(g.n)}</td><td class="num">${num(g.conMensaje)}</td><td>${esc([...g.usan].join(' o '))}</td>
        <td><span class="acciones-fila">${NICHOS[g.nicho] ? `${botonArmar(g.nicho, 'Instrucciones para la IA', 'boton chico')}<button type="button" class="boton chico" data-pl-nueva="${esc(g.nicho)}">Cargar la plantilla</button>` : botonArmar(g.nicho)}</span></td></tr>`).join('')}
      </tbody></table></div>
      <p class="tenue">Al cargarla, las demos de esos negocios pasan a usarla, también las de los que ya tienen mensaje. Si además querés que Claude escriba los textos para la plantilla nueva, rehacé sus mensajes en Preparar mensajes.</p>`
    : '<p class="tenue">Todos los negocios prioritarios para contactar tienen la plantilla de su rubro.</p>'}
  </section>
  <section class="bloque" id="bloque-plantillas"><h2>Plantillas cargadas (${num(lista.length)})</h2>
    ${lista.length ? `<div class="plantillas">${lista.map(tarjetaPlantilla).join('')}</div>` : '<p class="vacio">Todavía no hay plantillas. Armá la primera para el rubro que más vas a contactar (abajo te decimos cuál) y cargala con "Agregar plantilla".</p>'}
  </section>
  <section class="bloque" id="cobertura"><h2>Por rubro</h2>
    <p>${num(cubiertos)} de ${num(Object.keys(NICHOS).length)} rubros tienen plantilla en español. ${primero.length ? `Conviene armar primero: ${primero.map(([k, n]) => { const [nicho, idioma] = k.split('|'); return `<b>${esc(nombreRubro(nicho))}</b>${idioma === 'en' ? ' en inglés' : ''} (${cuenta(n, 'negocio', 'negocios')})`; }).join(', ')}.` : ''}</p>
    <p class="tenue">Cada negocio usa la plantilla de su rubro en su idioma; si no hay, la de su categoría y, si tampoco, la general. En el detalle de cada negocio se puede elegir otra. La columna Negocios cuenta los que todavía se pueden contactar.</p>
    <div class="tabla-scroll cobertura"><table><thead><tr><th>Rubro</th><th class="num">Negocios</th><th>En español</th><th>En inglés</th><th></th></tr></thead><tbody>${filas}</tbody></table></div>
  </section>
  <section class="bloque" id="como-plantilla"><h2>Cómo armar una plantilla</h2>
    <p>Una página completa del rubro, la mejor que podamos hacer, en <b>un solo archivo HTML</b>. Se carga de tres formas: subiendo el archivo, pegando el código o trayéndola de un link (Radar guarda una copia; las imágenes y estilos se siguen cargando de la página original).</p>
    <p>Para que Radar la adapte a cada negocio hay dos caminos, y se pueden combinar:</p>
    <ol>
      <li><b>Con campos</b> (lo mejor): escribir <code>{{nombre}}</code>, <code>{{telefono}}</code> y compañía donde van los datos del negocio. Si la armás con una IA (Claude, ChatGPT, Lovable), elegí el rubro y el tipo de negocio, completá los links de la competencia y pegale estas instrucciones: piden un sitio completo, con las páginas y funciones de ese rubro, listo para que Radar lo adapte.</li>
      <li><b>Con datos de ejemplo</b>: si la página ya tiene el nombre, el teléfono o la ciudad de un negocio inventado, al cargarla escribí cuáles son y Radar los cambia por los de cada negocio. Usá datos únicos: si la ciudad de ejemplo es "Centro", cambiaría también "Centro médico".</li>
    </ol>
    <div class="fila" id="elegir-instrucciones">
      <label>Rubro<select id="instr-rubro"><option value="">Cualquiera</option>${opcionesRubro(sessionStorage.getItem('radar-instr-rubro') ?? 'construccion')}</select></label>
      <label>Tipo de negocio<select id="instr-enfoque"></select></label>
    </div>
    <div class="instrucciones"><pre id="instrucciones-ia"></pre><button type="button" class="boton chico" id="btn-copiar-instrucciones">Copiar instrucciones</button></div>
    <p>Siempre, sin hacer nada: los botones de WhatsApp, de llamar y de email pasan a ser los del negocio, los mapas de Google muestran su dirección, y los formularios no mandan nada (avisan cómo llegarían las consultas). El color principal y sus tonos pasan al de la marca del negocio, si se detectó (o se eligió en su detalle).</p>
    <details><summary>Todos los campos</summary>
      <div class="tabla-scroll"><table><thead><tr><th>Campo</th><th>Qué pone</th></tr></thead><tbody>
        ${CAMPOS.map(([k, t]) => `<tr><td><code>{{${k}}}</code></td><td>${esc(t)}</td></tr>`).join('')}
        <tr><td><code>{{campo|texto}}</code></td><td>El texto después de la barra queda si el negocio no tiene ese dato.</td></tr>
        <tr><td><code>data-radar="logo"</code></td><td>Ahí va su logo, si en su detalle se eligió uno; si no, su nombre.</td></tr>
        <tr><td><code>data-radar-si="puntaje"</code></td><td>Esa parte se saca si el negocio no tiene el dato (sirve con cualquier campo).</td></tr>
      </tbody></table></div>
    </details>
    <details><summary>Consejos</summary><ul>
      <li>Basala en las mejores webs de la competencia (qué secciones tienen, qué piden, qué muestran), pero con textos e imágenes propios: copiar los suyos es plagio.</li>
      <li>Nada de testimonios, cifras ni premios que parezcan reales: la demo la ve el dueño del negocio y, si dice "20 años de trayectoria" y tiene 5, perdemos credibilidad. En salud y abogacía, además, la publicidad está regulada.</li>
      <li>Español neutro (sin vos ni tú): así la misma plantilla sirve para Argentina, España y México. Para un país en particular, cargala solo para ese país.</li>
      <li>Probala con un negocio real antes de guardarla y mirala en el celular.</li>
      <li>Si la cambiás, las demos que ya mandaste también cambian. Si la eliminás, esas demos siguen andando.</li>
    </ul></details>
  </section>`;
}
function tarjetaPlantilla(p) {
  return `<article class="plantilla" data-id="${esc(p.id)}">
    <header><h3>${esc(p.nombre)}</h3><span class="chip">${NOMBRE_IDIOMA[p.idioma] || p.idioma}</span>${p.activa ? '' : '<span class="chip contactado">Borrador: no se usa</span>'}</header>
    <p class="meta">Para ${esc(alcancePlantilla(p))}${p.enfoques?.length ? ` (${esc(textoEnfoques(p))})` : ''}${p.paises?.length ? `. Solo en ${esc(p.paises.map((k) => PAISES[k]?.corto || k).join(', '))}` : ''}.</p>
    ${p.activa ? `<p class="meta">${cuenta(leads().filter((l) => l.analisis && !['perdido', 'baja'].includes(l.pipeline.etapa) && plantillaDe(l)?.id === p.id).length, 'demo la usa', 'demos la usan')}.</p>` : ''}
    <p class="meta">${pesoTexto(p.bytes || 0)}${p.ejemplo?.color && !p.ejemplo.fijo ? `. Color principal <span class="muestra-color" style="background:${esc(p.ejemplo.color)}"></span>` : ''}. Actualizada ${esc(cuandoFue(p.actualizado))}${p.quien ? ` por ${esc(p.quien)}` : ''}.</p>
    ${listaCambios(p.resumen, p.ejemplo)}
    ${p.referencias?.length ? `<p class="meta">Referencias: ${p.referencias.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(dominioDe(u))}</a>`).join(', ')}</p>` : ''}
    ${p.notas ? `<p class="meta notas-plantilla">${esc(p.notas)}</p>` : ''}
    <div class="botones">
      <button type="button" class="boton chico" data-pl-probar="${esc(p.id)}">Ver demo de ejemplo</button>
      <button type="button" class="boton chico" data-pl-editar="${esc(p.id)}">Editar y probar</button>
      <button type="button" class="boton chico" data-pl-descargar="${esc(p.id)}">Descargar HTML</button>
      <button type="button" class="boton chico peligro" data-pl-borrar="${esc(p.id)}">Eliminar</button>
    </div>
  </article>`;
}
async function montarPlantillas() {
  $('#btn-nueva-plantilla').onclick = () => abrirPlantilla();
  const pintarInstrucciones = () => {
    const rubro = $('#instr-rubro').value;
    const enfoques = enfoquesDe(rubro ? [rubro] : []);
    const previo = $('#instr-enfoque').value;
    $('#instr-enfoque').innerHTML = `<option value="">${enfoques.size ? 'Cualquiera del rubro' : 'Este rubro no distingue tipos'}</option>${[...enfoques].map(([k, n]) => `<option value="${k}"${k === previo ? ' selected' : ''}>${esc(n)}</option>`).join('')}`;
    $('#instr-enfoque').disabled = !enfoques.size;
    $('#instrucciones-ia').textContent = instruccionesPlantilla({ nicho: rubro, enfoque: $('#instr-enfoque').value });
    try { sessionStorage.setItem('radar-instr-rubro', rubro); } catch { /* se olvida */ }
  };
  $('#instr-rubro').onchange = pintarInstrucciones;
  $('#instr-enfoque').onchange = pintarInstrucciones;
  pintarInstrucciones();
  $('#btn-copiar-instrucciones').onclick = async () => {
    try { await navigator.clipboard.writeText($('#instrucciones-ia').textContent); aviso('Instrucciones copiadas. Completá los links de la competencia.'); } catch { aviso('No se pudo copiar: seleccioná el texto y copialo.'); }
  };
  $('#vista').onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { plEditar, plNueva, plProbar, plDescargar, plBorrar } = b.dataset;
    if (plEditar) abrirPlantilla(plEditar);
    else if (plNueva) abrirPlantilla(null, { rubro: plNueva });
    else if (plProbar) {
      const p = PLANTILLAS.lista.find((x) => x.id === plProbar);
      const ejemplo = negocioEjemplo(p.idioma, p.rubros?.[0]);
      window.open(`${location.origin}/d/ejemplo#${await comprimir(datosDemo(ejemplo, p))}`, '_blank', 'noopener');
    } else if (plDescargar) {
      b.disabled = true;
      try {
        const { plantilla } = await api('plantillas', { accion: 'leer', id: plDescargar });
        descargarHtml(plantilla.html, plantilla.nombre);
      } catch (err) { aviso(err.message); } finally { b.disabled = false; }
    } else if (plBorrar) {
      const p = PLANTILLAS.lista.find((x) => x.id === plBorrar);
      if (!confirm(`¿Eliminar la plantilla "${p.nombre}"? Las demos nuevas de sus rubros salen con otra plantilla o con la básica. Las que ya mandaste siguen andando.`)) return;
      try {
        await api('plantillas', { accion: 'borrar', id: p.id, quien: E.ajustes.quien });
        PLANTILLAS.lista = PLANTILLAS.lista.filter((x) => x.id !== p.id);
        registrar(`Plantilla eliminada: ${p.nombre}`);
        guardar();
        mostrar({ conservarScroll: true });
      } catch (err) { aviso(err.message); }
    }
  };
  // Al abrir la pantalla se traen las del otro, por si cargó alguna.
  if (Date.now() - (PLANTILLAS.cargadas || 0) > 10000) {
    const antes = estable(PLANTILLAS.lista);
    await cargarPlantillas();
    if (estable(PLANTILLAS.lista) !== antes && vistaActual() === 'plantillas' && !$('#detalle').open) mostrar({ conservarScroll: true });
  }
}
function descargarHtml(html, nombre) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  a.download = `${slug(nombre)}.html`;
  a.click();
  URL.revokeObjectURL(a.href);
}
// Con <base>, las imágenes y estilos con rutas relativas se siguen cargando de la página original.
function conBaseHref(html, url) {
  if (/<base\s[^>]*href/i.test(html)) return html;
  const base = `<base href="${esc(url)}">`;
  return /<head(?:\s[^>]*)?>/i.test(html) ? html.replace(/<head(?:\s[^>]*)?>/i, (m) => m + base) : base + html;
}

// Editor de una plantilla (nueva o existente), con vista previa sobre un negocio de ejemplo o uno real.
async function abrirPlantilla(id, { rubro } = {}) {
  const d = $('#detalle');
  let p = null;
  const est = { html: '', cambiada: false, origen: '' };
  if (id) {
    try { p = (await api('plantillas', { accion: 'leer', id })).plantilla; } catch (err) { aviso(err.message); return; }
    est.html = p.html;
    est.origen = p.origen || '';
  }
  p ||= { nombre: '', idioma: 'es', rubros: rubro ? [rubro] : [], categorias: [], paises: [], activa: true, ejemplo: {}, referencias: [], notas: '' };
  est.color = p.ejemplo?.color || '';
  const ej = p.ejemplo || {};
  const rubros = Object.entries(CATEGORIAS).map(([kc, nc]) => `<fieldset class="categoria" data-categoria="${kc}"><legend>${esc(nc)}</legend>
    <label class="check toda"><input type="checkbox" name="categoria" value="${kc}"${p.categorias.includes(kc) ? ' checked' : ''}> Toda la categoría</label>
    ${Object.entries(NICHOS).filter(([, n]) => n.cat === kc).map(([k, n]) => `<label class="check" data-texto="${esc(sinTildes([n.nombre, ...n.es, ...n.en].join(' ')))}"><input type="checkbox" name="rubro" value="${k}"${p.rubros.includes(k) ? ' checked' : ''}> ${esc(n.nombre)}</label>`).join('')}
  </fieldset>`).join('');
  d.classList.add('ancho');
  d.innerHTML = `<div class="interior">
    <button type="button" class="boton chico cerrar" data-cerrar-plantilla>Cerrar</button>
    <h2>${id ? 'Editar plantilla' : 'Nueva plantilla'}</h2>
    <form id="form-plantilla" class="form-plantilla">
      <div class="fila">
        <label>Nombre<input name="nombre" required maxlength="120" value="${esc(p.nombre)}" placeholder="Ej.: Clínica de implantes premium"></label>
        <label>Idioma de los textos<select name="idioma">${Object.entries(NOMBRE_IDIOMA).map(([k, t]) => `<option value="${k}"${p.idioma === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="check"><input type="checkbox" name="activa"${p.activa ? ' checked' : ''}> Usarla en las demos (sin tildar queda como borrador)</label>
      </div>

      <fieldset class="elegir-rubros"><legend>Para qué rubros <span class="tenue" id="cuenta-rubros-pl"></span></legend>
        <div class="fila">
          <label>Filtrar la lista<input type="search" id="filtro-rubros-pl" placeholder="Ej.: dentista, abogado, gimnasio" autocomplete="off"></label>
          <label class="check"><input type="checkbox" name="categoria" value="${TODOS_LOS_RUBROS}"${p.categorias.includes(TODOS_LOS_RUBROS) ? ' checked' : ''}> También para cualquier rubro que no tenga una propia</label>
        </div>
        <div class="rubros">${rubros}</div>
      </fieldset>
      <fieldset class="caja" id="caja-enfoques" hidden><legend>Para qué tipo de negocio <span class="tenue">(sin marcar: para todos; entre las que empatan, se turnan)</span></legend><div class="fila" id="enfoques-pl"></div>
        <p class="tenue">A cada negocio le toca primero la plantilla de su tipo (sale de su nombre y su web). Si hay varias para el mismo tipo, se reparten parejo.</p></fieldset>
      <fieldset class="caja"><legend>Países <span class="tenue">(sin marcar: todos los de ese idioma)</span></legend><div class="fila" id="paises-pl"></div></fieldset>

      <fieldset class="caja"><legend>La página</legend>
        <p class="tenue" id="pagina-actual"></p>
        <div class="fila fuentes" role="radiogroup" aria-label="Cómo cargarla">
          <label class="check"><input type="radio" name="fuente" value="archivo" checked> Subir el archivo HTML</label>
          <label class="check"><input type="radio" name="fuente" value="pegar"> Pegar el código</label>
          <label class="check"><input type="radio" name="fuente" value="link"> Traerla de un link</label>
        </div>
        <div data-fuente="archivo"><label>Archivo<input type="file" id="archivo-plantilla" accept=".html,.htm,text/html"></label></div>
        <div data-fuente="pegar" hidden><label>Código HTML<textarea id="codigo-plantilla" rows="7" spellcheck="false" placeholder="<!doctype html>…"></textarea></label></div>
        <div data-fuente="link" hidden><div class="fila"><label>Link de la página<input type="url" id="link-plantilla" value="${esc(est.origen)}" placeholder="https://…"></label><button type="button" class="boton" id="btn-traer">Traer la página</button></div>
          <p class="tenue">Sirve con páginas publicadas en Netlify, Vercel, GitHub Pages, WordPress o parecidas. Las apps de React, Lovable o Framer pueden no verse: en ese caso, exportá el HTML.</p></div>
        <div id="analisis-pl"></div>
      </fieldset>

      <details class="caja"${EJEMPLOS.some(([k]) => ej[k]) ? ' open' : ''}><summary>Datos del negocio de ejemplo (si la página no usa {{nombre}} y compañía)</summary>
        <div class="fila">${EJEMPLOS.map(([k, t]) => `<label>${t} de ejemplo<input name="ej_${k}" value="${esc(ej[k] || '')}" maxlength="200"></label>`).join('')}</div>
        <p class="tenue">Tal como aparecen en la página. Radar los cambia, en todos lados, por los de cada negocio.</p>
      </details>

      <fieldset class="caja"><legend>Color principal de la plantilla</legend>
        <div class="colores" id="colores-pl"></div>
        <label class="check"><input type="checkbox" name="fijo"${ej.fijo ? ' checked' : ''}> No cambiar los colores: la demo sale siempre con los de la plantilla</label>
        <p class="tenue">Este color y sus tonos parecidos pasan al color de la marca de cada negocio (el que se ve en su web o el que elijas en su detalle), cuidando que el texto encima se siga leyendo.</p>
      </fieldset>

      <div class="fila">
        <label>Páginas de referencia, una por línea<textarea name="referencias" rows="2" placeholder="https://la-mejor-clinica-del-rubro.com">${esc((p.referencias || []).join('\n'))}</textarea></label>
        <label>Notas<textarea name="notas" rows="2" placeholder="En qué se basa, qué secciones tiene, qué falta">${esc(p.notas || '')}</textarea></label>
      </div>

      <fieldset class="caja"><legend>Probarla</legend>
        <div class="fila">
          <label>Con<select id="probar-con"></select></label>
          <label class="check"><input type="checkbox" id="probar-color"> Con otro color de marca <input type="color" id="color-prueba" value="#7b3fc4" aria-label="Color de marca de prueba"></label>
          <label class="check"><input type="checkbox" id="vista-celular" checked> Como en el celular</label>
          <button type="button" class="boton" id="btn-vista-previa">Ver vista previa</button>
        </div>
        <div class="marco-previa celular" id="marco-previa" hidden><iframe title="Vista previa de la plantilla" sandbox="allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox"></iframe></div>
      </fieldset>

      <div class="fila acciones-plantilla">
        ${id ? '<button type="button" class="boton" id="btn-descargar-actual">Descargar la página</button>' : ''}
        <span></span>
        <button type="button" class="boton" data-cerrar-plantilla>Cancelar</button>
        <button class="boton primario" type="submit" id="btn-guardar-plantilla">Guardar plantilla</button>
      </div>
    </form>
  </div>`;
  d.showModal();
  const form = $('#form-plantilla');
  const ejemploForm = () => ({ ...Object.fromEntries(EJEMPLOS.map(([k]) => [k, String(form[`ej_${k}`].value || '').trim()])), color: est.color, fijo: form.fijo.checked });
  const leer = () => ({
    nombre: form.nombre.value.trim(), idioma: form.idioma.value, activa: form.activa.checked,
    rubros: $$('input[name="rubro"]:checked', form).map((x) => x.value),
    categorias: $$('input[name="categoria"]:checked', form).map((x) => x.value),
    paises: $$('input[name="pais"]:checked', form).map((x) => x.value),
    enfoques: $$('input[name="enfoque"]:checked', form).map((x) => x.value),
    ejemplo: ejemploForm(),
    referencias: form.referencias.value.split(/\s+/).filter((u) => /^https?:\/\//i.test(u)),
    notas: form.notas.value.trim(),
  });
  const pintarPaises = () => {
    const elegidos = new Set($$('input[name="pais"]:checked', form).map((x) => x.value).concat(form.dataset.listo ? [] : p.paises));
    $('#paises-pl').innerHTML = paisesDeIdioma(form.idioma.value).map((k) => `<label class="check"><input type="checkbox" name="pais" value="${k}"${elegidos.has(k) ? ' checked' : ''}> ${esc(PAISES[k].nombre)}</label>`).join('');
    form.dataset.listo = '1';
  };
  const pintarEnfoques = () => {
    const rubros = $$('input[name="rubro"]:checked', form).map((x) => x.value);
    const enfoques = enfoquesDe(rubros);
    const elegidos = new Set($$('input[name="enfoque"]:checked', form).map((x) => x.value).concat(form.dataset.enfoquesListos ? [] : p.enfoques || []));
    form.dataset.enfoquesListos = '1';
    $('#caja-enfoques').hidden = !enfoques.size;
    $('#enfoques-pl').innerHTML = enfoques.size ? [...enfoques, ['general', NOMBRE_GENERAL]].map(([k, n]) => `<label class="check"><input type="checkbox" name="enfoque" value="${k}"${elegidos.has(k) ? ' checked' : ''}> ${esc(n)}</label>`).join('') : '';
  };
  // Negocios para probar: los de esos rubros en ese idioma, primero los que ya tienen mensaje.
  const pintarProbar = () => {
    const f = leer();
    const sel = $('#probar-con');
    const previo = sel.value;
    const sirve = (l) => idiomaDe(l) === f.idioma && (f.rubros.includes(l.nicho) || f.categorias.includes(NICHOS[l.nicho]?.cat) || f.categorias.includes(TODOS_LOS_RUBROS));
    const lista = leads().filter(sirve).sort((a, b) => Boolean(b.analisis) - Boolean(a.analisis) || prioridad(b) - prioridad(a)).slice(0, 40);
    sel.innerHTML = `<option value="">Un negocio de ejemplo</option>${lista.map((l) => `<option value="${esc(l.id)}">${esc(l.nombre)} (${esc(localidadCorta(l))})${l.analisis ? '' : ', sin mensaje'}</option>`).join('')}`;
    if (lista.some((l) => l.id === previo)) sel.value = previo;
    $('#cuenta-rubros-pl').textContent = f.rubros.length || f.categorias.length ? `(${[f.rubros.length ? cuenta(f.rubros.length, 'rubro', 'rubros') : '', f.categorias.filter((k) => k !== TODOS_LOS_RUBROS).length ? cuenta(f.categorias.filter((k) => k !== TODOS_LOS_RUBROS).length, 'categoría', 'categorías') : '', f.categorias.includes(TODOS_LOS_RUBROS) ? 'y los demás' : ''].filter(Boolean).join(', ')})` : '';
  };
  const pintarColores = (r) => {
    const candidatos = [...new Set([est.color, ...(r?.colores || [])].filter(Boolean))];
    $('#colores-pl').innerHTML = `${candidatos.map((hex) => `<label class="muestra"><input type="radio" name="color" value="${hex}"${hex === est.color ? ' checked' : ''}><span style="background:${hex}"></span>${hex}</label>`).join('')}
      <label class="muestra">Otro <input type="color" id="color-otro" value="${esc(est.color || '#2450b8')}"></label>
      ${candidatos.length ? '' : '<span class="tenue">No encontré colores con tono en la página: elegilo a mano.</span>'}`;
  };
  const analizar = () => {
    $('#pagina-actual').textContent = est.html ? `Página cargada: ${pesoTexto(new Blob([est.html]).size)}${est.origen ? `, copiada de ${dominioDe(est.origen)}` : ''}${est.cambiada && id ? ' (nueva, sin guardar)' : ''}.` : 'Todavía no hay página.';
    if (!est.html) { $('#analisis-pl').innerHTML = ''; pintarColores(null); return null; }
    const r = analizarPlantilla(est.html, ejemploForm());
    if (!est.color && r.colores[0] && !form.dataset.colorVisto) est.color = r.colores[0];
    form.dataset.colorVisto = '1';
    $('#analisis-pl').innerHTML = `${r.titulo ? `<p class="tenue">Título de la página: ${esc(r.titulo)}</p>` : ''}${listaCambios(r, ejemploForm())}`;
    pintarColores(r);
    return r;
  };
  const vistaPrevia = () => {
    if (!est.html) return aviso('Primero cargá la página.');
    const f = leer();
    const lead = E.leads[$('#probar-con').value] || negocioEjemplo(f.idioma, f.rubros[0]);
    const datos = datosDemo(lead, { id: 'previa' });
    if ($('#probar-color').checked) datos.cm = $('#color-prueba').value;
    const marco = $('#marco-previa');
    marco.hidden = false;
    marco.classList.toggle('celular', $('#vista-celular').checked);
    marco.querySelector('iframe').srcdoc = adaptarPlantilla(est.html, datos, f.ejemplo);
  };
  const nuevaPagina = (html, origen = '') => {
    est.html = html;
    est.origen = origen;
    est.cambiada = true;
    analizar();
    vistaPrevia();
  };
  const filtrar = () => {
    const q = sinTildes($('#filtro-rubros-pl').value.trim());
    for (const fs of $$('.rubros .categoria', form)) {
      let visibles = 0;
      for (const lb of $$('label[data-texto]', fs)) { const ok = !q || lb.dataset.texto.includes(q); lb.hidden = !ok; if (ok) visibles++; }
      fs.hidden = !visibles;
    }
  };
  let sucio = false;
  const cerrar = () => { if (!sucio || confirm('¿Cerrar sin guardar los cambios?')) d.close(); };
  pintarPaises();
  pintarEnfoques();
  pintarProbar();
  analizar();
  if (est.html) vistaPrevia();

  d.onclick = (e) => { if (e.target.closest('[data-cerrar-plantilla]')) cerrar(); };
  d.oncancel = (e) => { if (sucio && !confirm('¿Cerrar sin guardar los cambios?')) e.preventDefault(); };
  form.oninput = (e) => {
    sucio = true;
    if (e.target.id === 'filtro-rubros-pl') return filtrar();
    if (e.target.id === 'color-otro') { est.color = e.target.value; for (const x of $$('input[name="color"]', form)) x.checked = false; analizar(); return; }
    if (e.target.id === 'codigo-plantilla') { clearTimeout(form.t); form.t = setTimeout(() => nuevaPagina(e.target.value), 500); return; }
    if (e.target.name?.startsWith('ej_')) { clearTimeout(form.t); form.t = setTimeout(analizar, 300); }
  };
  form.onchange = (e) => {
    const t = e.target;
    if (t.name === 'fuente') for (const div of $$('[data-fuente]', form)) div.hidden = div.dataset.fuente !== t.value;
    if (t.name === 'idioma') { pintarPaises(); pintarProbar(); }
    if (t.name === 'rubro' || t.name === 'categoria') { pintarProbar(); pintarEnfoques(); }
    if (t.name === 'color') { est.color = t.value; analizar(); }
    if (t.name === 'fijo') analizar();
    if (['probar-con', 'probar-color', 'color-prueba', 'vista-celular'].includes(t.id) && est.html) vistaPrevia();
  };
  $('#archivo-plantilla').onchange = async (e) => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    if (!/\.html?$/i.test(archivo.name) && archivo.type !== 'text/html') { aviso('Subí el archivo .html de la página (si es un .zip, descomprimilo antes).'); return; }
    nuevaPagina(await archivo.text());
  };
  $('#btn-traer').onclick = async (e) => {
    const url = $('#link-plantilla').value.trim();
    if (!url) return aviso('Pegá el link de la página.');
    e.target.disabled = true;
    try {
      const r = await api('plantillas', { accion: 'traer', url });
      nuevaPagina(conBaseHref(r.html, r.url), r.url);
      aviso('Página traída. Mirá la vista previa.');
    } catch (err) { aviso(err.message); } finally { e.target.disabled = false; }
  };
  $('#btn-vista-previa').onclick = vistaPrevia;
  if ($('#btn-descargar-actual')) $('#btn-descargar-actual').onclick = () => descargarHtml(est.html, p.nombre || 'plantilla');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = leer();
    if (!est.html) return aviso('Falta la página: subí el archivo, pegá el código o traela de un link.');
    if (!f.rubros.length && !f.categorias.length) return aviso('Elegí al menos un rubro o una categoría.');
    const resumen = analizarPlantilla(est.html, f.ejemplo);
    const plantilla = { ...f, id: p.id, origen: est.origen, resumen, bytes: resumen.bytes, ...(est.cambiada ? { html: est.html } : {}) };
    const boton = $('#btn-guardar-plantilla');
    boton.disabled = true;
    boton.textContent = 'Guardando…';
    try {
      const r = await api('plantillas', { accion: 'guardar', plantilla, quien: E.ajustes.quien });
      PLANTILLAS.lista = [r.plantilla, ...PLANTILLAS.lista.filter((x) => x.id !== r.plantilla.id)];
      idb.escribir('plantillas', PLANTILLAS.lista).catch(() => {});
      registrar(`Plantilla ${id ? 'actualizada' : 'nueva'}: ${r.plantilla.nombre}`);
      guardar();
      sucio = false;
      d.close();
      aviso(r.plantilla.activa ? 'Plantilla guardada. Las demos de sus rubros ya la usan.' : 'Plantilla guardada como borrador.');
      if (vistaActual() === 'plantillas') mostrar({ conservarScroll: true });
    } catch (err) { aviso(err.message); boton.disabled = false; boton.textContent = 'Guardar plantilla'; }
  };
}

/* ---------- Configuración ---------- */
function vistaConfig() {
  const A = E.ajustes;
  const clave = (k, ok) => `<div class="estado-clave"><span class="punto ${ok ? 'ok' : ''}"></span><code>${k}</code>: ${ok ? 'cargada' : 'falta'}</div>`;
  const u = usoGoogle();
  return `
  <div class="cabecera"><div><h1>Configuración</h1><p>Cómo firmamos los mensajes, cuántos contactamos por día y las claves del panel.</p></div><div class="cabecera-acciones">${botonAyuda('config')}</div></div>
  <section class="bloque"><h2>Cómo firmamos</h2>
    <form id="form-ajustes" class="fila">
      <label>Tu nombre<input name="quien" value="${esc(A.quien)}" required></label>
      <label>Firma de los mensajes<input name="firma" value="${esc(A.firma)}" placeholder="Si queda vacío, tu nombre"></label>
      <label>Marca<input name="marca" value="${esc(A.marca)}" placeholder="Nombre del estudio"></label>
      <label>Web para la firma<input name="firma_web" value="${esc(A.firma_web)}" placeholder="https://…"></label>
      <label>Prioridad mínima<input type="number" name="umbral" min="0" max="100" value="${esc(A.umbral)}"></label>
      <label>Tamaño del lote<input type="number" name="tamano_lote" min="1" max="60" value="${esc(A.tamano_lote)}"></label>
      <button class="boton primario" type="submit">Guardar</button>
    </form>
    <p class="tenue" style="margin-top:.8rem"><b>Prioridad mínima</b>: desde qué puntaje (0 a 100) un negocio vale la pena contactar; 45 es un buen punto de partida. <b>Tamaño del lote</b>: cuántos negocios nuevos contactás por día; más de 30 por número arriesga que WhatsApp lo suspenda.</p>
  </section>
  <section class="bloque" id="bloque-limites"><h2>Límites de Google</h2>
    <p>Búsquedas usadas hoy: <b>${num(u.hoy)} de ${num(u.diario)}</b>. En el mes: <b>${num(u.mes)} de ${num(u.cupoMes)}</b>. ${u.compartido ? 'Se cuentan las de los dos, en la base.' : 'Se cuentan solo las de este navegador (falta la base de datos).'}</p>
    <p class="tenue">Google da 1.000 búsquedas gratis por mes; el tope de 30 por día reparte el cupo en el mes y evita que una búsqueda grande lo gaste de una. El día de Google arranca a la medianoche de California (4 o 5 de la mañana de Argentina). Para cambiar los topes: <code>PLACES_LIMITE_DIARIO</code> y <code>PLACES_CUPO_MES</code> en Vercel (lo que pase de 1.000 por mes lo cobra Google).</p>
  </section>
  <section class="bloque" id="bloque-claves"><h2>Claves en Vercel</h2>
    ${CONF ? clave('DATABASE_URL (base de datos compartida)', CONF.claves.base) + clave('GOOGLE_MAPS_API_KEY', CONF.claves.google) + clave('ANTHROPIC_API_KEY', CONF.claves.anthropic) + clave('PAGESPEED_API_KEY (opcional, usa la de Google si falta)', CONF.claves.pagespeed) : ''}
    ${CONF ? clave('PLANILLA_URL (reporte en Google Sheets)', CONF.claves.planilla) : ''}
    <p style="margin-top:1rem">Se cargan en Vercel, no acá: proyecto <b>radar-panel</b>, Settings, Environment Variables. Después de agregarlas hay que hacer Redeploy del último deployment para que tomen efecto. Opcionales: <code>CLAUDE_MODEL</code> (por defecto claude-sonnet-5), <code>CLAUDE_MODEL_ECONOMICO</code> (por ejemplo claude-haiku-4-5-20251001), <code>PRIORIDAD_MODELO_PRINCIPAL</code> y <code>NICHOS_MODELO_PRINCIPAL</code>.</p>
    <p>En Google Cloud: habilitar Places API (New) y PageSpeed Insights API, crear una API key restringida a esas dos y, para no pagar nunca, limitar Text Search a 30 llamadas por día (Places API (New), Cuotas, SearchTextRequest por día): así no se pasa de las 1.000 gratis del mes.</p>
  </section>
  <section class="bloque"><h2>Reporte en Google Sheets</h2>
    ${CONF?.claves.planilla ? `<p>Cada cambio del panel se manda solo a la planilla: una fila por negocio en la hoja Leads, el historial en Actividad y los totales en Resumen.</p>
      <p class="tenue">${esc(estadoPlanilla())}</p>
      <div class="fila"><button class="boton" id="btn-planilla">Probar y mandar todo</button>${PLANILLA.url ? `<a class="boton" href="${esc(PLANILLA.url)}" target="_blank" rel="noopener">Abrir planilla</a>` : ''}</div>`
    : '<p>Todavía no está conectada. En la planilla: Extensiones, Apps Script, pegar el archivo <code>planilla/Codigo.gs</code> del repositorio, implementarlo como aplicación web con acceso "Cualquier usuario" y cargar la URL en Vercel como <code>PLANILLA_URL</code>.</p>'}
  </section>
  <section class="bloque" id="bloque-datos"><h2>Datos</h2>
    ${conBase() ? `<p>Todo se guarda en la base de datos compartida (Supabase): lo que carga uno lo ve el otro en segundos. Este navegador guarda además una copia para abrir rápido y seguir andando si se corta internet (se sube cuando vuelve).</p>
      <p class="tenue">${esc(SYNC.error ? `Último intento con error: ${SYNC.error}` : SYNC.ultimo ? `Sincronizado ${haceCuanto(SYNC.ultimo)}.` : 'Todavía no se sincronizó.')}</p>
      <p>Exportar sirve como copia de seguridad. Importar suma un archivo exportado antes a la base, sin pisar lo que ya hay (gana el cambio más reciente de cada negocio).</p>`
    : '<p>Los datos se guardan solo en este navegador porque falta <code>DATABASE_URL</code> en Vercel. Mientras tanto, para compartir la lista exportala y que tu compañero la importe: se combinan sin pisarse (gana el cambio más reciente de cada negocio).</p>'}
    <p class="tenue">${num(todos().length)} negocios, ${num(E.batches.length)} batches, ${num(E.eventos.length)} eventos.</p>
    <div class="fila">
      ${conBase() ? '<button class="boton" id="btn-sync">Sincronizar ahora</button>' : ''}
      <button class="boton" id="btn-exportar">Exportar archivo</button>
      <label class="boton" style="display:inline-flex">Importar archivo<input type="file" id="archivo-importar" accept=".json,application/json" hidden></label>
      <button class="boton peligro" id="btn-borrar">Borrar todos los negocios</button>
      <button class="boton" id="btn-salir">Cerrar sesión</button>
    </div>
  </section>`;
}
function montarConfig() {
  $('#form-ajustes').onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    // Los ajustes se guardan por nombre: con un nombre nuevo se suben como ajustes nuevos.
    if (f.quien !== E.ajustes.quien) SYNC.ajustes = '';
    Object.assign(E.ajustes, f, { umbral: Number(f.umbral), tamano_lote: Number(f.tamano_lote) });
    localStorage.setItem('radar-quien', E.ajustes.quien);
    guardar(); pintarUsuario(); aviso('Guardado.');
  };
  $('#btn-exportar').onclick = () => {
    const blob = new Blob([JSON.stringify(E)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `radar-${hoy()}-${slug(E.ajustes.quien || 'datos')}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  $('#archivo-importar').onchange = async (e) => {
    try {
      const otro = JSON.parse(await e.target.files[0].text());
      const n = combinar(otro);
      guardar(); aviso(`Importado: ${n.nuevos} negocios nuevos y ${n.actualizados} actualizados.`); mostrar();
    } catch { aviso('El archivo no es válido.'); }
  };
  $('#btn-borrar').onclick = () => {
    const n = todos().length;
    if (!n) return aviso('No hay negocios para borrar.');
    const alcance = conBase() ? 'Se borran de la base, para los dos.' : 'Se borran de este navegador.';
    if (prompt(`Vas a borrar ${num(n)} negocios. ${alcance} Exportá antes si los querés conservar.\n\nPara confirmar escribí BORRAR:`)?.trim().toUpperCase() !== 'BORRAR') return;
    for (const id of Object.keys(E.leads)) borrarLead(id);
    registrar(`Borrados todos los negocios (${n})`);
    guardar(); mostrar();
  };
  const botonSync = $('#btn-sync');
  if (botonSync) botonSync.onclick = async () => {
    botonSync.disabled = true;
    await sincronizar();
    aviso(SYNC.error ? `No se pudo: ${SYNC.error}` : 'Sincronizado.');
    mostrar();
  };
  $('#btn-salir').onclick = salir;
  const botonPlanilla = $('#btn-planilla');
  if (botonPlanilla) botonPlanilla.onclick = async () => {
    if (TAREA) return aviso('Hay una tarea corriendo: la planilla se actualiza cuando termine.');
    botonPlanilla.disabled = true;
    await planillaEnCurso;
    PLANILLA.huellas = {};
    PLANILLA.eventos = '';
    await sincronizarPlanilla(true);
    aviso(PLANILLA.error || (todos().length ? 'Planilla actualizada.' : 'Planilla conectada. Todavía no hay negocios para mandar.'));
    mostrar();
  };
}
// Importar un archivo exportado: cada negocio se junta con el de acá igual que en la base (lib/fusion.js).
function combinar(otro) {
  let nuevos = 0, actualizados = 0;
  for (const [id, l] of Object.entries(otro.leads || {})) {
    const mio = E.leads[id];
    if (!mio) { E.leads[id] = l; nuevos++; continue; }
    const antes = estable(mio);
    reemplazar(mio, fusionarLead(mio, l));
    if (estable(mio) !== antes) actualizados++;
  }
  const ids = new Set(E.batches.map((b) => b.id));
  for (const b of otro.batches || []) if (!ids.has(b.id)) E.batches.push(b);
  combinarEventos(otro.eventos);
  if (conBase()) SYNC.eventos.push(...(otro.eventos || []));
  return { nuevos, actualizados };
}

/* ---------- router y arranque ---------- */
const VISTAS = {
  guia: [vistaGuia, montarGuia], inicio: [vistaInicio, montarInicio], buscar: [vistaBuscar, montarBuscar], auditar: [vistaAuditar, montarAuditar],
  brecha: [vistaBrecha], analizar: [vistaAnalizar, montarAnalizar], lote: [vistaLote, montarLote], planilla: [vistaPlanilla, montarPlanilla],
  crm: [vistaCrm, montarCrm], plantillas: [vistaPlantillas, montarPlantillas], config: [vistaConfig, montarConfig],
};
const vistaActual = () => (VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : 'inicio');
// conservarScroll: para repintar la misma vista (un cambio, o lo que llegó de la base) sin saltar arriba de todo.
async function mostrar({ conservarScroll = false } = {}) {
  const nombre = vistaActual();
  const [vista, montar] = VISTAS[nombre];
  if (!CONF && nombre !== 'guia') {
    $('#vista').innerHTML = '<p class="tenue">Cargando configuración…</p>';
    await cargarConf();
  }
  // La primera vez en este navegador, esperar a que bajen los datos de la base.
  if (nombre !== 'guia' && conBase() && !SYNC.ultimo && cargaInicial) {
    $('#vista').innerHTML = '<p class="tenue">Trayendo los datos de la base…</p>';
    await cargaInicial;
  }
  const main = $('#vista');
  const y = window.scrollY;
  const hoja = $('.hoja-scroll');
  const [hx, hy] = [hoja?.scrollLeft || 0, hoja?.scrollTop || 0];
  main.onclick = null;
  main.onchange = null;
  main.onkeydown = null;
  main.oninput = null;
  delete main.dataset.editado;
  main.dataset.vista = nombre;
  repintar.pendiente = false;
  main.innerHTML = vista();
  window.scrollTo(0, conservarScroll ? y : 0);
  const hojaNueva = $('.hoja-scroll');
  if (conservarScroll && hojaNueva) { hojaNueva.scrollLeft = hx; hojaNueva.scrollTop = hy; }
  for (const a of $$('.lateral a[href^="#"]')) {
    if (a.getAttribute('href') === `#${nombre}` && !a.classList.contains('marca')) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  await montar?.();
  pintarNav();
  if (!conservarScroll) irABloque();
}
let confPromesa = null;
function cargarConf() {
  confPromesa ??= api('estado').then((c) => { CONF = c; }).catch((e) => { confPromesa = null; aviso(e.message); });
  return confPromesa;
}
function pintarUsuario() { $('#usuario').textContent = E.ajustes.quien ? `Sesión de ${E.ajustes.quien}` : ''; }
function salir() {
  localStorage.removeItem('radar-clave');
  $('#app').hidden = true;
  $('#acceso').hidden = false;
}
async function entrar() {
  $('#acceso').hidden = true;
  $('#app').hidden = false;
  E = { ...estadoInicial(), ...((await idb.leer('estado')) || {}) };
  PLANILLA = { ...PLANILLA, ...((await idb.leer('planilla')) || {}) };
  SYNC = { ...estadoSync(), ...((await idb.leer('sync')) || {}) };
  PLANTILLAS.lista = (await idb.leer('plantillas').catch(() => null)) || [];
  if (!E.ajustes.quien) E.ajustes.quien = localStorage.getItem('radar-quien') || '';
  pintarUsuario();
  cargaInicial = cargarConf().then(() => {
    pintarSync();
    programarPlanilla(1500);
    // Las visitas a las demos llegan después de dibujar Hoy: se repinta para mostrarlas.
    return Promise.all([sincronizar(), cargarPlantillas(), cargarVistas().then(() => { if (vistaActual() === 'inicio') repintar(); })]);
  });
  escucharCambios();
  await mostrar();
  // La primera vez en este navegador arranca el tutorial (después se abre con "Ver el tutorial").
  let visto = true;
  try { visto = Boolean(localStorage.getItem('radar-tutorial-visto')); } catch { /* sin almacenamiento, no se insiste */ }
  if (!visto) setTimeout(() => lanzarTour('general'), 400);
}
// Mientras la pestaña está a la vista, cada 20 segundos se trae lo que cambió el otro (y al volver a la pestaña).
function escucharCambios() {
  if (escucharCambios.listo) return;
  escucharCambios.listo = true;
  const activo = () => document.visibilityState === 'visible' && !$('#app').hidden;
  setInterval(() => {
    if (!activo()) { pintarSync(); return; }
    sincronizar();
    if (Date.now() - (PLANTILLAS.cargadas || 0) > 5 * 60000) cargarPlantillas();
    if (Date.now() - (VISTAS_DEMO.cargadas || 0) > 5 * 60000) cargarVistas().then(() => { if (vistaActual() === 'inicio') repintar(); });
  }, 20000);
  document.addEventListener('visibilitychange', () => { if (activo()) sincronizar(); });
  const pendiente = () => setTimeout(() => { if (repintar.pendiente) repintar(); }, 200);
  $('#vista').addEventListener('focusout', pendiente);
  $('#detalle').addEventListener('close', pendiente);
}

$('#form-acceso').onsubmit = async (e) => {
  e.preventDefault();
  const clave = $('#clave').value;
  const quien = $('#quien').value.trim();
  $('#error-acceso').textContent = '';
  try {
    await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clave }) })
      .then(async (r) => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'No se pudo entrar.'); });
    localStorage.setItem('radar-clave', clave);
    localStorage.setItem('radar-quien', quien);
    await entrar();
    E.ajustes.quien = quien; pintarUsuario(); guardar();
  } catch (err) { $('#error-acceso').textContent = err.message; }
};
window.addEventListener('hashchange', () => {
  // El tutorial ya dibujó la pantalla a la que fue (irA): no se dibuja dos veces.
  if (saltearHash === vistaActual()) { saltearHash = null; return; }
  if (TAREA) aviso('La tarea sigue corriendo en segundo plano.');
  mostrar();
});
// Para armar la plantilla de un rubro: las instrucciones para la IA, ya elegido el rubro.
async function armarPlantilla(nicho) {
  if ($('#detalle').open) $('#detalle').close();
  try { sessionStorage.setItem('radar-instr-rubro', NICHOS[nicho] ? nicho : ''); } catch { /* queda el que estaba */ }
  if (vistaActual() === 'plantillas') await mostrar(); else await irA('plantillas');
  $('#como-plantilla')?.scrollIntoView({ block: 'start' });
}
// Lo que se puede tocar en cualquier pantalla: la ayuda, "Limpiar y rehacer", el detalle y la demo de un negocio, ir a
// Seguimiento con un negocio ya buscado, armar la plantilla de un rubro y ver todo en las listas de lo hecho.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tour]');
  if (b) { e.preventDefault(); lanzarTour(b.dataset.tour); }
  if (e.target.closest('[data-limpieza]')) { e.preventDefault(); abrirLimpieza(); }
  const ver = e.target.closest('[data-ver]');
  if (ver) { e.preventDefault(); abrirDetalle(ver.dataset.ver); return; }
  const demo = e.target.closest('[data-ver-demo]');
  if (demo) {
    const l = E.leads[demo.dataset.verDemo];
    // La pestaña se abre ya (si no, el navegador la bloquea) y se lleva a la demo cuando está el link.
    if (!l) return;
    const w = window.open('', '_blank');
    if (w) w.opener = null;
    linkDemo(l).then((url) => { if (w) w.location.href = verDemo(url); else window.open(verDemo(url), '_blank', 'noopener'); })
      .catch(() => { w?.close(); aviso('No se pudo armar el link de la demo.'); });
    return;
  }
  const armar = e.target.closest('[data-armar-plantilla]');
  if (armar) { e.preventDefault(); armarPlantilla(armar.dataset.armarPlantilla); return; }
  const mas = e.target.closest('[data-traza-mas]');
  if (mas) { const caja = mas.closest('[data-traza]'); caja.dataset.todos = '1'; filtrarTraza(caja); return; }
  const enPlanilla = e.target.closest('[data-planilla-buscar]');
  if (enPlanilla) {
    const l = E.leads[enPlanilla.dataset.planillaBuscar];
    if (l) sessionStorage.setItem('radar-planilla', JSON.stringify({ pestana: enPlanilla.dataset.pestanaIr || 'todos', q: l.nombre }));
    if ($('#detalle').open) $('#detalle').close();
    if (vistaActual() === 'planilla') { e.preventDefault(); mostrar(); }
    return;
  }
  const pestanaIr = e.target.closest('[data-abrir-pestana]');
  if (pestanaIr) {
    sessionStorage.setItem('radar-planilla', JSON.stringify({ ...JSON.parse(sessionStorage.getItem('radar-planilla') || '{}'), pestana: pestanaIr.dataset.abrirPestana, orden: null, q: '' }));
    if (vistaActual() === 'planilla') { e.preventDefault(); mostrar(); }
  }
  const bloque = e.target.closest('[data-ir-bloque]');
  if (bloque) {
    try { sessionStorage.setItem('radar-ir-bloque', bloque.dataset.irBloque); } catch { /* queda arriba de todo */ }
    if (vistaActual() === bloque.getAttribute('href')?.slice(1)) { e.preventDefault(); irABloque(); }
  }
  // Un link a otra pantalla desde el detalle cierra el detalle.
  if (e.target.closest('#detalle a[href^="#"]') && $('#detalle').open) $('#detalle').close();
});
document.addEventListener('input', (e) => {
  const q = e.target.closest?.('[data-traza-buscar]');
  if (q) filtrarTraza(q.closest('[data-traza]'));
});
// Después de ir a una pantalla desde un link a una parte de ella (data-ir-bloque), se baja hasta esa parte.
function irABloque() {
  let id = null;
  try { id = sessionStorage.getItem('radar-ir-bloque'); sessionStorage.removeItem('radar-ir-bloque'); } catch { /* sin almacenamiento */ }
  const el = id && document.getElementById(id);
  if (el) el.scrollIntoView({ block: 'start' });
}
// Se recuerda si cerraste la ayuda de cada paso.
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!d.matches?.('details[data-ayuda]')) return;
  try { localStorage.setItem(`radar-ayuda-${d.dataset.ayuda}`, d.open ? 'abierta' : 'cerrada'); } catch { /* no se recuerda */ }
}, true);

if (localStorage.getItem('radar-clave')) entrar(); else { $('#acceso').hidden = false; $('#quien').value = localStorage.getItem('radar-quien') || ''; }
