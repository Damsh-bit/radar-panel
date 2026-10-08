// Radar: panel de prospección. Los datos viven en la base compartida (api/datos.js) y cada navegador guarda una copia
// en IndexedDB para abrir rápido. Sin base configurada, todo queda en el navegador y se comparte exportando/importando.
import { estable, fusionarLead } from '/lib/fusion.js';
import { CATEGORIAS, NICHOS, OTRO, PAISES, ZONAS, busquedasDe, idiomaDe, nombreRubro, paisDe, temaDe, textoBusqueda, zonasDelRubro } from '/lib/config.js';
import { asuntoEmail, seguimiento } from '/lib/plantillas.js';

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
    if (cambios) { guardarLocal(); repintar(); }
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
  for (const l of leads()) { const h = huellaLead(l); if (h !== SYNC.huellas[l.id]) cambios.push([l, h]); }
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
  if ($('#detalle').open || $('#vista').dataset.editado || ($('#vista').contains(foco) && foco.matches('input, textarea, select'))) {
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
const leads = () => Object.values(E.leads);
const umbral = () => Number(E.ajustes.umbral) || 45;
const prioridad = (l) => l.auditoria?.prioridad ?? -1;
const nombreNicho = nombreRubro;
const nombreZona = (k) => ZONAS[k]?.nombre || k || '';
const nombrePais = (l) => PAISES[paisDe(l)].nombre;
const paisCorto = (l) => PAISES[paisDe(l)].corto;
// La columna y el filtro de país aparecen recién cuando hay negocios de más de un país.
const variosPaises = () => new Set(leads().map(paisDe)).size > 1;
const localidadCorta = (l) => (l.localidad || '').split(',')[0];

function registrar(texto) {
  const evento = { fecha: ahora(), quien: E.ajustes.quien, texto };
  E.eventos.unshift(evento);
  E.eventos.length = Math.min(E.eventos.length, 300);
  if (conBase()) SYNC.eventos.push(evento);
}

function agregarLeads(lista) {
  let nuevos = 0;
  for (const l of lista) {
    if (!l?.id || !l.nombre || E.leads[l.id]) continue;
    E.leads[l.id] = { ...l, creado: ahora(), auditoria: null, analisis: null, pipeline: pipelineNuevo() };
    nuevos++;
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
  const nombres = [E.ajustes.quien, ...SYNC.usuarios, ...leads().flatMap((l) => [l.pipeline.responsable, l.pipeline.contacto_por])];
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

// El link se arma en cada navegador (lleva la marca de quien lo manda) y se recuerda mientras la página está abierta.
const DEMOS = new Map();
async function linkDemo(lead) {
  const an = lead.analisis;
  if (!an) return null;
  if (DEMOS.get(lead.id)?.clave === an.creado) return DEMOS.get(lead.id).url;
  const c = an.contenido_demo || {};
  const [wa, conf] = numeroWhatsapp(lead);
  // El botón de la demo abre WhatsApp si es un celular seguro o si en ese país los negocios lo usan; si no, llama.
  const conWhatsapp = conf === 'web' || conf === 'celular' || (conf === 'verificar' && PAISES[paisDe(lead)].whatsapp);
  const datos = {
    v: 2, n: lead.nombre, tm: temaDe(lead.nicho), lg: idiomaDe(lead), l: localidadCorta(lead), d: lead.direccion || '',
    t: lead.telefono || '', tt: telefonoIntl(lead), w: conWhatsapp ? wa : '',
    m: lead.maps_url || '', r: lead.rating || 0, rc: lead.resenas || 0, mk: E.ajustes.marca || '',
    c: { th: c.titulo_hero, bh: c.bajada_hero, s: (c.servicios || []).map((s) => [s.titulo, s.texto]), so: c.sobre || '', cta: c.cta || '' },
  };
  const url = `${location.origin}/d/${slug(lead.nombre)}#${await comprimir(datos)}`;
  DEMOS.set(lead.id, { url, clave: an.creado });
  return url;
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
    'Estado web': l.auditoria ? ESTADO_WEB[a.estado_web] || a.estado_web : 'Sin auditar',
    Problemas: (a.motivos || []).join('; '),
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
  for (const l of leads()) {
    if (l.analisis) await linkDemo(l);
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

/* ---------- Guía ---------- */
const PASOS = [
  { t: 'Buscar', que: 'Busca en Google Maps negocios de los rubros que elijas (hay más de 70, o se escribe cualquier otro), localidad por localidad, en Argentina, España, México, Estados Unidos o Canadá. Trae nombre, teléfono, web, reseñas y dirección. Los mensajes y la demo salen en el idioma y el tono de cada país.', donde: 'Buscar. Arrancá con pocos rubros, una zona y el modo muestra.', costo: 'Google da 1.000 búsquedas gratis por mes (cada página de resultados cuenta como una). Un rubro en una zona, en modo muestra, usa entre 4 y 16.', quien: 'El sistema.' },
  { t: 'Auditar', que: 'Entra a cada web y revisa si tiene HTTPS, si se adapta al celular, si parece abandonada, si tiene WhatsApp o formulario y qué tan rápido carga. Detecta también si no tienen web o si su "web" es un Instagram.', donde: 'Auditar. Con PageSpeed además mide la velocidad real y saca una captura del celular.', costo: 'Gratis.', quien: 'El sistema.' },
  { t: 'Priorizar', que: 'Cruza qué tan mala es la web con cuántas reseñas tiene el negocio. Un negocio con 200 reseñas y la web rota va primero: tiene clientes y le estamos dejando plata sobre la mesa.', donde: 'Brecha muestra qué rubro y qué zona tienen más oportunidad.', costo: 'Gratis.', quien: 'El sistema.' },
  { t: 'Analizar', que: 'Claude lee la auditoría y escribe el mensaje de WhatsApp (y el email si hay), elige los problemas a mencionar y redacta los textos de la demo con lo que el negocio realmente ofrece.', donde: 'Analizar. De noche en modo batch, a mitad de precio.', costo: 'Gratis con plantillas (sin clave de Anthropic). Con Claude, alrededor de medio centavo de dólar por negocio en batch.', quien: 'El sistema.' },
  { t: 'Demo', que: 'Cada negocio analizado tiene su propia web de muestra, con su nombre, su teléfono, sus reseñas y un diseño según el rubro. Es el gancho: en vez de "¿querés una web?", "mirá la tuya".', donde: 'En el Lote del día y en cada contacto, botón Ver demo.', costo: 'Gratis: viaja dentro del link.', quien: 'El sistema. Nosotros la revisamos antes de mandar.' },
  { t: 'Contactar', que: 'El Lote del día junta los seguimientos pendientes y los nuevos mejor priorizados, con el mensaje listo. Un clic abre WhatsApp con el texto cargado.', donde: 'Lote del día. Después de mandar, se marca como contactado.', costo: 'Tiempo: unos 45 minutos para 25 mensajes.', quien: 'Nosotros, a mano, uno por uno.' },
  { t: 'Seguir y cerrar', que: 'El panel agenda los seguimientos a los 3 y 7 días y corta al tercer intento. Cuando alguien responde, pasa a conversación: llamada de 15 minutos, propuesta y seña.', donde: 'Planilla: en qué quedó cada negocio, quién lo contactó, notas y cómo va su web. La ven los dos al mismo tiempo.', costo: 'Tiempo.', quien: 'Nosotros.' },
];

function vistaGuia() {
  return $('#tpl-guia').innerHTML;
}
function montarGuia() {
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

  const pasos = $('#pasos');
  const mostrarPaso = (i) => {
    const p = PASOS[i];
    for (const b of $$('[data-paso]', pasos)) b.setAttribute('aria-selected', String(Number(b.dataset.paso) === i));
    $('#paso-detalle').innerHTML = `<h3>${esc(p.t)}</h3><dl><dt>Qué hace</dt><dd>${esc(p.que)}</dd><dt>Dónde</dt><dd>${esc(p.donde)}</dd><dt>Costo</dt><dd>${esc(p.costo)}</dd><dt>Quién</dt><dd>${esc(p.quien)}</dd></dl>`;
  };
  pasos.addEventListener('click', (e) => { const b = e.target.closest('[data-paso]'); if (b) mostrarPaso(Number(b.dataset.paso)); });
  mostrarPaso(0);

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

/* ---------- Inicio ---------- */
function vistaInicio() {
  const L = leads();
  const auditados = L.filter((l) => l.auditoria);
  const calientes = auditados.filter((l) => prioridad(l) >= umbral());
  const analizados = L.filter((l) => l.analisis);
  const etapa = (e) => L.filter((l) => l.pipeline.etapa === e).length;
  const contactados = L.filter((l) => !['nuevo'].includes(l.pipeline.etapa)).length;
  const respondieron = ['respondio', 'llamada', 'propuesta', 'ganado'].reduce((a, e) => a + etapa(e), 0);
  const seguimientos = L.filter((l) => l.pipeline.etapa === 'contactado' && l.pipeline.proximo && l.pipeline.proximo <= hoy()).length;
  const listos = L.filter((l) => l.analisis && l.pipeline.etapa === 'nuevo' && prioridad(l) >= umbral()).length;
  const sinAuditar = L.length - auditados.length;
  const porAnalizar = calientes.filter((l) => !l.analisis && l.pipeline.etapa === 'nuevo').length;
  const batches = E.batches.filter((b) => !b.procesado);
  const conCosto = analizados.filter((l) => l.analisis.costo_usd != null);
  const gasto = conCosto.reduce((a, l) => a + l.analisis.costo_usd, 0);

  const acciones = [];
  if (!L.length) acciones.push('Empezá por <a href="#buscar">Buscar</a> en modo muestra, o importá un CSV.');
  if (seguimientos) acciones.push(`Tenés <b>${seguimientos}</b> seguimientos para hoy en el <a href="#lote">Lote del día</a>.`);
  if (listos) acciones.push(`Hay <b>${listos}</b> negocios analizados listos para contactar en el <a href="#lote">Lote del día</a>.`);
  if (batches.length) acciones.push(`Hay <b>${batches.length}</b> batch pendiente de traer en <a href="#analizar">Analizar</a>.`);
  if (sinAuditar) acciones.push(`<b>${sinAuditar}</b> negocios sin auditar. Andá a <a href="#auditar">Auditar</a>.`);
  if (porAnalizar) acciones.push(`<b>${porAnalizar}</b> negocios prioritarios sin analizar. Andá a <a href="#analizar">Analizar</a>.`);
  if (CONF && !CONF.claves.google) acciones.push('Falta cargar la clave de Google en Vercel para poder buscar. Mirá <a href="#config">Configuración</a>.');
  if (CONF && !CONF.claves.anthropic) acciones.push('Sin clave de Anthropic los mensajes salen de plantillas. Mirá <a href="#config">Configuración</a>.');
  if (CONF && !CONF.claves.base) acciones.push('Falta conectar la base de datos: por ahora los datos quedan solo en este navegador. Mirá <a href="#config">Configuración</a>.');
  if (conBase() && SYNC.error) acciones.push(`No se pudo sincronizar con la base: ${esc(SYNC.error)}`);
  const enCurso = L.filter((l) => l.pipeline.etapa === 'ganado' && l.pipeline.web !== 'publicada').length;
  if (enCurso) acciones.push(`<b>${enCurso}</b> clientes con la web sin publicar. Mirá la pestaña Clientes de la <a href="#planilla">Planilla</a>.`);
  if (CONF && !CONF.claves.planilla) acciones.push('Falta conectar la planilla de Google para el reporte. Mirá <a href="#config">Configuración</a>.');
  if (CONF?.claves.planilla && PLANILLA.error) acciones.push(`La planilla no se pudo actualizar: ${esc(PLANILLA.error)}`);

  const claves = CONF ? [['Base de datos (datos compartidos)', CONF.claves.base], ['Google Places (buscar)', CONF.claves.google], ['PageSpeed (velocidad y captura)', CONF.claves.pagespeed], ['Anthropic (análisis con Claude)', CONF.claves.anthropic], ['Google Sheets (reporte)', CONF.claves.planilla]]
    .map(([t, ok]) => `<div class="estado-clave"><span class="punto ${ok ? 'ok' : ''}"></span>${t}: ${ok ? 'cargada' : 'falta'}</div>`).join('') : '<p class="tenue">Cargando…</p>';

  return `
  <div class="cabecera"><div><h1>Hola${E.ajustes.quien ? `, ${esc(E.ajustes.quien)}` : ''}</h1><p>Cómo viene la máquina y qué conviene hacer ahora.</p></div></div>
  <div class="kpis">
    <div class="kpi"><b>${num(L.length)}</b><span>negocios encontrados</span></div>
    <div class="kpi"><b>${num(auditados.length)}</b><span>auditados</span></div>
    <div class="kpi caliente"><b>${num(calientes.length)}</b><span>prioritarios (${umbral()}+)</span></div>
    <div class="kpi"><b>${num(analizados.length)}</b><span>analizados</span></div>
    <div class="kpi"><b>${num(contactados)}</b><span>contactados</span></div>
    <div class="kpi"><b>${num(respondieron)}</b><span>respondieron</span></div>
    <div class="kpi ganado"><b>${num(etapa('ganado'))}</b><span>ventas</span></div>
  </div>
  <section class="bloque"><h2>Qué hacer ahora</h2>${acciones.length ? `<ul class="acciones-sugeridas">${acciones.map((a) => `<li>${a}</li>`).join('')}</ul>` : '<p>Todo al día.</p>'}</section>
  <div class="fila" style="align-items:stretch">
    <section class="bloque" style="flex:1 1 18rem"><h2>Claves en Vercel</h2>${claves}</section>
    <section class="bloque" style="flex:1 1 18rem"><h2>Gasto en Claude</h2>
      <p><b style="font-size:1.5rem">USD ${num(gasto, 4)}</b><br><span class="tenue">${num(conCosto.length)} análisis con IA${conCosto.length ? `, USD ${num(gasto / conCosto.length, 4)} por negocio` : ''}</span></p></section>
  </div>
  <section class="bloque"><h2>Actividad reciente</h2>${E.eventos.length ? `<ul class="notas">${E.eventos.slice(0, 15).map((e) => `<li>${esc(e.texto)}<br><small>${new Date(e.fecha).toLocaleString('es-AR')}${e.quien ? `, ${esc(e.quien)}` : ''}</small></li>`).join('')}</ul>` : '<p class="tenue">Todavía no hay movimiento.</p>'}</section>`;
}

/* ---------- Buscar ---------- */
// Google Places (Text Search con teléfono, web y reseñas) da 1.000 llamadas gratis por mes y la guía recomienda limitarlo
// a 30 por día en Google Cloud. Los conteos son de este navegador.
const CUPO_PLACES = 1000;
const LIMITE_DIARIO = 30;
const claveUsoPlaces = () => `radar-places-${hoy().slice(0, 7)}`;
const claveUsoHoy = () => `radar-places-dia-${hoy()}`;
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
const BUSQUEDA_INICIAL = { pais: 'AR', zona: '', ciudad: '', rubros: [], otro: '', modo: 'muestra', paginas: '1' };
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
  const rubros = Object.entries(CATEGORIAS).map(([kc, nc]) => `<fieldset class="categoria" data-categoria="${kc}"><legend>${esc(nc)} <button type="button" class="enlace-chico" data-todos="${kc}">todos</button></legend>
    ${Object.entries(NICHOS).filter(([, n]) => n.cat === kc).map(([k, n]) => `<label class="check" data-texto="${esc(sinTildes([n.nombre, ...n.es, ...n.en, ...['AR', 'ES', 'MX'].flatMap((p) => n[p] || [])].join(' ')))}"><input type="checkbox" name="rubro" value="${k}"${elegidos.has(k) ? ' checked' : ''}> ${esc(n.nombre)}</label>`).join('')}
  </fieldset>`).join('');
  return `
  <div class="cabecera"><div><h1>Buscar negocios</h1><p>Busca en Google Maps por país, zona y rubro. Los mensajes y la demo de cada negocio salen en el idioma y el tono de su país. En modo muestra usa las dos búsquedas principales de cada rubro y una página de resultados: alcanza para medir sin gastar de más.</p></div></div>
  <section class="bloque">
    <form id="form-buscar" class="buscador">
      <div class="fila">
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
      <div class="fila">
        <label>Modo<select name="modo"><option value="muestra"${s.modo === 'muestra' ? ' selected' : ''}>Muestra (barato)</option><option value="completo"${s.modo === 'completo' ? ' selected' : ''}>Completo</option></select></label>
        <label>Páginas por búsqueda<select name="paginas">${['1', '2', '3'].map((n) => `<option${s.paginas === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <button class="boton primario" type="submit" id="btn-buscar">Buscar</button>
        <button class="boton" type="button" id="btn-cancelar" hidden>Detener</button>
      </div>
    </form>
    <p id="resumen-busqueda" class="tenue" style="margin-top:.8rem" aria-live="polite"></p>
    ${bloqueProgreso('bus')}
  </section>
  <section class="bloque">
    <h2>Importar un CSV</h2>
    <p>Sirve para cargar exportaciones de Outscraper, Apify o una planilla propia. Reconoce columnas como name, website, phone, address, rating, reviews y email.</p>
    <form id="form-csv" class="fila">
      <label>Archivo<input type="file" name="archivo" accept=".csv,text/csv" required></label>
      <label>País<select name="pais">${opcionesPais(s.pais)}</select></label>
      <label>Rubro<select name="nicho" required><option value="">Elegí un rubro</option>${opcionesRubro(s.rubros[0])}</select></label>
      <label>Zona<select name="zona">${opcionesZona(pais, '', 'Sin zona')}</select></label>
      <button class="boton" type="submit">Importar</button>
    </form>
  </section>`;
}
function montarBuscar() {
  const form = $('#form-buscar');
  const seleccion = () => {
    const f = new FormData(form);
    return { pais: f.get('pais'), zona: f.get('zona'), ciudad: String(f.get('ciudad') || '').trim(), rubros: f.getAll('rubro'),
      otro: String(f.get('otro') || '').trim().slice(0, 60), modo: f.get('modo'), paginas: f.get('paginas') };
  };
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
    let texto;
    if (!n) texto = 'Elegí al menos un rubro de la lista o escribí uno.';
    else if (s.zona === CIUDAD && !s.ciudad) texto = 'Escribí la ciudad o el barrio.';
    else {
      texto = `${num(consultas.length)} búsquedas, hasta ${num(llamadas)} llamadas a Google Places. Hoy van ${num(usoHoy())} y este mes ${num(usoPlaces())} de las ${num(CUPO_PLACES)} gratis (contadas en este navegador).`;
      if (llamadas > LIMITE_DIARIO - usoHoy()) texto += ` Con el límite de ${LIMITE_DIARIO} por día que recomienda la guía, lo que pase de eso se corta hasta mañana: conviene elegir menos rubros o una sola zona.`;
    }
    $('#resumen-busqueda').textContent = texto;
    $('#btn-buscar').disabled = Boolean(TAREA) || !consultas.length;
    return { s, consultas, paginas, llamadas };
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
  $('#btn-cancelar').onclick = () => { if (TAREA) TAREA.cancelar = true; };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!CONF.claves.google) return aviso('Falta la clave de Google en Vercel. Mirá Configuración.');
    const { s, consultas, paginas, llamadas } = resumen();
    if (!consultas.length) return;
    const restanHoy = LIMITE_DIARIO - usoHoy();
    const restanMes = CUPO_PLACES - usoPlaces();
    const ojo = [];
    if (llamadas > restanHoy) ojo.push(`hoy ya van ${num(usoHoy())}: si pusiste el límite de ${LIMITE_DIARIO} por día en Google Cloud, corta al llegar y el resto queda para mañana`);
    if (llamadas > restanMes) ojo.push(`este mes quedan ${num(Math.max(restanMes, 0))} gratis: lo que pase del cupo lo cobra Google (o lo corta, si pusiste el límite)`);
    if (ojo.length && !confirm(`Esta búsqueda puede usar hasta ${num(llamadas)} llamadas. Ojo: ${ojo.join('; ')}. ¿Seguir?`)) return;
    const { pais } = leerPais(s.pais);
    const donde = s.zona === CIUDAD ? s.ciudad : s.zona ? nombreZona(s.zona) : 'todas las zonas';
    $('#btn-buscar').disabled = true; $('#btn-cancelar').hidden = false; $('#bus-prog').hidden = false;
    let nuevos = 0;
    const cancelada = await enTandas(consultas, 3, 1, async (tanda) => {
      try {
        const r = await api('buscar', { consultas: tanda, paginas });
        sumarUsoPlaces(r.llamadas || 0);
        nuevos += agregarLeads(r.leads);
        r.errores.forEach((x) => log('bus', x));
        if (r.limite && TAREA && !TAREA.cancelar) { TAREA.cancelar = true; log('bus', 'Google llegó al límite diario: la búsqueda se detuvo. Lo que falta, mañana.'); }
      } catch (err) { log('bus', err.message); }
    }, (h, t) => progreso('bus', h, t, `${h} de ${t} búsquedas. ${nuevos} negocios nuevos.`));
    registrar(`Búsqueda en ${PAISES[pais].nombre} (${donde}): ${nuevos} negocios nuevos${cancelada ? ' (detenida)' : ''}`);
    guardar();
    if (form.isConnected) { $('#btn-cancelar').hidden = true; resumen(); }
    aviso(`${nuevos} negocios nuevos.`);
  };
  const csv = $('#form-csv');
  csv.pais.onchange = () => { csv.zona.innerHTML = opcionesZona(leerPais(csv.pais.value).pais, '', 'Sin zona'); };
  csv.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const { pais, idioma } = leerPais(f.get('pais'));
    const filas = leerCsv(await f.get('archivo').text());
    const lista = filas.map((fila) => filaALead(fila, { nicho: f.get('nicho'), zona: f.get('zona') || null, pais, idioma })).filter(Boolean);
    const nuevos = agregarLeads(lista);
    registrar(`Importación CSV: ${nuevos} negocios nuevos`);
    guardar();
    aviso(`Importados ${nuevos} negocios nuevos de ${lista.length} filas.`);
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

/* ---------- Auditar ---------- */
function vistaAuditar() {
  const pendientes = leads().filter((l) => !l.auditoria).length;
  return `
  <div class="cabecera"><div><h1>Auditar webs</h1><p>Revisa HTTPS, adaptación al celular, copyright viejo, plataforma, WhatsApp, formulario y email. Con PageSpeed además mide la velocidad móvil y guarda una captura del celular que después usa Claude.</p></div></div>
  <section class="bloque">
    <p><b>${num(pendientes)}</b> negocios sin auditar de ${num(leads().length)}.</p>
    <form id="form-auditar" class="fila">
      <label>Cuántos<input type="number" name="limite" min="1" value="${Math.min(Math.max(pendientes, 1), 300)}"></label>
      <label class="check"><input type="checkbox" name="psi"> Incluir PageSpeed (lento: unos 20 segundos por web)</label>
      <label class="check"><input type="checkbox" name="todos"> Volver a auditar los ya auditados</label>
      <button class="boton primario" type="submit" id="btn-auditar">Auditar</button>
      <button class="boton" type="button" id="btn-cancelar" hidden>Detener</button>
    </form>
    ${bloqueProgreso('aud')}
  </section>`;
}
function montarAuditar() {
  $('#btn-cancelar').onclick = () => { if (TAREA) TAREA.cancelar = true; };
  $('#form-auditar').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const psi = Boolean(f.get('psi'));
    const lista = leads().filter((l) => f.get('todos') || !l.auditoria).sort((a, b) => (b.resenas || 0) - (a.resenas || 0)).slice(0, Number(f.get('limite')));
    if (!lista.length) return aviso('No hay negocios para auditar.');
    $('#btn-auditar').disabled = true; $('#btn-cancelar').hidden = false; $('#aud-prog').hidden = false;
    let calientes = 0;
    await enTandas(lista, psi ? 3 : 10, 3, async (tanda) => {
      try {
        const r = await api('auditar', { psi, leads: tanda.map(({ id, web, rating, resenas }) => ({ id, web, rating, resenas })) });
        for (const [id, a] of Object.entries(r.resultados)) {
          if (!E.leads[id]) continue;
          E.leads[id].auditoria = a;
          if (a.prioridad >= umbral()) calientes++;
        }
      } catch (err) { log('aud', err.message); }
    }, (h, t) => progreso('aud', h, t, `${h} de ${t} auditados. ${calientes} prioritarios.`));
    registrar(`Auditoría: ${lista.length} webs, ${calientes} prioritarias`);
    guardar();
    $('#btn-auditar').disabled = false; $('#btn-cancelar').hidden = true;
    aviso('Auditoría terminada.');
  };
}

/* ---------- Brecha ---------- */
function vistaBrecha() {
  const auditados = leads().filter((l) => l.auditoria);
  if (!auditados.length) return `<div class="cabecera"><div><h1>Brecha digital</h1></div></div><p class="vacio">Todavía no hay auditorías. Buscá y auditá primero.</p>`;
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
  <div class="cabecera"><div><h1>Brecha digital</h1><p>Qué rubro y qué zona tienen peores webs y más prospectos prioritarios. "Problemas serios" es no tener web, usar solo redes, tenerla caída o no adaptada al celular.</p></div></div>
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
const leadParaApi = (l) => ({ id: l.id, nombre: l.nombre, pais: l.pais, idioma: l.idioma, nicho: l.nicho, localidad: l.localidad, rating: l.rating, resenas: l.resenas, email: l.email, auditoria: l.auditoria });

function vistaAnalizar() {
  const cand = candidatosAnalisis(false).length;
  const conCosto = leads().filter((l) => l.analisis?.costo_usd != null);
  const porModelo = conCosto.reduce((a, l) => { const m = (a[l.analisis.modelo] ??= { n: 0, usd: 0, ti: 0, to: 0 }); m.n++; m.usd += l.analisis.costo_usd; m.ti += l.analisis.tokens_entrada || 0; m.to += l.analisis.tokens_salida || 0; return a; }, {});
  const modelos = CONF?.modelos?.disponibles || [];
  return `
  <div class="cabecera"><div><h1>Analizar con Claude</h1><p>Escribe el mensaje, elige los problemas a mencionar y redacta los textos de la demo. Analizá solo lo que van a contactar en uno o dos días: un análisis que no se usa es plata tirada.</p></div></div>
  ${CONF && !CONF.claves.anthropic ? '<p class="nota">No hay clave de Anthropic cargada: se usan plantillas (gratis, pero menos personalizadas). El modo batch necesita la clave.</p>' : ''}
  <section class="bloque">
    <p><b>${num(cand)}</b> negocios prioritarios sin analizar.</p>
    <form id="form-analizar" class="fila">
      <label>Cuántos<input type="number" name="cantidad" min="1" value="${Math.max(1, Math.min(cand || 1, Number(E.ajustes.tamano_lote) || 30))}"></label>
      <label>Modo<select name="modo"><option value="directo">Directo (en el momento)</option><option value="batch">Batch (mitad de precio, en horas)</option></select></label>
      <label>Modelo<select name="modelo"><option value="">Automático${CONF ? ` (${esc(CONF.modelos.principal)}${CONF.modelos.economico ? ` / ${esc(CONF.modelos.economico)}` : ''})` : ''}</option>${modelos.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" name="rehacer"> Rehacer los ya analizados</label>
      <button class="boton primario" type="submit" id="btn-analizar">Analizar</button>
    </form>
    ${bloqueProgreso('ana')}
  </section>
  <section class="bloque"><h2>Batches</h2>
    ${E.batches.length ? `<div class="tabla-scroll"><table><thead><tr><th>Enviado</th><th class="num">Negocios</th><th>Estado</th><th></th></tr></thead><tbody>
    ${E.batches.slice().reverse().map((b) => `<tr><td>${new Date(b.creado).toLocaleString('es-AR')}</td><td class="num">${Object.keys(b.mapa).length}</td><td>${b.procesado ? 'Resultados guardados' : esc(b.estado || 'en proceso')}</td><td>${b.procesado ? '' : `<button class="boton chico" data-batch="${esc(b.id)}">Traer resultados</button>`}</td></tr>`).join('')}
    </tbody></table></div>` : '<p class="tenue">No enviaron batches todavía.</p>'}
  </section>
  <section class="bloque"><h2>Consumo</h2>
    ${conCosto.length ? `<div class="tabla-scroll"><table><thead><tr><th>Modelo</th><th class="num">Análisis</th><th class="num">Tokens entrada</th><th class="num">Tokens salida</th><th class="num">USD</th><th class="num">USD por negocio</th></tr></thead><tbody>
    ${Object.entries(porModelo).map(([m, x]) => `<tr><td>${esc(m)}</td><td class="num">${x.n}</td><td class="num">${num(x.ti)}</td><td class="num">${num(x.to)}</td><td class="num">${num(x.usd, 4)}</td><td class="num">${num(x.usd / x.n, 4)}</td></tr>`).join('')}
    </tbody></table></div>` : '<p class="tenue">Sin análisis con IA todavía.</p>'}
  </section>`;
}
function guardarAnalisis(id, datos) {
  if (!E.leads[id]) return;
  E.leads[id].analisis = { ...datos, creado: ahora() };
}
function montarAnalizar() {
  $('#form-analizar').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const lista = candidatosAnalisis(Boolean(f.get('rehacer'))).slice(0, Number(f.get('cantidad')));
    if (!lista.length) return aviso('No hay negocios para analizar. ¿Auditaste? ¿El umbral es muy alto?');
    const ajustes = { firma: E.ajustes.firma || E.ajustes.quien, marca: E.ajustes.marca, firma_web: E.ajustes.firma_web };
    const modelo = f.get('modelo') || undefined;
    $('#btn-analizar').disabled = true;
    try {
      if (f.get('modo') === 'batch') {
        const r = await api('analizar', { accion: 'batch-enviar', leads: lista.map(leadParaApi), ajustes, modelo });
        E.batches.push({ id: r.id, creado: ahora(), estado: r.estado, mapa: r.mapa, procesado: false });
        registrar(`Batch enviado con ${lista.length} negocios`);
        guardar();
        aviso('Batch enviado. Volvé en unas horas y tocá "Traer resultados".');
        mostrar();
        return;
      }
      $('#ana-prog').hidden = false;
      let conIA = 0;
      await enTandas(lista, 3, 2, async (tanda) => {
        try {
          const r = await api('analizar', { accion: 'directo', leads: tanda.map(leadParaApi), ajustes, modelo });
          for (const [id, datos] of Object.entries(r.resultados)) { guardarAnalisis(id, datos); if (datos.modelo !== 'plantilla') conIA++; }
          r.errores?.forEach((x) => log('ana', x));
        } catch (err) { log('ana', err.message); }
      }, (h, t) => progreso('ana', h, t));
      registrar(`Análisis: ${lista.length} negocios (${conIA} con IA)`);
      guardar();
      aviso('Análisis terminado. Ya aparecen en el Lote del día.');
    } catch (err) { aviso(err.message); } finally { const b = $('#btn-analizar'); if (b) b.disabled = false; }
  };
  $('#vista').onclick = async (e) => {
    const b = e.target.closest('[data-batch]');
    if (!b) return;
    const lote = E.batches.find((x) => x.id === b.dataset.batch);
    b.disabled = true;
    try {
      const leadsPorCustomId = Object.fromEntries(Object.entries(lote.mapa).filter(([, id]) => E.leads[id]).map(([cid, id]) => [cid, leadParaApi(E.leads[id])]));
      const ajustes = { firma: E.ajustes.firma || E.ajustes.quien, marca: E.ajustes.marca, firma_web: E.ajustes.firma_web };
      const r = await api('analizar', { accion: 'batch-resultados', id: lote.id, leadsPorCustomId, ajustes });
      lote.estado = r.estado;
      if (r.estado !== 'ended') { aviso('Todavía está en proceso. Probá más tarde.'); guardar(); mostrar(); return; }
      for (const [id, datos] of Object.entries(r.resultados)) guardarAnalisis(id, datos);
      lote.procesado = true;
      registrar(`Batch recibido: ${Object.keys(r.resultados).length} análisis`);
      guardar();
      aviso('Resultados guardados.');
      mostrar();
    } catch (err) { aviso(err.message); b.disabled = false; }
  };
}

/* ---------- Lote del día ---------- */
function filtroResponsable(l, filtro) {
  if (filtro === 'todos') return true;
  if (filtro === 'mios') return !l.pipeline.responsable || l.pipeline.responsable === E.ajustes.quien;
  return !l.pipeline.responsable;
}
function vistaLote() {
  const filtro = sessionStorage.getItem('radar-filtro-lote') || 'mios';
  const L = leads().filter((l) => filtroResponsable(l, filtro));
  const seg = L.filter((l) => l.pipeline.etapa === 'contactado' && l.pipeline.proximo && l.pipeline.proximo <= hoy() && l.analisis);
  const nuevos = L.filter((l) => l.analisis && l.pipeline.etapa === 'nuevo' && prioridad(l) >= umbral()).sort((a, b) => prioridad(b) - prioridad(a)).slice(0, Number(E.ajustes.tamano_lote) || 30);
  const conPais = variosPaises();
  return `
  <div class="cabecera"><div><h1>Lote del día</h1><p>Revisá la demo, ajustá el mensaje si hace falta, mandalo por WhatsApp y marcalo como contactado. Primero los seguimientos.</p></div>
    <label>Mostrar<select id="filtro-lote"><option value="mios"${filtro === 'mios' ? ' selected' : ''}>Míos y sin asignar</option><option value="libres"${filtro === 'libres' ? ' selected' : ''}>Sin asignar</option><option value="todos"${filtro === 'todos' ? ' selected' : ''}>Todos</option></select></label></div>
  ${seg.length ? `<h2>Seguimientos de hoy (${seg.length})</h2><div class="lote">${seg.map((l) => tarjeta(l, true, conPais)).join('')}</div>` : ''}
  <h2 style="margin-top:1.5rem">Primer contacto (${nuevos.length})</h2>
  ${nuevos.length ? `<div class="lote">${nuevos.map((l) => tarjeta(l, false, conPais)).join('')}</div>` : '<p class="vacio">No hay negocios analizados listos. Pasá por <a href="#analizar">Analizar</a>.</p>'}`;
}
function tarjeta(l, esSeguimiento, conPais) {
  const a = l.auditoria || {};
  const [wa, conf] = numeroWhatsapp(l);
  const email = a.email_web || l.email;
  const problemas = (l.analisis.problemas || []).slice(0, 3);
  return `<article class="tarjeta${esSeguimiento ? ' seguimiento' : ''}" data-id="${esc(l.id)}" data-seg="${esSeguimiento ? l.pipeline.intentos : ''}" data-etapa="${l.pipeline.etapa}" data-intentos="${l.pipeline.intentos || 0}">
    <header><h3>${esc(l.nombre)}</h3><span class="prio ${prioridad(l) >= 75 ? 'alta' : ''}">${prioridad(l)}</span></header>
    <p class="meta">${esc(nombreNicho(l.nicho))}, ${esc(l.localidad || '')}${conPais ? ` (${esc(paisCorto(l))})` : ''}. ${l.rating ? `${String(l.rating).replace('.', ',')} en Google (${l.resenas} reseñas). ` : ''}${a.url_final && a.estado_web === 'ok' ? `<a href="${esc(a.url_final)}" target="_blank" rel="noopener">Su web</a>. ` : 'Sin web propia. '}${esSeguimiento ? `Intento ${l.pipeline.intentos + 1} de 3.` : ''}</p>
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
      <button class="boton" data-accion="respondio">Respondió</button>
      <button class="boton peligro" data-accion="baja">No le escribimos más</button>
      <button class="boton" data-accion="detalle">Detalle</button>
    </div>
  </article>`;
}
async function montarLote() {
  $('#filtro-lote').onchange = (e) => { sessionStorage.setItem('radar-filtro-lote', e.target.value); mostrar(); };
  for (const t of $$('.tarjeta')) {
    const l = E.leads[t.dataset.id];
    const url = await linkDemo(l);
    t.querySelector('[data-demo]').href = url;
    const texto = t.dataset.seg ? seguimiento(l, Number(t.dataset.seg), url, E.ajustes.firma || E.ajustes.quien) : (l.analisis.mensaje_whatsapp || '').replaceAll('{DEMO_URL}', url);
    t.querySelector('[data-mensaje]').value = texto;
  }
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
    if (accion === 'wa') window.open(`https://wa.me/${b.dataset.numero}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
    else if (accion === 'email') {
      const url = await linkDemo(l);
      location.href = `mailto:${b.dataset.email}?subject=${encodeURIComponent(l.analisis.email_asunto || asuntoEmail(l))}&body=${encodeURIComponent((l.analisis.email_cuerpo || texto).replaceAll('{DEMO_URL}', url))}`;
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
const filtroRubro = (actual) => `<label>Rubro<select name="nicho"><option value="">Todos</option>${opcionesFiltro(leads().map((l) => l.nicho), actual, nombreNicho)}</select></label>`;
const filtroPais = (actual) => (variosPaises() || actual ? `<label>País<select name="pais"><option value="">Todos</option>${opcionesFiltro(leads().map(paisDe), actual, (k) => PAISES[k]?.nombre || k)}</select></label>` : '');

function vistaCrm() {
  const f = JSON.parse(sessionStorage.getItem('radar-filtro-crm') || '{}');
  const texto = (f.q || '').toLowerCase();
  const conPais = variosPaises();
  const lista = leads().filter((l) => (!f.etapa || l.pipeline.etapa === f.etapa) && (!f.nicho || l.nicho === f.nicho) && (!f.pais || paisDe(l) === f.pais)
    && (!f.resp || (f.resp === '-' ? !l.pipeline.responsable : l.pipeline.responsable === f.resp))
    && (!texto || `${l.nombre} ${l.localidad} ${l.web || ''}`.toLowerCase().includes(texto)))
    .sort((a, b) => prioridad(b) - prioridad(a));
  const responsables = [...new Set(leads().map((l) => l.pipeline.responsable).filter(Boolean))];
  return `
  <div class="cabecera"><div><h1>Negocios</h1><p>Todos los negocios encontrados, analizados o no, con su etapa y responsable. Tocá uno para ver el detalle. El seguimiento del día a día está en la <a href="#planilla">Planilla</a>.</p></div></div>
  <form id="filtros-crm" class="fila" style="margin-bottom:1rem">
    <label>Buscar<input name="q" value="${esc(f.q || '')}" placeholder="Nombre, localidad o web"></label>
    <label>Etapa<select name="etapa"><option value="">Todas</option>${ETAPAS.map((e) => `<option value="${e}"${f.etapa === e ? ' selected' : ''}>${NOMBRE_ETAPA[e]}</option>`).join('')}</select></label>
    ${filtroRubro(f.nicho)}
    ${filtroPais(f.pais)}
    <label>Responsable<select name="resp"><option value="">Todos</option><option value="-"${f.resp === '-' ? ' selected' : ''}>Sin asignar</option>${responsables.map((r) => `<option${f.resp === r ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label>
  </form>
  ${lista.length ? `<p class="tenue">${num(lista.length)} negocios${lista.length > 300 ? ', mostrando los 300 de mayor prioridad' : ''}.</p>
  <div class="tabla-scroll"><table><thead><tr><th>Negocio</th><th>Rubro</th><th>Localidad</th>${conPais ? '<th>País</th>' : ''}<th class="num">Prioridad</th><th>Etapa</th><th>Responsable</th><th>Seguimiento</th></tr></thead><tbody>
  ${lista.slice(0, 300).map((l) => `<tr class="clic" data-id="${esc(l.id)}"><td>${esc(l.nombre)}</td><td>${esc(nombreNicho(l.nicho))}</td><td>${esc(localidadCorta(l))}</td>${conPais ? `<td>${esc(paisCorto(l))}</td>` : ''}<td class="num">${prioridad(l) < 0 ? '–' : prioridad(l)}</td><td><span class="chip ${l.pipeline.etapa}">${NOMBRE_ETAPA[l.pipeline.etapa]}</span></td><td>${esc(l.pipeline.responsable || '')}</td><td>${esc(l.pipeline.proximo || '')}</td></tr>`).join('')}
  </tbody></table></div>` : '<p class="vacio">No hay negocios con esos filtros.</p>'}`;
}
function montarCrm() {
  const form = $('#filtros-crm');
  const aplicar = () => { sessionStorage.setItem('radar-filtro-crm', JSON.stringify(Object.fromEntries(new FormData(form)))); mostrar(); };
  form.onchange = aplicar;
  form.q.oninput = () => { clearTimeout(aplicar.t); aplicar.t = setTimeout(aplicar, 400); };
  form.onsubmit = (e) => { e.preventDefault(); aplicar(); };
  $('#vista').onclick = (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) abrirDetalle(tr.dataset.id); };
}

/* ---------- Planilla: el CRM ---------- */
// Un negocio entra a la planilla cuando se analiza (o si ya se lo contactó). Cada pestaña es un momento del seguimiento
// y las celdas se editan ahí mismo: el cambio va a la base y el otro lo ve en segundos.
const PESTANAS = [
  { id: 'contactar', t: 'Para contactar', f: (l) => l.pipeline.etapa === 'nuevo', orden: ['prioridad', -1] },
  { id: 'contactados', t: 'Contactados', f: (l) => l.pipeline.etapa === 'contactado', orden: ['proximo', 1] },
  { id: 'conversacion', t: 'En conversación', f: (l) => ['respondio', 'llamada', 'propuesta'].includes(l.pipeline.etapa), orden: ['actualizado', -1] },
  { id: 'clientes', t: 'Clientes', f: (l) => l.pipeline.etapa === 'ganado', orden: ['actualizado', -1] },
  { id: 'descartados', t: 'Descartados', f: (l) => ['perdido', 'baja'].includes(l.pipeline.etapa), orden: ['actualizado', -1] },
  { id: 'todos', t: 'Todos', f: () => true, orden: ['actualizado', -1] },
];
const enPlanilla = (l) => Boolean(l.analisis) || l.pipeline.etapa !== 'nuevo';
const opciones = (lista, actual) => lista.map(([v, t]) => `<option value="${esc(v)}"${v === (actual || '') ? ' selected' : ''}>${esc(t)}</option>`).join('');
const opcionesGente = (gente, actual) => opciones([['', '—'], ...[...new Set([...gente, actual].filter(Boolean))].map((n) => [n, n])], actual);
const fechaCelda = (campo, valor, nombre) => `<input type="date" data-campo="${campo}" value="${esc(valor || '')}" aria-label="${nombre}">`;

const COLUMNAS_PLANILLA = [
  { id: 'negocio', t: 'Negocio', v: (l) => l.nombre.toLowerCase(), c: (l) => `<button type="button" class="enlace" data-detalle title="Ver detalle">${esc(l.nombre)}</button>` },
  { id: 'rubro', t: 'Rubro', v: (l) => nombreNicho(l.nicho), c: (l) => esc(nombreNicho(l.nicho)) },
  { id: 'localidad', t: 'Localidad', v: localidadCorta, c: (l) => esc(localidadCorta(l)) },
  { id: 'pais', t: 'País', soloVarios: true, v: nombrePais, c: (l) => esc(paisCorto(l)) },
  { id: 'prioridad', t: 'Prio.', num: true, v: prioridad, c: (l) => (prioridad(l) < 0 ? '–' : `<span class="prio ${prioridad(l) >= 75 ? 'alta' : ''}">${prioridad(l)}</span>`) },
  { id: 'telefono', t: 'Teléfono', v: (l) => l.telefono || l.telefono_intl || '', c: (l) => {
    const [wa] = numeroWhatsapp(l);
    const tel = l.telefono || l.telefono_intl || '';
    return wa ? `<a href="https://wa.me/${wa}" target="_blank" rel="noopener" title="Abrir WhatsApp">${esc(tel || `+${wa}`)}</a>` : esc(tel || '–');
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
const ORDEN_DESCENDENTE = ['prioridad', 'nota', 'actualizado'];
const columnasPlanilla = () => (variosPaises() ? COLUMNAS_PLANILLA : COLUMNAS_PLANILLA.filter((c) => !c.soloVarios));

function filasPlanilla() {
  const f = JSON.parse(sessionStorage.getItem('radar-planilla') || '{}');
  const pestana = PESTANAS.find((p) => p.id === f.pestana) || PESTANAS[0];
  const texto = (f.q || '').toLowerCase();
  const base = leads().filter((l) => enPlanilla(l) && (!f.pais || paisDe(l) === f.pais)
    && (!f.resp || (f.resp === '-' ? !l.pipeline.responsable : l.pipeline.responsable === f.resp))
    && (!texto || `${l.nombre} ${l.localidad || ''} ${(l.pipeline.notas || []).map((n) => n.texto).join(' ')}`.toLowerCase().includes(texto)));
  const [col, dir] = f.orden || pestana.orden;
  const c = columnasPlanilla().find((x) => x.id === col) || COLUMNAS_PLANILLA[0];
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
  const columnas = columnasPlanilla();
  return `
  <div class="cabecera"><div><h1>Planilla</h1><p>Cuando un negocio se analiza pasa acá. Anotá quién lo contactó, en qué quedó y cómo va su web: se guarda en la base y tu compañero lo ve en segundos.</p></div></div>
  <div class="pestanas" role="tablist" aria-label="Momento del seguimiento">${PESTANAS.map((p) => `<button type="button" role="tab" data-pestana="${p.id}" aria-selected="${p === pestana}">${p.t} <span class="cuenta">${num(base.filter(p.f).length)}</span></button>`).join('')}</div>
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
    : `<p class="vacio">${leads().some(enPlanilla) ? 'No hay negocios en esta pestaña.' : 'Todavía no hay negocios en la planilla: entran cuando se analizan en <a href="#analizar">Analizar</a>.'}</p>`}`;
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
    if (!pestana.f(l)) aviso(`${l.nombre} pasó a ${PESTANAS.find((x) => x.id !== 'todos' && x.f(l))?.t || 'otra pestaña'}.`);
    mostrar({ conservarScroll: true });
  };
  vista.onkeydown = (e) => { if (e.key === 'Enter' && e.target.dataset?.campo === 'nota') { e.preventDefault(); e.target.blur(); } };
}

function descargarPlanilla() {
  const { pestana, filas } = filasPlanilla();
  const columnas = [
    ['Negocio', (l) => l.nombre], ['Rubro', (l) => nombreNicho(l.nicho)], ['Localidad', localidadCorta], ['País', nombrePais],
    ['Prioridad', (l) => (prioridad(l) < 0 ? '' : prioridad(l))], ['Teléfono', (l) => l.telefono || l.telefono_intl || ''], ['Web actual', (l) => l.web || ''],
    ['Estado', (l) => NOMBRE_ETAPA[l.pipeline.etapa]], ['Contactó', (l) => l.pipeline.contacto_por || ''], ['Fecha de contacto', (l) => l.pipeline.contactado_el || ''],
    ['Próximo seguimiento', (l) => l.pipeline.proximo || ''], ['A cargo', (l) => l.pipeline.responsable || ''],
    ['Su web nueva', (l) => (l.pipeline.web ? ESTADO_WEB_CLIENTE[l.pipeline.web] : '')],
    ['Notas', (l) => (l.pipeline.notas || []).map((n) => `${fechaHora(n.fecha)} ${n.quien ? `${n.quien}: ` : ''}${n.texto}`).join(' | ')],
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
  d.innerHTML = `<div class="interior">
    <button class="boton chico cerrar" data-cerrar>Cerrar</button>
    <h2>${esc(l.nombre)}</h2>
    <dl>
      <dt>Rubro</dt><dd>${esc(nombreNicho(l.nicho))}</dd>
      <dt>Localidad</dt><dd>${esc(l.localidad || '')}</dd>
      <dt>País</dt><dd>${esc(nombrePais(l))}${PAISES[paisDe(l)].idiomas.length > 1 || idiomaDe(l) === 'en' ? ` (mensajes en ${idiomaDe(l) === 'en' ? 'inglés' : 'español'})` : ''}</dd>
      <dt>Dirección</dt><dd>${esc(l.direccion || '–')}</dd>
      <dt>Teléfono</dt><dd>${esc(l.telefono || l.telefono_intl || '–')}</dd>
      <dt>Web</dt><dd>${l.web ? `<a href="${esc(l.web)}" target="_blank" rel="noopener">${esc(l.web)}</a>` : '–'}</dd>
      <dt>Email</dt><dd>${esc(a.email_web || l.email || '–')}</dd>
      <dt>Google</dt><dd>${l.rating ? `${l.rating} (${l.resenas} reseñas)` : '–'}${l.maps_url ? `, <a href="${esc(l.maps_url)}" target="_blank" rel="noopener">ver en Maps</a>` : ''}</dd>
      <dt>Prioridad</dt><dd>${a.prioridad ?? '–'}${a.prioridad != null ? ` (web ${a.score_oportunidad}, negocio ${a.score_valor})` : ''}</dd>
    </dl>
    ${a.motivos?.length ? `<h3>Problemas detectados</h3><ul>${a.motivos.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
    ${an ? `<h3>Mensaje</h3><p style="white-space:pre-wrap">${esc((an.mensaje_whatsapp || '').replaceAll('{DEMO_URL}', demo))}</p>
      ${an.email_cuerpo ? `<details><summary>Email: ${esc(an.email_asunto)}</summary><p style="white-space:pre-wrap">${esc(an.email_cuerpo.replaceAll('{DEMO_URL}', demo))}</p></details>` : ''}
      <p class="tenue">Generado con ${esc(an.modelo)}${an.costo_usd != null ? `, USD ${num(an.costo_usd, 4)}` : ''}.</p>
      <p><a class="boton" href="${esc(demo)}" target="_blank" rel="noopener">Ver demo</a></p>` : ''}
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
    <p style="margin-top:1.2rem"><button class="boton chico" data-reanalizar>Analizar de nuevo</button> <button class="boton chico peligro" data-eliminar>Eliminar negocio</button></p>
  </div>`;
  d.showModal();
  d.onclick = async (e) => {
    if (e.target === d || e.target.closest('[data-cerrar]')) { d.close(); return; }
    if (e.target.closest('[data-eliminar]') && confirm(`¿Eliminar ${l.nombre}? Se borra también para tu compañero.`)) { borrarLead(id); registrar(`Eliminado: ${l.nombre}`); guardar(); d.close(); mostrar(); }
    if (e.target.closest('[data-reanalizar]')) {
      if (!l.auditoria) return aviso('Primero hay que auditarlo.');
      e.target.disabled = true;
      try {
        const r = await api('analizar', { accion: 'directo', leads: [leadParaApi(l)], ajustes: { firma: E.ajustes.firma || E.ajustes.quien, marca: E.ajustes.marca, firma_web: E.ajustes.firma_web } });
        guardarAnalisis(id, r.resultados[id]); guardar(); abrirDetalle(id);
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
}

/* ---------- Configuración ---------- */
function vistaConfig() {
  const A = E.ajustes;
  const clave = (k, ok) => `<div class="estado-clave"><span class="punto ${ok ? 'ok' : ''}"></span><code>${k}</code>: ${ok ? 'cargada' : 'falta'}</div>`;
  return `
  <div class="cabecera"><div><h1>Configuración</h1></div></div>
  <section class="bloque"><h2>Cómo firmamos</h2>
    <form id="form-ajustes" class="fila">
      <label>Tu nombre<input name="quien" value="${esc(A.quien)}" required></label>
      <label>Firma de los mensajes<input name="firma" value="${esc(A.firma)}" placeholder="Si queda vacío, tu nombre"></label>
      <label>Marca<input name="marca" value="${esc(A.marca)}" placeholder="Nombre del estudio"></label>
      <label>Web para la firma<input name="firma_web" value="${esc(A.firma_web)}" placeholder="https://…"></label>
      <label>Prioridad mínima<input type="number" name="umbral" min="0" max="100" value="${esc(A.umbral)}"></label>
      <label>Tamaño del lote<input type="number" name="tamano_lote" min="1" max="200" value="${esc(A.tamano_lote)}"></label>
      <button class="boton primario" type="submit">Guardar</button>
    </form>
  </section>
  <section class="bloque"><h2>Claves en Vercel</h2>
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
  <section class="bloque"><h2>Datos</h2>
    ${conBase() ? `<p>Todo se guarda en la base de datos compartida (Supabase): lo que carga uno lo ve el otro en segundos. Este navegador guarda además una copia para abrir rápido y seguir andando si se corta internet (se sube cuando vuelve).</p>
      <p class="tenue">${esc(SYNC.error ? `Último intento con error: ${SYNC.error}` : SYNC.ultimo ? `Sincronizado ${haceCuanto(SYNC.ultimo)}.` : 'Todavía no se sincronizó.')}</p>
      <p>Exportar sirve como copia de seguridad. Importar suma un archivo exportado antes a la base, sin pisar lo que ya hay (gana el cambio más reciente de cada negocio).</p>`
    : '<p>Los datos se guardan solo en este navegador porque falta <code>DATABASE_URL</code> en Vercel. Mientras tanto, para compartir la lista exportala y que tu compañero la importe: se combinan sin pisarse (gana el cambio más reciente de cada negocio).</p>'}
    <p class="tenue">${num(leads().length)} negocios, ${num(E.batches.length)} batches, ${num(E.eventos.length)} eventos.</p>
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
    const n = leads().length;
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
    aviso(PLANILLA.error || (leads().length ? 'Planilla actualizada.' : 'Planilla conectada. Todavía no hay negocios para mandar.'));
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
  guia: [vistaGuia, montarGuia], inicio: [vistaInicio], buscar: [vistaBuscar, montarBuscar], auditar: [vistaAuditar, montarAuditar],
  brecha: [vistaBrecha], analizar: [vistaAnalizar, montarAnalizar], lote: [vistaLote, montarLote], planilla: [vistaPlanilla, montarPlanilla],
  crm: [vistaCrm, montarCrm], config: [vistaConfig, montarConfig],
};
const vistaActual = () => (VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : 'guia');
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
  if (!E.ajustes.quien) E.ajustes.quien = localStorage.getItem('radar-quien') || '';
  pintarUsuario();
  cargaInicial = cargarConf().then(() => { pintarSync(); programarPlanilla(1500); return sincronizar(); });
  escucharCambios();
  await mostrar();
}
// Mientras la pestaña está a la vista, cada 20 segundos se trae lo que cambió el otro (y al volver a la pestaña).
function escucharCambios() {
  if (escucharCambios.listo) return;
  escucharCambios.listo = true;
  const activo = () => document.visibilityState === 'visible' && !$('#app').hidden;
  setInterval(() => { if (activo()) sincronizar(); else pintarSync(); }, 20000);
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
window.addEventListener('hashchange', () => { if (TAREA) aviso('La tarea sigue corriendo en segundo plano.'); mostrar(); });

if (localStorage.getItem('radar-clave')) entrar(); else { $('#acceso').hidden = false; $('#quien').value = localStorage.getItem('radar-quien') || ''; }
