// Radar: el CRM para encontrar negocios con webs flojas, diagnosticarlas y llevar a cada uno de prospecto a cliente. Las
// demos las hacemos a mano: el panel guarda dónde está cada una, a quién se le mandó, cada contacto y en qué quedó.
// Los datos viven en la base compartida (api/datos.js) y cada navegador guarda una copia en IndexedDB para abrir rápido.
// Sin base configurada, todo queda en el navegador y se comparte exportando/importando.
import { estable, fusionarLead, idDemo } from '/lib/fusion.js';
import { CATEGORIAS, NICHOS, OTRO, PAISES, ZONAS, busquedasDe, enfoqueDe, idiomaDe, nombreEnfoque, nombreRubro, paisDe, temaDe, textoBusqueda, zonasDelRubro } from '/lib/config.js';
import { asuntoEmail, contenidoDemo, mensajeInicial, seguimiento } from '/lib/plantillas.js';
import { GRAVEDAD, NIVELES, OBSERVACIONES, OFERTAS, diagnostico } from '/lib/diagnostico.js';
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
// Íconos del sprite de index.html (#i-<nombre>).
const ico = (n) => `<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`;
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
  el.dataset.estado = !conBase() ? 'local' : SYNC.error ? 'error' : SYNC.ultimo ? 'ok' : 'cargando';
  el.classList.toggle('error', Boolean(conBase() && SYNC.error));
}

// Lo que llega de la base se ve solo, salvo que alguien esté escribiendo, haya un diálogo abierto o una tarea corriendo.
const VISTAS_VIVAS = ['inicio', 'brecha', 'prospectos', 'pipeline'];
function repintar() {
  if (!VISTAS_VIVAS.includes(vistaActual()) || TAREA || $('#app').hidden) return;
  const foco = document.activeElement;
  if (arrastrando || tourActivo() || $('#detalle').open || $('#vista').dataset.editado || ($('#vista').contains(foco) && foco.matches('input, textarea, select'))) {
    repintar.pendiente = true;
    return;
  }
  repintar.pendiente = false;
  mostrar({ conservarScroll: true });
}

/* ---------- negocios, etapas, la demo y los contactos ---------- */
// Las etapas, en orden. Antes de contactarlo: prospecto (encontrado), elegido (vamos a trabajarlo), haciendo la demo y demo
// lista. Después: contactado, en conversación, reunión, propuesta enviada y cliente. Cerrados: perdido, no contactar
// (pidió que no le escribamos) y descartado (decidimos no trabajarlo).
const ETAPAS = ['nuevo', 'elegido', 'demo', 'lista', 'contactado', 'respondio', 'llamada', 'propuesta', 'ganado', 'perdido', 'baja', 'descartado'];
const NOMBRE_ETAPA = { nuevo: 'Prospecto', elegido: 'Elegido', demo: 'Haciendo la demo', lista: 'Demo lista', contactado: 'Contactado', respondio: 'En conversación', llamada: 'Reunión', propuesta: 'Propuesta enviada', ganado: 'Cliente', perdido: 'Perdido', baja: 'No contactar', descartado: 'Descartado' };
const ANTES_DE_CONTACTAR = ['nuevo', 'elegido', 'demo', 'lista'];
const CONVERSACION = ['respondio', 'llamada', 'propuesta'];
const CERRADAS = ['perdido', 'baja', 'descartado'];
// Las columnas del tablero (Pipeline): de elegido a cliente.
const TABLERO = ['elegido', 'demo', 'lista', 'contactado', 'respondio', 'llamada', 'propuesta', 'ganado'];
const enCurso = (l) => TABLERO.includes(l.pipeline.etapa) && l.pipeline.etapa !== 'ganado';
const posicion = (e) => ETAPAS.indexOf(e);
// Cómo va la web que le hacemos al cliente (después de la venta).
const ESTADO_WEB_CLIENTE = { '': '—', haciendo: 'En desarrollo', revision: 'En revisión', publicada: 'Publicada' };
const pipelineNuevo = () => ({ etapa: 'nuevo', intentos: 0, proximo: null, notas: [], responsable: null, actualizado: ahora() });
// todos(): cada negocio guardado. leads(): los de la prospección. Los referidos de Maná (llegan solos, por el formulario
// "Hablemos" del sitio: api/referidos.js) no se diagnostican ni se cuentan como prospectos: tienen su pestaña en
// Prospectos y, cuando se les cambia la etapa, entran al tablero como cualquiera.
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
// Prospectos para revisar: diagnosticados, con prioridad suficiente y sin decidir todavía si se trabajan.
const paraRevisar = (l) => l.pipeline.etapa === 'nuevo' && !esReferido(l) && Boolean(l.auditoria) && prioridad(l) >= umbral();
const sinDiagnostico = (l) => l.pipeline.etapa === 'nuevo' && !esReferido(l) && !l.auditoria;
// Con un próximo contacto agendado para hoy o antes.
const paraHoy = (l) => Boolean(l.pipeline.proximo) && l.pipeline.proximo <= hoy() && !CERRADAS.includes(l.pipeline.etapa);
const atrasado = (l) => paraHoy(l) && l.pipeline.proximo < hoy();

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

// La demo que le armamos a mano: en qué está, dónde está publicada, quién la hace y qué incluye.
const ESTADO_DEMO = { '': 'Sin empezar', haciendo: 'Haciéndola', lista: 'Lista para mandar', enviada: 'Enviada' };
const ORDEN_DEMO = Object.keys(ESTADO_DEMO);
const demoDe = (l) => l.demo_manual || {};
function cambiarDemo(lead, cambios) {
  const d = { ...demoDe(lead), ...cambios };
  const yo = E.ajustes.quien || null;
  if (['haciendo', 'lista', 'enviada'].includes(d.estado)) { d.empezada ||= ahora(); d.quien ||= yo; }
  if (['lista', 'enviada'].includes(d.estado)) d.lista_el ||= ahora();
  if (d.estado === 'enviada') d.enviada_el ||= ahora();
  d.actualizado = ahora();
  lead.demo_manual = d;
}
// La demo solo avanza sola (al cambiar la etapa o al mandarla); para volverla atrás se edita en la ficha.
function avanzarDemo(lead, estado) {
  if (ORDEN_DEMO.indexOf(estado) > ORDEN_DEMO.indexOf(demoDe(lead).estado || '')) cambiarDemo(lead, { estado });
}

// Cambia la etapa (tablero, ficha, Prospectos). La demo acompaña: "Haciendo la demo" y "Demo lista" la marcan así.
function marcar(lead, etapa, nota) {
  const p = lead.pipeline;
  const yo = E.ajustes.quien || null;
  if (!ETAPAS.includes(etapa) || (etapa === p.etapa && !nota)) return;
  p.etapa = etapa;
  if (CERRADAS.includes(etapa)) { p.proximo = null; p.proximo_que = ''; }
  if (etapa === 'demo') avanzarDemo(lead, 'haciendo');
  if (etapa === 'lista') avanzarDemo(lead, 'lista');
  if (etapa === 'contactado') { p.contacto_por ||= yo; p.contactado_el ||= hoy(); }
  if (!p.responsable && !['nuevo', ...CERRADAS].includes(etapa)) p.responsable = yo;
  if (nota) (p.notas ??= []).push({ fecha: ahora(), quien: yo, texto: nota });
  p.actualizado = ahora();
  p.actualizado_por = yo;
  registrar(`${lead.nombre}: ${NOMBRE_ETAPA[etapa]}${nota ? ` (${nota})` : ''}`);
  guardar();
}

// Cada contacto queda registrado: por dónde, qué pasó y qué sigue.
const CANALES = { whatsapp: 'WhatsApp', email: 'Email', llamada: 'Llamada', instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', presencial: 'En persona', otro: 'Otro' };
const RESULTADOS = {
  enviado: { t: 'Le escribí, espero respuesta', etapa: 'contactado', dias: 3 },
  no_contesta: { t: 'No contestó o no lo encontré', etapa: 'contactado', dias: 2 },
  respondio: { t: 'Respondió', etapa: 'respondio', dias: 2 },
  interesado: { t: 'Le interesa', etapa: 'respondio', dias: 1 },
  reunion: { t: 'Arreglamos una reunión o llamada', etapa: 'llamada', dias: 2 },
  propuesta: { t: 'Le mandé la propuesta o el presupuesto', etapa: 'propuesta', dias: 3 },
  acepto: { t: 'Aceptó: es cliente', etapa: 'ganado', dias: null },
  no_interesa: { t: 'No le interesa', etapa: 'perdido', dias: null },
  baja: { t: 'Pidió que no le escribamos más', etapa: 'baja', dias: null },
};
// Los que cuentan como un intento más de contactarlo (para el texto del seguimiento).
const SALIENTES = ['enviado', 'no_contesta'];
// La etapa que le sigue a un contacto: avanza, nunca vuelve atrás (salvo para cerrarlo o reabrir uno cerrado).
function etapaTrasContacto(l, resultado) {
  const e = RESULTADOS[resultado]?.etapa || 'contactado';
  const actual = l.pipeline.etapa;
  if (CERRADAS.includes(e) || CERRADAS.includes(actual)) return e;
  return posicion(e) > posicion(actual) ? e : actual;
}
function registrarContacto(lead, { canal, resultado, texto = '', demo = false, etapa, proximo = '', proximo_que = '' }) {
  const p = lead.pipeline;
  const yo = E.ajustes.quien || null;
  const c = { fecha: ahora(), quien: yo, canal, resultado, texto: texto.trim() };
  if (demo && demoDe(lead).url) c.demo = demoDe(lead).url;
  (p.contactos ??= []).push(c);
  if (SALIENTES.includes(resultado)) p.intentos = (p.intentos || 0) + 1;
  p.contacto_por ||= yo;
  p.contactado_el ||= hoy();
  p.responsable ||= yo;
  p.proximo = proximo || null;
  p.proximo_que = proximo ? proximo_que.trim() : '';
  if (c.demo) avanzarDemo(lead, 'enviada');
  const nueva = ETAPAS.includes(etapa) ? etapa : etapaTrasContacto(lead, resultado);
  const cambio = nueva !== p.etapa;
  p.etapa = nueva;
  p.actualizado = ahora();
  p.actualizado_por = yo;
  registrar(`${lead.nombre}: contacto por ${CANALES[canal] || canal}: ${(RESULTADOS[resultado]?.t || '').toLowerCase()}${cambio ? `. Pasó a ${NOMBRE_ETAPA[nueva]}` : ''}`);
  guardar();
}
// El último contacto registrado o, en los contactados antes del registro, la fecha de contacto.
function ultimoContacto(l) {
  const c = (l.pipeline.contactos || []).at(-1);
  if (c) return c;
  return l.pipeline.contactado_el ? { fecha: `${l.pipeline.contactado_el}T12:00`, dia: true, quien: l.pipeline.contacto_por, canal: '' } : null;
}
const textoContacto = (c) => `${c.canal ? CANALES[c.canal] || c.canal : 'Contactado'} ${c.dia ? fechaCorta(c.fecha.slice(0, 10)).toLowerCase() : cuandoCorto(c.fecha)}${c.resultado ? `: ${RESULTADOS[c.resultado]?.t.toLowerCase() || ''}` : ''}`;

// Cambios hechos a mano (Prospectos, ficha): quedan con fecha y autor para que gane el más nuevo.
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
// De quién: "mios" (míos y sin asignar), "libres" (sin asignar), "todos" o el nombre de alguien.
function filtroResponsable(l, filtro) {
  const r = l.pipeline.responsable;
  if (!filtro || filtro === 'todos') return true;
  if (filtro === 'mios') return !r || r === E.ajustes.quien;
  if (filtro === 'libres') return !r;
  return r === filtro;
}
const opcionesResponsable = (actual) => `<option value="mios"${actual === 'mios' ? ' selected' : ''}>Míos y sin asignar</option><option value="todos"${actual === 'todos' ? ' selected' : ''}>De todos</option><option value="libres"${actual === 'libres' ? ' selected' : ''}>Sin asignar</option>${usuarios().map((n) => `<option value="${esc(n)}"${actual === n ? ' selected' : ''}>A cargo de ${esc(n)}</option>`).join('')}`;
const iniciales = (n) => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('') || '?';
// "Hoy", "Mañana", "Ayer" o "lun 14/10".
function fechaCorta(f) {
  if (!f) return '';
  if (f === hoy()) return 'Hoy';
  if (f === enDias(1)) return 'Mañana';
  if (f === enDias(-1)) return 'Ayer';
  return new Date(`${f}T12:00`).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'numeric' });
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

/* ---------- demos automáticas (las de antes del CRM) y vistas con una plantilla ---------- */
// Antes, Radar armaba solo una demo por negocio con la plantilla de su rubro. Ya no: las demos las hacemos a mano y su
// link se guarda en la ficha (demo_manual). Esto queda para que las demos ya mandadas sigan andando y se puedan ver, y
// para mostrar un negocio en la plantilla de su rubro como punto de partida.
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

function filaPlanilla(l) {
  const a = l.auditoria || {};
  const p = l.pipeline;
  const dm = demoDe(l);
  const dg = diagDe(l);
  const uc = ultimoContacto(l);
  const [wa] = numeroWhatsapp(l);
  const notas = (p.notas || []).slice().reverse();
  const of = ofertaDe(l);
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
    'Estado web': esReferido(l) ? 'Referido de Maná' : l.auditoria ? ESTADO_WEB[a.estado_web] || a.estado_web : 'Sin diagnosticar',
    Diagnóstico: dg ? NIVELES[dg.nivel].t : '',
    Problemas: esReferido(l) ? resumenReferido(l) : dg ? dg.problemas.map((x) => x.t).join('; ') : '',
    'Lo que vimos': [...(l.diagnostico?.observaciones || []).map((k) => OBSERVACIONES[k]).filter(Boolean), l.diagnostico?.notas].filter(Boolean).join('; '),
    Ofrecer: of ? OFERTAS[of].t : '',
    Rating: l.rating ?? '',
    Reseñas: l.resenas ?? '',
    'Google Maps': l.maps_url || '',
    Dirección: l.direccion || '',
    Responsable: p.responsable || '',
    'Estado de la demo': ESTADO_DEMO[dm.estado || ''],
    Demo: dm.url || '',
    'Hizo la demo': dm.quien || '',
    Contactó: p.contacto_por || '',
    'Fecha de contacto': p.contactado_el || '',
    'Último contacto': uc ? textoContacto(uc) : '',
    Contactos: (p.contactos || []).length,
    'Web nueva': p.web ? ESTADO_WEB_CLIENTE[p.web] || p.web : '',
    Intentos: p.intentos || 0,
    'Próximo seguimiento': p.proximo || '',
    'Qué hacer': p.proximo_que || '',
    Notas: notas.map((n) => `${fechaHora(n.fecha)} ${n.quien ? `${n.quien}: ` : ''}${n.texto}`).join(' | '),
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

/* ---------- diagnóstico y trazabilidad: qué le falla a cada web, qué ofrecerle, qué se hizo y dónde quedó ---------- */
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

// El diagnóstico sale de la auditoría (lib/diagnostico.js) y se recuerda mientras la auditoría no cambie.
const CACHE_DIAG = new WeakMap();
function diagDe(l) {
  const a = l.auditoria;
  if (!a) return null;
  if (!CACHE_DIAG.has(a)) CACHE_DIAG.set(a, diagnostico(a));
  return CACHE_DIAG.get(a);
}
// Qué le ofrecemos: lo elegido en su ficha, lo que pidió (si escribió por Maná) o lo que sugiere el diagnóstico.
const OFERTA_REFERIDO = { cero: 'cero', rediseno: 'rediseno', landing: 'cero', tienda: 'cero', plataforma: 'cero' };
const ofertaSugerida = (l) => (esReferido(l) ? OFERTA_REFERIDO[ref(l).proyecto] || '' : diagDe(l)?.oferta || '');
const ofertaDe = (l) => (OFERTAS[l.diagnostico?.oferta] ? l.diagnostico.oferta : ofertaSugerida(l));
const chipNivel = (dg) => (dg ? `<span class="chip nivel-${dg.nivel}" title="${esc(NIVELES[dg.nivel].x)}">${NIVELES[dg.nivel].t}</span>` : '');
const chipOferta = (k) => (OFERTAS[k] ? `<span class="chip oferta" title="${esc(OFERTAS[k].x)}">${OFERTAS[k].t}</span>` : '');
const chipEtapa = (l) => `<span class="chip ${l.pipeline.etapa}">${NOMBRE_ETAPA[l.pipeline.etapa]}</span>`;
// Lo más grave de su web en una línea.
const resumenDiag = (l, n = 2) => { const dg = diagDe(l); return dg ? (dg.problemas.length ? dg.problemas.slice(0, n).map((x) => x.t).join('; ') : 'Sin problemas técnicos') : ''; };
// Los mensajes y demos que armaba Radar solo, antes del CRM (analisis): quién escribió los textos.
function origenTextos(an) {
  if (!an) return null;
  if (an.modelo === 'plantilla') return { ia: false, t: 'textos base del rubro' };
  if (String(an.modelo || '').endsWith('+plantilla')) return { ia: false, t: 'textos base' };
  return { ia: true, t: 'textos de Claude' };
}

// Dónde está cada negocio ahora: la pantalla donde aparece (href) o la pestaña de Prospectos (pestana).
function dondeEsta(l) {
  const e = l.pipeline.etapa;
  if (esReferido(l) && e === 'nuevo') return { t: 'Referido de Maná: falta responderle', pestana: 'referidos' };
  if (e === 'nuevo') {
    if (!l.auditoria) return { t: 'Falta diagnosticar su web', href: '#auditar' };
    if (prioridad(l) < umbral()) return { t: `Prospecto de prioridad baja (menos de ${umbral()})`, pestana: 'bajos' };
    return { t: 'Prospecto para revisar', pestana: 'revisar' };
  }
  if (CERRADAS.includes(e)) return { t: `Cerrado: ${NOMBRE_ETAPA[e]}`, pestana: 'cerrados' };
  if (e === 'ganado') return { t: 'Cliente', pestana: 'clientes' };
  return { t: `En el pipeline: ${NOMBRE_ETAPA[e]}`, href: '#pipeline' };
}
// En Prospectos abre la pestaña justa con el negocio buscado (lo resuelve el clic en data-prospectos-buscar).
const enlaceDonde = (l, d) => (d.pestana ? `<a href="#prospectos" data-prospectos-buscar="${esc(l.id)}" data-pestana-ir="${d.pestana}">${esc(d.t)}</a>`
  : d.href ? `<a href="${d.href}">${esc(d.t)}</a>` : esc(d.t));

// Todo lo que pasó con un negocio, lo último primero: cuándo se encontró y se diagnosticó, la demo, cada contacto,
// las notas y los cambios de etapa, con quién lo hizo.
function historial(l) {
  const a = l.auditoria;
  const an = l.analisis;
  const p = l.pipeline;
  const dm = demoDe(l);
  const h = [];
  const sumar = (f, t, q, tipo = 'hito', extra = {}) => { if (f) h.push({ f, t, q, tipo, ...extra }); };
  const origen = esReferido(l) ? `Escribió por el formulario de Maná${l.referido?.pagina ? ` (desde ${l.referido.pagina})` : ''}`
    : l.fuente === 'csv' ? 'Importado de un CSV' : l.fuente === 'manual' ? `Cargado a mano${l.busqueda ? `: ${l.busqueda}` : ''}`
      : `Encontrado en Google Maps${l.busqueda ? ` buscando "${l.busqueda}"` : ''}`;
  sumar(l.creado, origen, l.encontrado_por);
  if (a?.auditado) sumar(a.auditado, `Web diagnosticada: ${NIVELES[diagDe(l).nivel].t.toLowerCase()}, prioridad ${a.prioridad ?? '–'}`, a.quien);
  if (an?.creado) sumar(an.creado, `Radar le armó una demo automática (sistema anterior, con ${origenTextos(an).t})`, an.quien);
  if (dm.empezada) sumar(dm.empezada, 'Empezó su demo', dm.quien);
  if (dm.lista_el) sumar(dm.lista_el, 'Demo lista', dm.quien);
  for (const c of p.contactos || []) sumar(c.fecha, `${CANALES[c.canal] || 'Contacto'}: ${RESULTADOS[c.resultado]?.t || ''}${c.demo ? ', con la demo' : ''}`, c.quien, 'contacto', { texto: c.texto });
  for (const n of p.notas || []) sumar(n.fecha, n.texto, n.quien, 'nota');
  // Los cambios de etapa quedan en la actividad con su autor (los contactos ya están arriba).
  for (const ev of E.eventos) {
    if (!ev.texto.startsWith(`${l.nombre}: `)) continue;
    const t = ev.texto.slice(l.nombre.length + 2);
    const repetido = /^contacto por /i.test(t) || (t === NOMBRE_ETAPA.demo && dm.empezada) || (t === NOMBRE_ETAPA.lista && dm.lista_el);
    if (!repetido) sumar(ev.fecha, t, ev.quien, 'etapa');
  }
  if (p.contactado_el && !(p.contactos || []).length) sumar(`${p.contactado_el}T12:00`, 'Contactado', p.contacto_por, 'contacto', { dia: true });
  const v = vistasDe(l);
  if (v) sumar(v.ultima, `Abrió la demo automática${v.vistas > 1 ? ` (${num(v.vistas)} veces, esta es la última)` : ''}`, '', 'contacto');
  return h.sort((x, y) => new Date(y.f) - new Date(x.f));
}

// Botones para decidir un prospecto ahí mismo: elegirlo para trabajarlo o descartarlo.
const accionesProspecto = (l) => (l.pipeline.etapa === 'nuevo'
  ? `<span class="acciones-fila"><button type="button" class="boton chico primario" data-elegir="${esc(l.id)}">Elegir</button><button type="button" class="boton chico" data-descartar="${esc(l.id)}">Descartar</button></span>`
  : chipEtapa(l));

// Columnas de las listas de Buscar y Diagnosticar: cada una sabe qué mostrar de un negocio.
const celdaFecha = (iso, quien) => (iso ? `<span class="cuando" title="${esc(fechaHora(iso))}">${esc(cuandoCorto(iso))}</span>${quien ? `<small>${esc(quien)}</small>` : ''}` : '–');
const COL_TRAZA = {
  encontrado: { t: 'Encontrado', c: (l) => celdaFecha(l.creado, l.encontrado_por) },
  revisada: { t: 'Diagnosticada', c: (l) => celdaFecha(l.auditoria?.auditado, l.auditoria?.quien) },
  negocio: { t: 'Negocio', c: (l) => `<button type="button" class="enlace-chico" data-ver="${esc(l.id)}" title="Ver la ficha">${esc(l.nombre)}</button><small>${esc(nombreNicho(l.nicho))}${l.localidad ? `, ${esc(localidadCorta(l))}` : ''}</small>` },
  busqueda: { t: 'Cómo se encontró', c: (l) => esc(l.fuente === 'csv' ? 'Importado de un CSV' : l.fuente === 'manual' ? 'Cargado a mano' : l.busqueda || '–') },
  web: { t: 'Su web', c: (l) => (l.web ? `<a href="${esc(l.web)}" target="_blank" rel="noopener">${esc(dominioDe(l.web))}</a>${l.auditoria ? `<small>${esc(ESTADO_WEB[l.auditoria.estado_web] || '')}</small>` : ''}` : 'Sin web') },
  prioridad: { t: 'Prio.', num: true, c: (l) => (prioridad(l) < 0 ? '–' : `<span class="prio ${prioridad(l) >= 75 ? 'alta' : ''}">${prioridad(l)}</span>`) },
  diagnostico: { t: 'Diagnóstico', c: (l) => { const dg = diagDe(l); return dg ? `${chipNivel(dg)} ${chipOferta(ofertaDe(l))}<small>${esc(resumenDiag(l))}</small>` : '–'; } },
  donde: { t: 'Dónde está ahora', c: (l) => enlaceDonde(l, dondeEsta(l)) },
  decidir: { t: '', c: accionesProspecto },
};
// Tabla de negocios con lo que se hizo con cada uno. Muestra los primeros y se puede buscar uno o ver todos (filtrarTraza).
function tablaTraza(lista, columnas, { visibles = 15, vacio = 'Todavía no hay nada acá.' } = {}) {
  if (!lista.length) return `<p class="vacio">${vacio}</p>`;
  const filas = lista.slice(0, 300);
  const th = (k) => `<th${COL_TRAZA[k].num ? ' class="num"' : ''}>${COL_TRAZA[k].t}</th>`;
  // data-label: en el celular cada fila es una tarjeta y la celda muestra su título al lado.
  const td = (k, l) => `<td${COL_TRAZA[k].num ? ' class="num"' : ''} data-col="${k}" data-label="${esc(COL_TRAZA[k].t)}">${COL_TRAZA[k].c(l)}</td>`;
  return `<div class="traza" data-traza>
    ${filas.length > visibles ? `<div class="barra-traza"><label>Buscar un negocio<input type="search" data-traza-buscar placeholder="Nombre, rubro o localidad" autocomplete="off"></label><span class="tenue" data-traza-cuenta>Los ${num(visibles)} más recientes de ${num(filas.length)}.</span></div>` : ''}
    <div class="tabla-scroll"><table><thead><tr>${columnas.map(th).join('')}</tr></thead>
    <tbody>${filas.map((l, i) => `<tr data-texto="${esc(sinTildes(`${l.nombre} ${nombreNicho(l.nicho)} ${l.localidad || ''}`))}"${i >= visibles ? ' hidden' : ''}>${columnas.map((k) => td(k, l)).join('')}</tr>`).join('')}</tbody></table></div>
    ${filas.length > visibles ? `<p><button type="button" class="boton chico" data-traza-mas data-visibles="${visibles}">Ver todos (${num(filas.length)})</button></p>` : ''}
    ${lista.length > filas.length ? `<p class="tenue">Se muestran los 300 más recientes. El resto, en <a href="#prospectos">Prospectos</a>.</p>` : ''}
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

/* ---------- el proceso: los 4 pasos, qué conviene hacer ahora y la ayuda de cada pantalla ---------- */
// Una sola fuente para el menú, la cabecera de cada paso, la Guía y el tutorial.
const PROCESO = [
  { id: 'buscar', t: 'Buscar negocios',
    que: 'Busca en Google Maps negocios del país, la zona y los rubros que elijas y diagnostica sus webs. También podés cargar uno a mano (lo viste en Instagram, te lo recomendaron) o importar una lista. Los que ya están no se repiten.',
    cuando: 'Cuando quedan pocos prospectos para revisar (Hoy te avisa). De a tandas chicas: de 1 a 3 rubros en una zona.',
    cuandoNo: 'Si todavía tenés prospectos sin revisar o demos por hacer: primero eso. Buscar de más llena la lista de negocios que no vas a llegar a trabajar.',
    limites: 'Google da 1.000 búsquedas gratis por mes y las limitamos a 30 por día, contando las de los dos. Cada localidad por cada búsqueda es una (con 2 o 3 páginas, cuenta 2 o 3). El día de Google arranca a las 4 o 5 de la mañana de Argentina. El panel no deja empezar una búsqueda que no entra. Cargar a mano o importar no gasta nada.' },
  { id: 'auditar', t: 'Diagnosticar webs',
    que: 'Entra a la web de cada negocio y anota qué le falla: si no es segura, si no se ve en el celular, si es lenta, si parece abandonada, si no tiene WhatsApp ni formulario, cómo sale en Google. Con eso y sus reseñas le pone una prioridad de 0 a 100 y sugiere qué ofrecerle: web desde cero, rediseño o rebranding.',
    cuando: 'Justo después de buscar (si quedó tildado, ya se hizo solo). Con PageSpeed, para los que vas a trabajar: suma la velocidad real y una captura del celular.',
    cuandoNo: 'No hace falta volver a diagnosticar los ya diagnosticados, salvo que hayan pasado meses. PageSpeed no lo uses con cientos: tarda unos 20 segundos por web.',
    limites: 'Gratis. PageSpeed también (Google da 25.000 por día), pero es lento. Sin PageSpeed, son unos minutos cada 100 negocios.' },
  { id: 'prospectos', t: 'Elegir prospectos',
    que: 'Todos los negocios con su diagnóstico, de mayor a menor prioridad. Mirás qué le falla a cada web y decidís: los que valen la pena pasan a Elegidos (para hacerles la demo) y el resto se descarta. Tocá un nombre para ver su ficha completa.',
    cuando: 'Cuando tenés lugar para trabajar más negocios. Elegí los que vas a poder atender esta semana.',
    cuandoNo: 'No elijas de a decenas: cada elegido es una demo que hay que hacer bien. Mejor pocos y buenos.',
    limites: 'Sin límites ni costo. "Para revisar" muestra los de prioridad mínima o más (se cambia en Configuración).' },
  { id: 'pipeline', t: 'Demo y contacto',
    que: 'El tablero de los que estás trabajando, de Elegido a Cliente. Arrastrá cada tarjeta a la etapa en la que está: a quién le estás haciendo la demo, cuáles están listas para mandar, a quién contactaste y qué respondió.',
    cuando: 'Todos los días: terminá las demos, mandá las listas y registrá cada contacto en la ficha (por dónde, qué respondió y cuándo volver a escribirle).',
    cuandoNo: 'No mandes una demo sin mirarla en el celular. Si tu socio ya lo tiene a cargo, no le escribas vos. Nada de envíos masivos ni desde tu WhatsApp personal.',
    limites: 'Recomendado: no más de 30 mensajes por día por número de WhatsApp (la meta diaria, en Configuración). Si muchos te bloquean o te reportan, WhatsApp puede suspender el número.' },
];
const pasoDe = (id) => PROCESO.find((p) => p.id === id);
const numeroPaso = (id) => PROCESO.findIndex((p) => p.id === id) + 1;
const cuenta = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`;
const metaDiaria = () => Number(E.ajustes.tamano_lote) || 30;

// Búsquedas de Google usadas hoy y en el mes: las de la base (de los dos) o, sin base, las de este navegador.
function usoGoogle() {
  const lim = CONF?.limites || { diario: LIMITE_DIARIO, mes: CUPO_PLACES };
  const u = CONF?.uso || { hoy: usoHoy(), mes: usoPlaces() };
  return { hoy: u.hoy, mes: u.mes, diario: lim.diario, cupoMes: lim.mes, restan: Math.max(0, Math.min(lim.diario - u.hoy, lim.mes - u.mes)), compartido: Boolean(CONF?.uso) };
}

// Contactos registrados un día (por todos o por alguien).
const contactosDelDia = (dia, quien) => todos().reduce((n, l) => n + (l.pipeline.contactos || []).filter((c) => fechaLocal(new Date(c.fecha)) === dia && (!quien || c.quien === quien)).length, 0);

function estadoProceso() {
  const L = todos();
  const mios = L.filter((l) => filtroResponsable(l, 'mios'));
  const etapa = (e) => mios.filter((l) => l.pipeline.etapa === e).length;
  return {
    L,
    referidos: referidosNuevos().length,
    hoy: mios.filter(paraHoy).length,
    atrasados: mios.filter(atrasado).length,
    listas: etapa('lista'),
    haciendo: etapa('demo'),
    elegidos: etapa('elegido'),
    paraRevisar: L.filter(paraRevisar).length,
    sinDiagnostico: L.filter(sinDiagnostico).length,
    trabajando: L.filter(enCurso).length,
    conversacion: L.filter((l) => CONVERSACION.includes(l.pipeline.etapa)).length,
    hechosHoy: contactosDelDia(hoy(), E.ajustes.quien),
    meta: metaDiaria(),
    u: usoGoogle(),
  };
}

// La conducción: lo que conviene hacer ahora, en orden de importancia.
function siguientePaso(s = estadoProceso()) {
  if (!s.L.length && CONF && !CONF.claves.google) return { id: 'buscar', bloque: 'bloque-manual', titulo: 'Cargá tu primer prospecto', texto: 'Falta la clave de Google para buscar en Maps (se carga en Vercel). Mientras, podés cargar negocios a mano o importar un CSV.', boton: 'Ir a Buscar' };
  // Escribieron ellos: esperan respuesta y ya saben qué quieren. Van antes que todo.
  if (s.referidos) return { id: 'prospectos', pestana: 'referidos', titulo: `Respondé ${cuenta(s.referidos, 'referido de Maná', 'referidos de Maná')}`, texto: 'Escribieron por el formulario del sitio de Maná contando qué necesitan. Respondé hoy y por donde prefieren: el botón ya arma el saludo.', boton: 'Ir a los referidos' };
  if (s.hoy) return { id: 'inicio', bloque: 'agenda', titulo: `Contactá a ${cuenta(s.hoy, 'negocio', 'negocios')}${s.atrasados ? ` (${num(s.atrasados)} ${s.atrasados === 1 ? 'atrasado' : 'atrasados'})` : ''}`, texto: 'Tienen un seguimiento o un próximo paso agendado para hoy. Escribiles o llamalos y registrá en su ficha qué pasó.', boton: 'Ver la agenda' };
  if (s.listas) return { id: 'pipeline', titulo: `Mandá ${cuenta(s.listas, 'demo lista', 'demos listas')}`, texto: 'Ya están terminadas. Abrí su ficha: el mensaje sale con el link de la demo y, al mandarlo, registrás el contacto.', boton: 'Ir al tablero' };
  if (s.haciendo) return { id: 'pipeline', titulo: `Terminá ${cuenta(s.haciendo, 'demo', 'demos')}`, texto: 'Las estás haciendo. Cuando una esté publicada, pegá el link en su ficha y pasala a Demo lista.', boton: 'Ir al tablero' };
  if (s.elegidos) return { id: 'pipeline', titulo: `Empezá la demo de ${cuenta(s.elegidos, 'elegido', 'elegidos')}`, texto: 'Los elegiste para trabajarlos. Mirá su diagnóstico en la ficha (qué le falla y qué ofrecerle) y arrancá la demo.', boton: 'Ir al tablero' };
  if (s.paraRevisar) return { id: 'prospectos', pestana: 'revisar', titulo: 'Elegí a quién hacerle una demo', texto: `Hay ${cuenta(s.paraRevisar, 'prospecto', 'prospectos')} con la web diagnosticada esperando que decidas. Elegí los que valen la pena y descartá el resto.`, boton: 'Revisar prospectos' };
  if (s.sinDiagnostico) return { id: 'auditar', titulo: `Diagnosticá ${cuenta(s.sinDiagnostico, 'web', 'webs')}`, texto: 'Son negocios encontrados que todavía no tienen diagnóstico ni prioridad. Es gratis.', boton: 'Ir a Diagnosticar' };
  if (!s.u.restan) return { id: 'pipeline', titulo: 'Hoy no quedan búsquedas', texto: `Se usaron las búsquedas de Google ${s.u.hoy >= s.u.diario ? 'de hoy. Mañana, desde las 4 o 5 de la mañana, se puede buscar de nuevo' : 'del mes. El mes que viene se puede buscar de nuevo'}. Mientras, podés cargar negocios a mano o seguir las conversaciones.`, boton: 'Ir al tablero' };
  return { id: 'buscar', titulo: 'Buscá negocios nuevos', texto: `No quedan prospectos para revisar. Hoy quedan ${cuenta(s.u.restan, 'búsqueda', 'búsquedas')} de Google.`, boton: 'Ir a Buscar' };
}

// Menú (el lateral y, en el celular, el de abajo): lo pendiente de cada paso y cuál toca ahora.
function pintarNav() {
  clearTimeout(pintarNav.t);
  if ($('#app').hidden) return;
  const s = estadoProceso();
  const sig = siguientePaso(s);
  const pendientes = {
    inicio: s.hoy + s.referidos,
    auditar: s.sinDiagnostico,
    prospectos: s.paraRevisar,
    pipeline: s.listas + s.haciendo + s.elegidos,
  };
  for (const a of $$('[data-nav]')) {
    const id = a.dataset.nav;
    a.classList.toggle('ahora', id === sig.id);
    const c = a.querySelector('.cuenta-nav');
    if (!c) continue;
    c.textContent = pendientes[id] ? num(pendientes[id]) : '';
    c.title = pendientes[id] ? `${num(pendientes[id])} pendientes` : '';
  }
}
const programarNav = () => { clearTimeout(pintarNav.t); pintarNav.t = setTimeout(pintarNav, 300); };

const botonAyuda = (id) => `<button type="button" class="boton chico fantasma boton-ayuda" data-tour="${id}">${ico('ayuda')}<span class="txt-largo">Cómo se usa esta pantalla</span><span class="txt-corto">Ayuda</span></button>`;
// La ayuda de cada paso arranca cerrada (queda abierta si la abriste la última vez).
const ayudaCerrada = (id) => { try { return localStorage.getItem(`radar-ayuda2-${id}`) !== 'abierta'; } catch { return true; } };
// Link al próximo paso: a una pantalla, a una parte de ella o a una pestaña de Prospectos.
const enlaceSiguiente = (sig, clase = '') => `<a${clase ? ` class="${clase}"` : ''} href="#${sig.id}"${sig.bloque ? ` data-ir-bloque="${sig.bloque}"` : ''}${sig.pestana ? ` data-abrir-pestana="${sig.pestana}"` : ''}>${esc(sig.boton)} →</a>`;

// Cabecera de una pantalla: la ceja (opcional), el título, qué es y sus botones.
const cabecera = (titulo, texto, acciones = '', ceja = '') => `<header class="cabecera"><div class="cabecera-texto">${ceja ? `<p class="ceja">${ceja}</p>` : ''}<h1>${titulo}</h1>${texto ? `<p>${texto}</p>` : ''}</div>${acciones ? `<div class="cabecera-acciones">${acciones}</div>` : ''}</header>`;
// Cabecera de cada paso: número, qué hace, qué conviene hacer ahora y cuándo sí, cuándo no y límites.
function cabeceraPaso(id, extra = '') {
  const p = pasoDe(id);
  const sig = siguientePaso();
  return `
  ${cabecera(p.t, p.que, `${extra}${botonAyuda(id)}`, `Paso ${numeroPaso(id)} de ${PROCESO.length}`)}
  ${sig.id !== id ? `<p class="banner-proximo"><span>Ahora conviene: <b>${esc(sig.titulo)}</b></span>${enlaceSiguiente(sig)}</p>` : ''}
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
    { titulo: 'Bienvenidos a Radar', texto: '<p>Radar es nuestro CRM: encuentra negocios con webs flojas, muestra qué le falla a cada una y lleva el seguimiento de cada cliente hasta la venta.</p><p><b>Las demos las hacemos nosotros</b>, a mano: el panel guarda dónde está cada una, a quién se la mandamos, por dónde y qué respondió.</p><p>Avanzá con <b>Siguiente</b> o con las flechas. Podés salir con Esc y volver a verlo cuando quieras.</p>' },
    { el: '#nav-proceso, #nav-abajo', titulo: 'Los 4 pasos, en orden', texto: '<p><b>1</b> Buscar negocios, <b>2</b> diagnosticar sus webs, <b>3</b> elegir a cuáles trabajar y <b>4</b> hacerles la demo, contactarlos y seguirlos.</p><p>El número a la derecha es lo pendiente de cada paso. El que conviene hacer ahora aparece marcado.</p>' },
    { vista: 'inicio', el: '#proximo-paso', titulo: 'Hoy: tu próximo paso', texto: '<p>Empezá siempre acá. El panel mira cómo está todo y te dice qué hacer ahora: primero responder a los referidos, después los contactos agendados para hoy, las demos listas para mandar, las que estás haciendo y recién al final buscar más.</p>' },
    { vista: 'inicio', el: '#agenda', titulo: 'Tu agenda', texto: '<p>A quién contactar hoy (y quién quedó atrasado), las demos listas para mandar, las que estás haciendo y los elegidos que esperan su demo. Cada uno con el botón para hacerlo.</p>', opcional: true },
    { vista: 'buscar', el: '#donde-buscar', titulo: 'Paso 1: buscar', texto: '<p>Elegí país, zona y de 1 a 3 rubros. Al terminar, el panel diagnostica solo las webs de los nuevos.</p>' },
    { vista: 'buscar', el: '#bloque-manual', titulo: 'O cargalo a mano', texto: '<p>Si encontraste un negocio por tu cuenta (en Instagram, caminando, te lo pasaron), cargalo acá: entra con su diagnóstico y, si querés, directo a Elegidos.</p>' },
    { vista: 'auditar', el: '#form-auditar', titulo: 'Paso 2: diagnosticar', texto: '<p>Revisa cada web y anota qué le falla, con qué gravedad y por qué le importa al dueño. Con PageSpeed suma la velocidad real y una captura del celular: usalo con los que vas a trabajar.</p>' },
    { vista: 'prospectos', el: '.pestanas', titulo: 'Paso 3: elegir', texto: '<p>En "Para revisar" están los diagnosticados con mejor prioridad. Mirá qué le falla a cada uno y tocá <b>Elegir</b> (pasa al tablero para hacerle la demo) o <b>Descartar</b>. Se pueden marcar varios a la vez.</p>' },
    { vista: 'pipeline', el: '#tablero', titulo: 'Paso 4: el tablero', texto: '<p>Cada tarjeta es un negocio que estás trabajando. Arrastrala (o elegí la etapa en su pie) a la etapa en la que está: haciendo la demo, demo lista, contactado, en conversación, reunión, propuesta y cliente.</p><p>Tocá el nombre para abrir su <b>ficha</b>: diagnóstico, tu demo (con su link), cada contacto y todo el historial.</p>' },
    { el: '#btn-tutorial, #btn-ayuda-movil', titulo: 'La ayuda, siempre a mano', texto: '<p>Desde acá volvés a ver este recorrido. Y en cada pantalla, el botón <b>Cómo se usa esta pantalla</b> (en el celular, <b>Ayuda</b>) explica solo esa parte.</p>' },
    { titulo: 'Listo', texto: '<p>La regla es simple: <b>entrá a Hoy y hacé lo que dice el próximo paso</b>. Y cada vez que contactes a alguien, registralo en su ficha: así los dos sabemos en qué quedó.</p>' },
  ],
  inicio: [
    { vista: 'inicio', el: '#proximo-paso', titulo: 'Tu próximo paso', texto: '<p>Lo que conviene hacer ahora. Tocá el botón y te lleva a la pantalla justa.</p>' },
    { vista: 'inicio', el: '#tablero', titulo: 'Los números', texto: '<p>Cuántos hay que contactar hoy, cuántas demos están listas o haciéndose, cuántos esperan su demo, cuántos están en conversación y cuántos prospectos quedan para revisar.</p>' },
    { vista: 'inicio', el: '#agenda', titulo: 'Tu agenda', texto: '<p>Lo de hoy, en orden y con el botón para hacerlo. Arriba elegís si ver solo lo tuyo (y lo sin asignar) o lo de todos.</p>', opcional: true },
    { vista: 'inicio', el: '#embudo-hoy', titulo: 'El embudo', texto: '<p>Cuántos negocios hay en cada etapa, de prospecto a cliente.</p>' },
    { vista: 'inicio', el: '#tablero-cupos', titulo: 'Cupos', texto: '<p>Lo que queda de las búsquedas de Google (del día y del mes) y el espacio de la base.</p>' },
  ],
  buscar: [
    { vista: 'buscar', el: '#donde-buscar', titulo: 'País y zona', texto: '<p>El país define el idioma y el tono de los mensajes sugeridos. "Todas las zonas" busca en todas las ciudades de la lista (gasta más); mejor una zona por vez.</p>' },
    { vista: 'buscar', el: '#rubros', titulo: 'Rubros', texto: '<p>Tildá de 1 a 3. "todos" marca una categoría entera (cuidado: gasta mucho).</p>' },
    { vista: 'buscar', el: '#resumen-busqueda', titulo: 'Cuánto gasta', texto: '<p>Cada localidad por cada búsqueda es una búsqueda de Google. Quedan 30 por día y 1.000 por mes entre los dos. Si no entra, el botón no se activa.</p>' },
    { vista: 'buscar', el: '#opcion-revisar', titulo: 'Diagnosticar al terminar', texto: '<p>Dejalo tildado: al terminar revisa las webs de los nuevos y te los deja listos para elegir.</p>' },
    { vista: 'buscar', el: '#bloque-encontrados', titulo: 'Lo que se encontró', texto: '<p>Los últimos negocios encontrados, con su diagnóstico y dónde está cada uno ahora. Tocá un nombre para ver su ficha.</p>' },
    { vista: 'buscar', el: '#bloque-manual', titulo: 'Cargar uno a mano', texto: '<p>Para los que encontrás por tu cuenta. No gasta búsquedas.</p>' },
    { vista: 'buscar', el: '#bloque-csv', titulo: 'Importar un CSV', texto: '<p>Si conseguís una lista en otro lado (Outscraper, Apify, una planilla), se carga acá. No gasta búsquedas.</p>' },
  ],
  auditar: [
    { vista: 'auditar', el: '#pendientes-auditar', titulo: 'Qué falta diagnosticar', texto: '<p>Los negocios encontrados que todavía no tienen diagnóstico.</p>' },
    { vista: 'auditar', el: '#campo-psi', titulo: 'PageSpeed', texto: '<p>Mide la velocidad real en el celular y guarda una captura de cómo se ve. Tarda unos 20 segundos por web: usalo con los que vas a trabajar (también se puede desde su ficha).</p>' },
    { vista: 'auditar', el: '#btn-auditar', titulo: 'Diagnosticar', texto: '<p>Revisa primero los que tienen más reseñas. Se puede detener en cualquier momento: lo revisado queda guardado.</p>' },
    { vista: 'auditar', el: '#bloque-revisadas', titulo: 'Qué se diagnosticó', texto: '<p>Cada web revisada, la última primero: qué tiene mal, qué conviene ofrecerle y la prioridad. Podés elegir o descartar desde acá.</p>' },
  ],
  prospectos: [
    { vista: 'prospectos', el: '.pestanas', titulo: 'Las pestañas', texto: '<p><b>Para revisar</b>: los prospectos con buena prioridad que esperan tu decisión. <b>Trabajando</b>: los del tablero. Después clientes, referidos de Maná, los de prioridad baja, los sin diagnosticar, los descartados y todos.</p>' },
    { vista: 'prospectos', el: '#filtros-prospectos', titulo: 'Buscar y filtrar', texto: '<p>Por nombre, localidad, web o nota; por rubro, por qué ofrecerle y por quién lo tiene a cargo. "Descargar para Excel" baja lo que estás viendo.</p>' },
    { vista: 'prospectos', el: '.hoja thead', titulo: 'Las columnas', texto: '<p>El diagnóstico de cada web y qué ofrecerle. Se edita en la misma celda: qué ofrecerle, la etapa, el próximo contacto, quién lo tiene y notas. Tocá un título para ordenar.</p>', opcional: true },
    { vista: 'prospectos', el: '[data-elegir]', titulo: 'Decidir', texto: '<p><b>Elegir</b> lo pasa al tablero para hacerle la demo. <b>Descartar</b> lo saca de la lista (queda en Descartados). Con las casillas de la izquierda se hace con varios a la vez.</p>', opcional: true },
  ],
  pipeline: [
    { vista: 'pipeline', el: '#filtros-pipeline', titulo: 'De quién', texto: '<p>"Míos y sin asignar" muestra lo tuyo y lo libre, para no pisarte con tu socio. También se filtra por rubro o se busca uno.</p>' },
    { vista: 'pipeline', el: '#tablero', titulo: 'Las etapas', texto: '<p>Elegido, haciendo la demo, demo lista, contactado, en conversación, reunión, propuesta y cliente. Arrastrá cada tarjeta a donde está o elegí la etapa en su pie. Al pasarla a Contactado se abre su ficha para registrar cómo.</p>' },
    { vista: 'pipeline', el: '.carta', titulo: 'Cada tarjeta', texto: '<p>Qué ofrecerle, lo más grave de su web, el link de tu demo, el último contacto y el próximo (en rojo si está atrasado). Tocá el nombre para abrir la ficha.</p>', opcional: true },
  ],
  brecha: [
    { vista: 'brecha', el: '.vista .bloque', titulo: 'Dónde hay más oportunidad', texto: '<p>Qué rubros y zonas tienen peores webs y más negocios prioritarios. Sirve para decidir qué buscar la próxima vez.</p>', opcional: true },
  ],
  config: [
    { vista: 'config', el: '#form-ajustes', titulo: 'Cómo firmamos', texto: '<p>Tu nombre, la firma y la marca van en los mensajes sugeridos. <b>Prioridad mínima</b>: desde qué puntaje un prospecto aparece para revisar. <b>Meta de contactos</b>: cuántos por día.</p>' },
    { vista: 'config', el: '#bloque-limites', titulo: 'Límites de Google', texto: '<p>Cuántas búsquedas se usaron hoy y en el mes, entre los dos.</p>' },
    { vista: 'config', el: '#bloque-datos', titulo: 'Datos', texto: '<p>Copias de seguridad y borrado. Borrar todo pide escribir BORRAR para que no pase por error.</p>' },
  ],
  plantillas: [
    { vista: 'plantillas', el: '#bloque-plantillas', titulo: 'Las plantillas de Maná', texto: '<p>Páginas completas por rubro que se muestran en la vitrina del sitio de Maná, con datos de ejemplo. Radar ya no arma demos solas con ellas: sirven para mostrar el tipo de web que hacemos y como punto de partida de una demo.</p>' },
    { vista: 'plantillas', el: '#btn-nueva-plantilla', titulo: 'Agregar una', texto: '<p>Subí el archivo HTML, pegá el código o traela de un link. Elegí los rubros y probala antes de guardar.</p>' },
    { vista: 'plantillas', el: '#cobertura', titulo: 'Qué rubros tienen', texto: '<p>Cada rubro, en español y en inglés, con la plantilla que se muestra.</p>' },
    { vista: 'plantillas', el: '#como-plantilla', titulo: 'Cómo armarla', texto: '<p>Las instrucciones para pegarle a la IA con la que armes la página.</p>' },
  ],
  guia: [
    { vista: 'guia', el: '#guia-pasos .paso-guia', titulo: 'El manual', texto: '<p>Cada paso explicado: qué hace, cuándo usarlo, cuándo no y sus límites. Más abajo, las preguntas frecuentes y la estrategia: números, rubros, oferta y cómo hacer la llamada.</p>' },
  ],
};

// Abre una pantalla y espera a que esté dibujada (el tutorial la necesita antes de iluminar algo).
let saltearHash = null;
async function irA(vista) {
  if (vistaActual() === vista && $('#vista').dataset.vista === vista) return;
  if (vistaActual() !== vista) { saltearHash = vista; location.hash = vista; }
  await mostrar();
}
const CLAVE_TUTORIAL = 'radar-tutorial-crm';
function lanzarTour(nombre) {
  const pasos = TOURS[nombre];
  if (!pasos) return;
  if ($('#detalle').open) $('#detalle').close();
  iniciarTour(pasos, {
    irA,
    alTerminar: () => {
      try { localStorage.setItem(CLAVE_TUTORIAL, '1'); } catch { /* se vuelve a ofrecer */ }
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
        </div><p class="tenue nota-embudo">Las barras están en escala comprimida para que se vean las cuatro.</p>`;
  };
  form.addEventListener('input', pintar);
  pintar();
}

/* ---------- Hoy: el próximo paso, la agenda y el tablero ---------- */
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
    <span class="barra-titulo">${f.href ? `<a href="${f.href}"${f.pestana ? ` data-abrir-pestana="${f.pestana}"` : ''}>${esc(f.t)}</a>` : esc(f.t)}</span>
    <span class="barra-pista" title="${esc(f.t)}: ${num(f.n)}"><span class="barra-relleno" style="width:${f.n ? Math.max(1.2, (f.n / tope) * 100) : 0}%"></span></span>
    <span class="barra-valor">${num(f.n)}${f.nota ? ` <small>${f.nota}</small>` : ''}</span>
  </div>`).join('')}</div>`;
}
// Contactos registrados por día en las últimas 2 semanas: una columna por día, el detalle al pasar el mouse.
function columnasDias(L) {
  const dias = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); dias.push(fechaLocal(d)); }
  const porDia = Object.fromEntries(dias.map((d) => [d, 0]));
  for (const l of L) {
    const lista = l.pipeline.contactos || [];
    if (lista.length) for (const c of lista) { const d = fechaLocal(new Date(c.fecha)); if (porDia[d] !== undefined) porDia[d]++; }
    else if (porDia[l.pipeline.contactado_el] !== undefined) porDia[l.pipeline.contactado_el]++;
  }
  const max = Math.max(1, ...Object.values(porDia));
  const nombreDia = (f) => new Date(`${f}T12:00`).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'numeric' });
  const total = Object.values(porDia).reduce((a, b) => a + b, 0);
  return `<div class="columnas" role="list">${dias.map((f, i) => {
    const n = porDia[f];
    const etiqueta = n && (n === max || i === dias.length - 1);
    return `<div class="columna${f === hoy() ? ' hoy' : ''}" role="listitem" tabindex="0" data-tip="${esc(nombreDia(f))}: ${cuenta(n, 'contacto', 'contactos')}" aria-label="${esc(nombreDia(f))}: ${cuenta(n, 'contacto', 'contactos')}">
      ${etiqueta ? `<span class="columna-valor">${num(n)}</span>` : ''}<span class="columna-barra" style="height:${n ? Math.max(4, (n / max) * 100) : 0}%"></span></div>`;
  }).join('')}</div>
  <div class="columnas-eje"><span>${esc(nombreDia(dias[0]))}</span><span>Hoy</span></div>
  <p class="tenue">${total ? `${cuenta(total, 'contacto', 'contactos')} en 14 días, ${num(total / 14, 1)} por día.` : 'Todavía no se registró ningún contacto en estas dos semanas.'}</p>`;
}

// Una fila de la agenda: el negocio, en qué está y el botón para hacer lo que toca.
function filaAgenda(l, accion) {
  const p = l.pipeline;
  const uc = ultimoContacto(l);
  const dm = demoDe(l);
  const datos = [nombreNicho(l.nicho), localidadCorta(l), uc ? `último: ${textoContacto(uc)}` : '', p.responsable && p.responsable !== E.ajustes.quien ? `lo tiene ${p.responsable}` : ''].filter(Boolean);
  const cuando = accion === 'contactar' && p.proximo ? `<span class="${p.proximo < hoy() ? 'atrasado' : ''}">${p.proximo < hoy() ? `Atrasado (era ${fechaCorta(p.proximo).toLowerCase()})` : fechaCorta(p.proximo)}${p.proximo_que ? `: ${esc(p.proximo_que)}` : ''}</span>` : '';
  const botones = {
    contactar: `<button type="button" class="boton chico primario" data-contactar="${esc(l.id)}">Contactar</button>`,
    mandar: `${dm.url ? `<a class="boton chico" href="${esc(dm.url)}" target="_blank" rel="noopener">Ver demo</a>` : ''}<button type="button" class="boton chico primario" data-contactar="${esc(l.id)}">Mandar la demo</button>`,
    terminar: `${dm.url ? `<a class="boton chico" href="${esc(dm.url)}" target="_blank" rel="noopener">Ver demo</a>` : ''}<button type="button" class="boton chico primario" data-demo-lista="${esc(l.id)}">Ya está lista</button>`,
    empezar: `<button type="button" class="boton chico primario" data-empezar-demo="${esc(l.id)}">Empezar la demo</button>`,
  }[accion];
  return `<li class="agenda-fila">
    <div><button type="button" class="enlace-chico" data-ver="${esc(l.id)}">${esc(l.nombre)}</button> ${chipEtapa(l)} ${chipOferta(ofertaDe(l))}
      ${cuando ? `<p class="agenda-cuando">${cuando}</p>` : ''}
      <small>${esc(datos.join(' · '))}</small>
      ${accion === 'empezar' && diagDe(l) ? `<small>${esc(resumenDiag(l))}</small>` : ''}
      ${accion === 'terminar' && dm.notas ? `<small>${esc(dm.notas.slice(0, 140))}</small>` : ''}</div>
    <div class="agenda-acciones">${botones}</div>
  </li>`;
}
function grupoAgenda(id, titulo, lista, accion, vacio, max = 12) {
  return `<section class="agenda-grupo" id="${id}"><h3>${titulo} <span class="chip">${num(lista.length)}</span></h3>
    ${lista.length ? `<ul class="agenda-lista">${lista.slice(0, max).map((l) => filaAgenda(l, accion)).join('')}</ul>
      ${lista.length > max ? `<p class="tenue">Y ${cuenta(lista.length - max, 'más', 'más')}: <a href="#pipeline">ver el tablero</a>.</p>` : ''}` : `<p class="tenue">${vacio}</p>`}
  </section>`;
}

function vistaInicio() {
  const s = estadoProceso();
  const sig = siguientePaso(s);
  const filtro = sessionStorage.getItem('radar-agenda') || 'mios';
  const L = todos().filter((l) => filtroResponsable(l, filtro));
  const de = (e) => L.filter((l) => l.pipeline.etapa === e);
  const vencen = L.filter(paraHoy).sort((a, b) => a.pipeline.proximo.localeCompare(b.pipeline.proximo));
  const listas = de('lista').sort((a, b) => (demoDe(a).lista_el || '').localeCompare(demoDe(b).lista_el || ''));
  const haciendo = de('demo').sort((a, b) => (demoDe(a).empezada || '').localeCompare(demoDe(b).empezada || ''));
  const elegidos = de('elegido').sort((a, b) => prioridad(b) - prioridad(a));
  const semana = L.filter((l) => l.pipeline.proximo > hoy() && l.pipeline.proximo <= enDias(7) && !CERRADAS.includes(l.pipeline.etapa))
    .sort((a, b) => a.pipeline.proximo.localeCompare(b.pipeline.proximo));
  const T = todos();
  const cuantos = (...e) => T.filter((l) => e.includes(l.pipeline.etapa)).length;
  const contactados = T.filter((l) => !ANTES_DE_CONTACTAR.includes(l.pipeline.etapa) && l.pipeline.etapa !== 'descartado').length;
  const respondieron = cuantos('respondio', 'llamada', 'propuesta', 'ganado');
  const u = s.u;

  // Lo que no es el próximo paso pero conviene saber: claves que faltan, errores y clientes en curso.
  const avisos = [];
  if (CONF && !CONF.claves.google) avisos.push('Falta cargar la clave de Google en Vercel para poder buscar en Maps. Mirá <a href="#config">Configuración</a>.');
  if (CONF && !CONF.claves.base) avisos.push('Falta conectar la base de datos: por ahora los datos quedan solo en este navegador. Mirá <a href="#config">Configuración</a>.');
  if (!E.ajustes.marca) avisos.push('Los mensajes sugeridos firman "de un estudio de diseño web": completá la <b>Marca</b> en <a href="#config">Configuración</a>.');
  if (conBase() && SYNC.error) avisos.push(`No se pudo sincronizar con la base: ${esc(SYNC.error)}`);
  const enObra = T.filter((l) => l.pipeline.etapa === 'ganado' && l.pipeline.web !== 'publicada').length;
  if (enObra) avisos.push(`${cuenta(enObra, 'cliente tiene', 'clientes tienen')} la web sin publicar. Mirá la pestaña Clientes de <a href="#prospectos" data-abrir-pestana="clientes">Prospectos</a>.`);
  if (CONF?.claves.planilla && PLANILLA.error) avisos.push(`La planilla no se pudo actualizar: ${esc(PLANILLA.error)}`);
  // Las demos automáticas que se mandaron antes del CRM siguen contando quién las abre.
  const abrieron = T.filter((l) => vistasDe(l) && ['contactado', 'nuevo'].includes(l.pipeline.etapa)).sort((a, b) => vistasDe(b).ultima.localeCompare(vistasDe(a).ultima));

  const base = CONF?.base;
  const cupos = `
    ${medidor('Google Places hoy', u.hoy, u.diario, `${num(u.hoy)} de ${num(u.diario)}`, `Quedan ${cuenta(Math.max(0, u.diario - u.hoy), 'búsqueda', 'búsquedas')}. Se renueva a las 4 o 5 de la mañana.`)}
    ${medidor('Google Places este mes', u.mes, u.cupoMes, `${num(u.mes)} de ${num(u.cupoMes)}`, `Lo gratis del mes. ${u.compartido ? 'Cuenta las de los dos.' : 'Solo las de este navegador.'}`)}
    ${base ? medidor('Base de datos (Supabase gratis)', base.bytes, base.limite, `${num(base.bytes / 1048576)} de ${num(base.limite / 1048576)} MB`) : ''}
    <div class="medidor"><div class="medidor-cabeza"><span>PageSpeed (velocidad y captura)</span><b>Gratis</b></div><p class="medidor-nota">Hasta 25.000 por día: no hace falta contarlas.</p></div>`;

  const embudo = [
    { t: 'Prospectos para revisar', n: s.paraRevisar, href: '#prospectos', pestana: 'revisar' },
    ...TABLERO.map((e) => ({ t: NOMBRE_ETAPA[e], n: cuantos(e), href: e === 'ganado' ? '#prospectos' : '#pipeline', pestana: e === 'ganado' ? 'clientes' : '' })),
    { t: 'Descartados o perdidos', n: cuantos(...CERRADAS), href: '#prospectos', pestana: 'cerrados' },
  ];

  const fecha = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  return `
  ${cabecera(`Hola${E.ajustes.quien ? `, ${esc(E.ajustes.quien)}` : ''}`, 'Lo que conviene hacer ahora, tu agenda del día y cómo viene todo.', botonAyuda('inicio'), esc(fecha))}
  <section class="proximo" id="proximo-paso" aria-labelledby="t-proximo">
    <p class="paso-num">Tu próximo paso${numeroPaso(sig.id) ? ` · paso ${numeroPaso(sig.id)} de ${PROCESO.length}` : ''}</p>
    <div><h2 id="t-proximo">${esc(sig.titulo)}</h2>
    <p>${esc(sig.texto)}</p></div>
    ${enlaceSiguiente(sig, 'boton primario grande')}
  </section>

  <div class="kpis" id="tablero">
    <div class="kpi caliente"><span>Para contactar hoy</span><b>${num(vencen.length)}</b><small>${vencen.filter(atrasado).length ? `${num(vencen.filter(atrasado).length)} atrasados` : 'agendados para hoy'}</small></div>
    <div class="kpi"><span>Demos listas</span><b>${num(listas.length)}</b><small>para mandar</small></div>
    <div class="kpi"><span>Haciendo la demo</span><b>${num(haciendo.length)}</b><small>en proceso</small></div>
    <div class="kpi"><span>Elegidos</span><b>${num(elegidos.length)}</b><small>esperan su demo</small></div>
    <div class="kpi"><span>En conversación</span><b>${num(s.conversacion)}</b><small>respondieron, reunión o propuesta</small></div>
    <div class="kpi"><span>Contactos hoy</span><b>${num(s.hechosHoy)}<small> de ${num(s.meta)}</small></b><small>registrados por vos</small></div>
    <div class="kpi ganado"><span>Clientes</span><b>${num(cuantos('ganado'))}</b><small>${contactados ? `${num((respondieron / contactados) * 100)}% de los contactados respondió` : 'todavía sin contactos'}</small></div>
  </div>

  <div class="hoy-grilla">
  <div class="hoy-principal">
  ${bloqueReferidos()}

  <section class="bloque agenda" id="agenda" aria-labelledby="t-agenda">
    <div class="agenda-cabeza"><h2 id="t-agenda">Tu agenda</h2>
      <label><span class="fuera-movil">Mostrar</span><select id="filtro-agenda" aria-label="De quién">${opcionesResponsable(filtro)}</select></label></div>
    ${grupoAgenda('agenda-hoy', 'Para contactar hoy', vencen, 'contactar', 'Nadie agendado para hoy. Cuando registres un contacto, dejá la fecha del próximo y aparece acá ese día.')}
    ${grupoAgenda('agenda-listas', 'Demos listas para mandar', listas, 'mandar', 'No hay demos listas esperando.')}
    ${grupoAgenda('agenda-haciendo', 'Demos que estás haciendo', haciendo, 'terminar', 'No hay demos en proceso.')}
    ${grupoAgenda('agenda-elegidos', 'Elegidos que esperan su demo', elegidos, 'empezar', `Nadie elegido sin demo. ${s.paraRevisar ? `Hay ${cuenta(s.paraRevisar, 'prospecto', 'prospectos')} para revisar en <a href="#prospectos" data-abrir-pestana="revisar">Prospectos</a>.` : ''}`, 8)}
    ${semana.length ? `<details class="agenda-semana"><summary>Próximos 7 días (${num(semana.length)})</summary><ul class="agenda-lista">${semana.map((l) => filaAgenda(l, 'contactar')).join('')}</ul></details>` : ''}
  </section>

  ${avisos.length ? `<section class="bloque" id="avisos"><h2>Para tener en cuenta</h2><ul class="acciones-sugeridas">${avisos.map((a) => `<li>${a}</li>`).join('')}</ul></section>` : ''}

  ${abrieron.length ? `<section class="bloque" id="tablero-vistas" aria-labelledby="t-vistas"><h2 id="t-vistas">Abrieron la demo automática</h2>
    <p class="tenue">Negocios a los que se les mandó una demo armada por Radar antes del CRM y la abrieron: es buen momento para escribirles.</p>
    <ul class="lista-vistas">${abrieron.slice(0, 12).map((l) => `<li><button type="button" class="enlace-chico" data-ver="${esc(l.id)}">${esc(l.nombre)}</button><span class="tenue">${esc(textoVistas(vistasDe(l)))}</span></li>`).join('')}</ul>
  </section>` : ''}
  </div>

  <aside class="hoy-lateral" aria-label="Cómo viene todo">
    <section class="bloque" id="embudo-hoy" aria-labelledby="t-embudo"><h2 id="t-embudo">El embudo</h2>
      <p class="tenue">Cuántos negocios hay en cada etapa, de los dos.</p>
      ${barras(embudo)}
    </section>
    <section class="bloque" aria-labelledby="t-dias"><h2 id="t-dias">Contactos por día</h2>${columnasDias(T)}</section>
    <section class="bloque" id="tablero-cupos" aria-labelledby="t-cupos"><h2 id="t-cupos">Cupos y servicios</h2>${cupos}</section>
    <section class="bloque" aria-labelledby="t-actividad"><h2 id="t-actividad">Actividad reciente</h2>${E.eventos.length ? `<ul class="actividad">${E.eventos.slice(0, 8).map((e) => `<li>${esc(e.texto)}<small>${esc(cuandoCorto(e.fecha))}${e.quien ? ` · ${esc(e.quien)}` : ''}</small></li>`).join('')}</ul>` : '<p class="tenue">Todavía no hay movimiento.</p>'}</section>
  </aside>
  </div>`;
}
function montarInicio() {
  $('#filtro-agenda').onchange = (e) => { sessionStorage.setItem('radar-agenda', e.target.value); mostrar({ conservarScroll: true }); };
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
  const pendiente = [e.sinDiagnostico ? cuenta(e.sinDiagnostico, 'web sin diagnosticar', 'webs sin diagnosticar') : '', e.paraRevisar ? cuenta(e.paraRevisar, 'prospecto para revisar', 'prospectos para revisar') : ''].filter(Boolean);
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
      <label class="check" id="opcion-revisar"><input type="checkbox" name="revisar"${s.revisar ? ' checked' : ''}> Al terminar, diagnosticar las webs de los negocios nuevos (paso 2, gratis)</label>
      <div class="tarea">${bloqueProgreso('bus')}
      <div id="bus-fin" class="fin-tarea" hidden></div></div>
      <div class="acciones-busqueda">
        <p id="resumen-busqueda" class="resumen" aria-live="polite"></p>
        <div class="botones">
          <button class="boton" type="button" id="btn-cancelar" hidden>Detener</button>
          <button class="boton primario" type="submit" id="btn-buscar">${ico('buscar')}Buscar</button>
        </div>
      </div>
    </form>
  </section>
  <section class="bloque" id="bloque-encontrados"><h2>Últimos negocios encontrados</h2>
    <p class="tenue">Los más nuevos primero, con quién los encontró, su diagnóstico y dónde está cada uno ahora. Tocá el nombre para ver su ficha.</p>
    ${tablaTraza(leads().filter((l) => l.creado).sort((a, b) => b.creado.localeCompare(a.creado)), ['encontrado', 'negocio', 'busqueda', 'prioridad', 'diagnostico', 'donde'], { vacio: 'Todavía no se buscó nada.' })}
  </section>
  <div class="cargas">
  <section class="bloque" id="bloque-manual">
    <h2>Cargar un negocio a mano</h2>
    <p class="tenue">Para los que encontrás por tu cuenta: en Instagram, caminando, en un grupo o porque te lo recomendaron. Se diagnostica su web al guardarlo. No gasta búsquedas de Google.</p>
    <form id="form-manual" class="form-carga">
      <label>Nombre<input name="nombre" required maxlength="120" placeholder="Ej.: Estudio Pérez Arquitectos"></label>
      <label>Rubro<select name="nicho" required><option value="">Elegí un rubro</option>${opcionesRubro(s.rubros[0])}<option value="${OTRO}">Otro…</option></select></label>
      <label id="campo-otro-manual" hidden>¿Cuál?<input name="otro" maxlength="60" placeholder="Ej.: estudio de tatuajes"></label>
      <label>País<select name="pais">${opcionesPais(s.pais)}</select></label>
      <label>Localidad<input name="localidad" maxlength="120" placeholder="Ej.: Palermo, CABA"></label>
      <label>Su web<input name="web" maxlength="300" placeholder="Vacío si no tiene"></label>
      <label>Teléfono o WhatsApp<input name="telefono" maxlength="40" placeholder="Ej.: +54 9 11 5555-0000"></label>
      <label>Email<input type="email" name="email" maxlength="120"></label>
      <label>Instagram<input name="instagram" maxlength="200" placeholder="https://instagram.com/…"></label>
      <label>Cómo lo encontraste<input name="como" maxlength="120" placeholder="Ej.: Instagram, recomendado por Juan"></label>
      <label class="check ancho-total"><input type="checkbox" name="elegir" checked> Pasarlo directo a Elegidos (para hacerle la demo)</label>
      <button class="boton primario" type="submit">${ico('mas')}Cargar</button>
    </form>
  </section>
  <section class="bloque" id="bloque-csv">
    <h2>Importar un CSV</h2>
    <p class="tenue">Sirve para cargar exportaciones de Outscraper, Apify o una planilla propia. Reconoce columnas como name, website, phone, address, rating, reviews y email. No gasta búsquedas de Google.</p>
    <form id="form-csv" class="form-carga">
      <label class="ancho-total">Archivo<input type="file" name="archivo" accept=".csv,text/csv" required></label>
      <label>País<select name="pais">${opcionesPais(s.pais)}</select></label>
      <label>Rubro<select name="nicho" required><option value="">Elegí un rubro</option>${opcionesRubro(s.rubros[0])}</select></label>
      <label>Zona<select name="zona">${opcionesZona(pais, '', 'Sin zona')}</select></label>
      <button class="boton" type="submit">Importar</button>
    </form>
  </section>
  </div>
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
    else if (!u.restan) texto = `No quedan búsquedas ${u.hoy >= u.diario ? 'hoy: mañana, desde las 4 o 5 de la mañana, se puede buscar de nuevo' : 'este mes'}. Mientras, se puede cargar negocios a mano, diagnosticar, elegir y contactar: nada de eso usa búsquedas.`;
    else if (llamadas > u.restan) texto = `Esta búsqueda usa ${cuenta(llamadas, 'búsqueda', 'búsquedas')} de Google y hoy quedan ${num(u.restan)}. Achicala: menos rubros, una sola zona${muestra ? '' : ', modo muestra'} u otra ciudad.`;
    else { texto = `Va a usar ${cuenta(llamadas, 'búsqueda', 'búsquedas')} de Google. ${cupo}`; entra = true; }
    $('#resumen-busqueda').textContent = texto;
    $('#resumen-busqueda').classList.toggle('alerta', !entra && Boolean(n));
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
    // Conducción: lo nuevo se diagnostica solo y queda listo para elegir (paso 3).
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
      fin.innerHTML = `<p><b>Listo: ${cuenta(nuevos.length, 'negocio nuevo', 'negocios nuevos')}.</b>${revision ? ` Se diagnosticaron sus webs: ${cuenta(revision.calientes, 'quedó prioritario', 'quedaron prioritarios')} (los de prioridad ${umbral()} o más quedan para revisar en Prospectos).` : ' Sus webs todavía no se diagnosticaron.'}${nuevos.length ? ' Estos son, de mayor a menor prioridad. Elegí desde acá los que quieras trabajar:' : ' Los que aparecieron ya estaban en la lista.'}</p>
        ${encontrados.length ? tablaTraza(encontrados, ['negocio', 'web', 'prioridad', 'diagnostico', 'decidir'], { visibles: 10 }) : ''}
        ${enlaceSiguiente(sig, 'boton primario')}`;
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
    aviso(`Importados ${nuevos} negocios nuevos de ${lista.length} filas. Siguiente: diagnosticar sus webs.`);
    mostrar({ conservarScroll: true });
  };
  // Un negocio cargado a mano: entra diagnosticado y, si se tildó, ya elegido. Se abre su ficha.
  const manual = $('#form-manual');
  manual.nicho.onchange = () => { $('#campo-otro-manual').hidden = manual.nicho.value !== OTRO; };
  manual.onsubmit = async (e) => {
    e.preventDefault();
    if (TAREA) return aviso('Hay una tarea corriendo: esperá a que termine.');
    const f = Object.fromEntries([...new FormData(manual)].map(([k, v]) => [k, String(v).trim()]));
    const { pais, idioma } = leerPais(f.pais);
    const nicho = f.nicho === OTRO ? `${OTRO}${f.otro || 'otro'}` : f.nicho;
    const web = f.web && !/^https?:\/\//i.test(f.web) ? `https://${f.web}` : f.web;
    const repetido = web && todos().find((l) => l.web && dominioDe(l.web) === dominioDe(web));
    if (repetido && !confirm(`Ya hay un negocio con esa web: ${repetido.nombre}. ¿Cargarlo igual?`)) return;
    const id = `man-${slug(f.nombre).slice(0, 30)}-${Date.now().toString(36)}`;
    agregarLeads([{ id, nombre: f.nombre, nicho, pais, idioma, localidad: f.localidad || null, web: web || null,
      telefono: f.telefono || null, telefono_intl: f.telefono.startsWith('+') ? f.telefono : null, email: f.email || null,
      instagram: f.instagram || null, busqueda: f.como || '', fuente: 'manual', rating: null, resenas: 0 }]);
    const l = E.leads[id];
    registrar(`Cargado a mano: ${l.nombre}${f.como ? ` (${f.como})` : ''}`);
    manual.querySelector('button[type="submit"]').disabled = true;
    await revisarWebs([l], { id: 'bus' });
    if (f.elegir) marcar(l, 'elegido');
    guardar();
    manual.reset();
    manual.querySelector('button[type="submit"]').disabled = false;
    aviso(`${l.nombre} cargado${f.elegir ? ' y elegido' : ''}.`);
    abrirDetalle(id);
    if (vistaActual() === 'buscar') mostrar({ conservarScroll: true });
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

/* ---------- Diagnosticar webs (auditar) ---------- */
// Revisa las webs y les pone prioridad (el diagnóstico sale de lib/diagnostico.js). La usan este paso, Buscar (que revisa
// solo lo nuevo al terminar), Prospectos y la ficha.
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
  }, (h, t) => progreso(id, h, t, `Diagnosticando webs: ${h} de ${t}. ${cuenta(calientes().length, 'prioritario', 'prioritarios')}.`));
  const prioritarios = calientes().sort((a, b) => prioridad(b) - prioridad(a));
  registrar(`Diagnóstico de webs: ${revisados.length}, ${prioritarios.length} prioritarias${cancelada ? ' (detenida)' : ''}${prioritarios.length ? `: ${nombresDe(prioritarios)}` : ''}`);
  guardar();
  return { calientes: prioritarios.length, cancelada, revisados };
}
const minutosRevision = (n, psi) => Math.max(1, Math.ceil(psi ? (n * 25) / 9 / 60 : n / 60));

function vistaAuditar() {
  const pendientes = leads().filter((l) => !l.auditoria).length;
  return `
  ${cabeceraPaso('auditar')}
  <section class="bloque">
    <p id="pendientes-auditar">${pendientes ? `<b>${num(pendientes)}</b> negocios sin diagnosticar de ${num(leads().length)}.` : `Todas las webs están diagnosticadas (${num(leads().length)} negocios): no hay nada que hacer acá.`}</p>
    <form id="form-auditar" class="fila">
      <label>Cuántos<input type="number" name="limite" min="1" max="2000" value="${Math.min(Math.max(pendientes, 1), 300)}"></label>
      <label class="check" id="campo-psi"><input type="checkbox" name="psi"> Incluir PageSpeed (lento: unos 20 segundos por web)</label>
      <label class="check"><input type="checkbox" name="todos"> Volver a diagnosticar los ya diagnosticados</label>
      <button class="boton primario" type="submit" id="btn-auditar">Diagnosticar webs</button>
      <button class="boton" type="button" id="btn-cancelar" hidden>Detener</button>
    </form>
    <p class="tenue" id="tiempo-auditar" aria-live="polite"></p>
    ${bloqueProgreso('aud')}
    <div id="aud-fin" class="fin-tarea" hidden></div>
  </section>
  <section class="bloque" id="bloque-revisadas"><h2>Webs diagnosticadas</h2>
    <p class="tenue">Las últimas primero: qué le falla a cada web, qué conviene ofrecerle y la prioridad que le quedó. Con prioridad ${umbral()} o más queda para revisar en <a href="#prospectos" data-abrir-pestana="revisar">Prospectos</a>; con menos, en "Prioridad baja" (la mínima se cambia en <a href="#config">Configuración</a>). Podés elegir o descartar desde acá.</p>
    ${tablaTraza(leads().filter((l) => l.auditoria?.auditado).sort((a, b) => b.auditoria.auditado.localeCompare(a.auditoria.auditado)), ['revisada', 'negocio', 'web', 'prioridad', 'diagnostico', 'decidir'], { vacio: 'Todavía no se diagnosticó ninguna web.' })}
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
    if (!lista.length) return aviso('No hay webs para diagnosticar.');
    const psi = form.psi.checked;
    const repetidas = lista.filter((l) => l.auditoria).length;
    if (repetidas > 20 && !confirm(`Vas a volver a diagnosticar ${num(repetidas)} webs que ya estaban diagnosticadas. No hace falta, salvo que hayan pasado meses. ¿Seguir?`)) return;
    if (psi && lista.length > 30 && !confirm(`Con PageSpeed, ${num(lista.length)} webs tardan unos ${num(minutosRevision(lista.length, true))} minutos. Conviene usarlo solo con los pocos que vas a contactar. ¿Seguir?`)) return;
    $('#btn-auditar').disabled = true; $('#btn-cancelar').hidden = false; $('#aud-prog').hidden = false; $('#aud-fin').hidden = true;
    const r = await revisarWebs(lista, { psi, id: 'aud' });
    if (form.isConnected) {
      $('#btn-cancelar').hidden = true;
      pintar();
      const sig = siguientePaso();
      const revisados = r.revisados.slice().sort((a, b) => prioridad(b) - prioridad(a));
      $('#aud-fin').innerHTML = `<p><b>Listo: ${cuenta(revisados.length, 'web diagnosticada', 'webs diagnosticadas')}, ${cuenta(r.calientes, 'quedó prioritaria', 'quedaron prioritarias')}.</b> Las prioritarias quedan para revisar en Prospectos; el resto, debajo de la prioridad mínima (${umbral()}). De mayor a menor prioridad:</p>
        ${tablaTraza(revisados, ['negocio', 'web', 'prioridad', 'diagnostico', 'decidir'], { visibles: 10 })}
        ${enlaceSiguiente(sig, 'boton primario')}`;
      $('#aud-fin').hidden = false;
    }
    aviso('Diagnóstico terminado.');
  };
}

/* ---------- Brecha ---------- */
function vistaBrecha() {
  const auditados = leads().filter((l) => l.auditoria);
  if (!auditados.length) return `${cabecera('Brecha por rubro', '')}<p class="vacio">Todavía no hay webs diagnosticadas. Buscá negocios y diagnosticá sus webs primero.</p>`;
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
  ${cabecera('Brecha por rubro', 'Qué rubro y qué zona tienen peores webs y más negocios prioritarios: sirve para decidir qué buscar la próxima vez. "Problemas serios" es no tener web, usar solo redes, tenerla caída o no adaptada al celular.', botonAyuda('brecha'), 'Consultar')}
  <section class="bloque"><h2>Ranking de rubros</h2>
    <div class="tabla-scroll"><table><thead><tr><th>Rubro</th><th class="num">Auditados</th><th class="num">Con problemas serios</th><th class="num">Prioritarios</th></tr></thead><tbody>
    ${ranking.map((r) => `<tr><td>${esc(nombreNicho(r.nicho))}</td><td class="num">${num(r.n)}</td><td class="num"><span class="porcentaje"><i style="--p:${Math.round((r.serios / r.n) * 100)}%" aria-hidden="true"></i>${Math.round((r.serios / r.n) * 100)}%</span></td><td class="num"><b>${num(r.calientes)}</b></td></tr>`).join('')}
    </tbody></table></div></section>
  <section class="bloque"><h2>Por rubro y zona</h2>
    <div class="tabla-scroll"><table><thead><tr>${conPais ? '<th>País</th>' : ''}<th>Rubro</th><th>Zona</th><th class="num">Auditados</th><th class="num">Sin web</th><th class="num">Solo redes</th><th class="num">Caída</th><th class="num">Sin HTTPS</th><th class="num">No apta celular</th><th class="num">Lenta</th><th class="num">Copyright viejo</th><th class="num">Sin WhatsApp ni form</th><th class="num">Prioritarios</th></tr></thead><tbody>
    ${filas.sort((a, b) => a.pais.localeCompare(b.pais) || nombreNicho(a.nicho).localeCompare(nombreNicho(b.nicho)) || b.calientes - a.calientes).map((f) => `<tr>${conPais ? `<td>${esc(PAISES[f.pais].corto)}</td>` : ''}<td>${esc(nombreNicho(f.nicho))}</td><td>${esc(nombreZona(f.zona))}</td><td class="num">${f.n}</td><td class="num">${p(f.sinWeb)}</td><td class="num">${p(f.redes)}</td><td class="num">${p(f.caida)}</td><td class="num">${p(f.https)}</td><td class="num">${p(f.movil)}</td><td class="num">${p(f.lenta)}</td><td class="num">${p(f.vieja)}</td><td class="num">${p(f.contacto)}</td><td class="num"><b>${f.calientes}</b></td></tr>`).join('')}
    </tbody></table></div></section>`;
}

/* ---------- Pipeline: el tablero de los que estamos trabajando ---------- */
// Una columna por etapa, de Elegido a Cliente. Las tarjetas se arrastran de una a otra; la etapa también se cambia en la
// ficha. Los referidos de Maná sin responder tienen su columna al principio, solo si hay.
const AYUDA_COLUMNA = {
  referidos: 'Escribieron por Maná', elegido: 'Para empezar su demo', demo: 'Las estás haciendo', lista: 'Listas para mandar',
  contactado: 'Esperando respuesta', respondio: 'Respondieron', llamada: 'Reunión o llamada', propuesta: 'Esperan nuestra propuesta o deciden', ganado: 'Clientes',
};
const filtroPipeline = () => ({ resp: 'mios', ...JSON.parse(sessionStorage.getItem('radar-pipeline') || '{}') });
function carta(l) {
  const p = l.pipeline;
  const dm = demoDe(l);
  const uc = ultimoContacto(l);
  const dg = diagDe(l);
  const vence = p.proximo && !CERRADAS.includes(p.etapa) ? (p.proximo < hoy() ? 'atrasado' : p.proximo === hoy() ? 'hoy' : '') : '';
  const demo = dm.url ? `<a href="${esc(dm.url)}" target="_blank" rel="noopener">Ver la demo${ico('externo')}</a> <span class="tenue">${esc(ESTADO_DEMO[dm.estado || ''].toLowerCase())}</span>`
    : ['demo', 'lista'].includes(p.etapa) ? '<span class="tenue">Demo sin link todavía</span>' : '';
  return `<article class="carta${vence ? ` ${vence}` : ''}" draggable="true" data-id="${esc(l.id)}">
    <div class="carta-cabeza"><button type="button" class="carta-nombre" data-ver="${esc(l.id)}">${esc(l.nombre)}</button>${prioridad(l) >= 0 ? `<span class="prio ${prioridad(l) >= 75 ? 'alta' : ''}" title="Prioridad">${prioridad(l)}</span>` : ''}</div>
    <p class="carta-meta">${esc([nombreNicho(l.nicho), localidadCorta(l)].filter(Boolean).join(' · '))}</p>
    <p class="carta-chips">${chipOferta(ofertaDe(l))}${esReferido(l) ? '<span class="chip mana">Maná</span>' : ''}</p>
    ${['elegido', 'demo'].includes(p.etapa) && dg?.problemas.length ? `<p class="carta-dato">${esc(dg.problemas[0].t)}</p>` : ''}
    ${esReferido(l) && p.etapa === 'nuevo' ? `<p class="carta-dato">${esc(resumenReferido(l))}</p>` : ''}
    ${demo ? `<p class="carta-dato">${demo}</p>` : ''}
    ${uc ? `<p class="carta-dato tenue">${esc(textoContacto(uc))}</p>` : ''}
    ${p.etapa === 'ganado' ? `<p class="carta-dato">Su web: ${esc(ESTADO_WEB_CLIENTE[p.web || ''])}</p>` : ''}
    ${p.proximo && !CERRADAS.includes(p.etapa) ? `<p class="carta-proximo">${vence === 'atrasado' ? 'Atrasado: ' : ''}${esc(fechaCorta(p.proximo))}${p.proximo_que ? ` · ${esc(p.proximo_que)}` : ''}</p>` : ''}
    <p class="carta-pie">${p.responsable ? `<span class="avatar" title="A cargo: ${esc(p.responsable)}">${esc(iniciales(p.responsable))}</span>` : '<span class="tenue">Sin asignar</span>'}${selectorEtapa(l)}</p>
  </article>`;
}
// Mover la tarjeta sin arrastrarla (con el dedo en el celular o con el teclado): la etapa en la que está y a cuál pasarla.
function selectorEtapa(l) {
  const e = l.pipeline.etapa;
  const opcion = (x) => `<option value="${x}"${x === e ? ' selected' : ''}>${esc(NOMBRE_ETAPA[x])}</option>`;
  return `<select class="mover" data-mover="${esc(l.id)}" aria-label="Mover ${esc(l.nombre)} a otra etapa" title="Mover a otra etapa">
    ${TABLERO.includes(e) ? '' : `<option value="" selected disabled>${esReferido(l) ? 'Sin responder' : esc(NOMBRE_ETAPA[e])}</option>`}
    ${TABLERO.map(opcion).join('')}<optgroup label="Cerrar">${CERRADAS.map(opcion).join('')}</optgroup></select>`;
}
function vistaPipeline() {
  const f = filtroPipeline();
  const q = sinTildes(f.q || '').trim();
  const lista = todos().filter((l) => (TABLERO.includes(l.pipeline.etapa) || (esReferido(l) && l.pipeline.etapa === 'nuevo'))
    && filtroResponsable(l, f.resp) && (!f.nicho || l.nicho === f.nicho)
    && (!q || sinTildes(`${l.nombre} ${l.localidad || ''} ${l.web || ''}`).includes(q)));
  const referidos = lista.filter((l) => l.pipeline.etapa === 'nuevo');
  const columnas = [...(referidos.length ? ['referidos'] : []), ...TABLERO];
  // Dentro de cada columna: primero los atrasados y los de hoy, después por prioridad.
  const orden = (a, b) => (a.pipeline.proximo || '9').localeCompare(b.pipeline.proximo || '9') || prioridad(b) - prioridad(a);
  const de = (e) => (e === 'referidos' ? referidos : lista.filter((l) => l.pipeline.etapa === e)).sort(orden);
  const total = lista.length - referidos.length;
  return `
  ${cabeceraPaso('pipeline')}
  <form id="filtros-pipeline" class="barra-hoja">
    <label>Mostrar<select name="resp">${opcionesResponsable(f.resp)}</select></label>
    ${filtroRubro(f.nicho)}
    <label>Buscar<input name="q" type="search" value="${esc(f.q || '')}" placeholder="Nombre, localidad o web" autocomplete="off"></label>
    <span class="tenue">${cuenta(total, 'negocio en el tablero', 'negocios en el tablero')}</span>
  </form>
  ${total || referidos.length ? '' : `<p class="nota">El tablero está vacío. Elegí a quién hacerle una demo en <a href="#prospectos" data-abrir-pestana="revisar">Prospectos</a> o cargá un negocio a mano en <a href="#buscar" data-ir-bloque="bloque-manual">Buscar</a>.</p>`}
  <div class="tablero" id="tablero">${columnas.map((e) => {
    const cartas = de(e);
    return `<section class="columna-tablero${e === 'referidos' ? ' de-mana' : ''}" data-etapa="${e}" aria-label="${esc(e === 'referidos' ? 'Referidos de Maná' : NOMBRE_ETAPA[e])}">
      <header class="columna-cabeza"><h2>${esc(e === 'referidos' ? 'Referidos de Maná' : NOMBRE_ETAPA[e])}</h2><span class="cuenta">${num(cartas.length)}</span></header>
      <p class="columna-ayuda">${esc(AYUDA_COLUMNA[e])}</p>
      ${cartas.map(carta).join('') || '<p class="columna-vacia">Arrastrá una tarjeta acá</p>'}
    </section>`;
  }).join('')}</div>
  <p class="tenue">Arrastrá las tarjetas para cambiar la etapa o elegila en el pie de cada tarjeta (en el celular, así). Al pasar una a Contactado se abre su ficha para registrar cómo lo contactaste. Los descartados y perdidos están en <a href="#prospectos" data-abrir-pestana="cerrados">Prospectos</a>.</p>
  ${pieDePaso('pipeline')}`;
}
// Mover una tarjeta: a Contactado se registra el contacto en la ficha; a Demo lista sin link, se pide el link.
let arrastrando = false;
function moverA(l, etapa) {
  if (!l || etapa === l.pipeline.etapa || etapa === 'referidos') return;
  if (etapa === 'contactado' && ANTES_DE_CONTACTAR.includes(l.pipeline.etapa)) {
    abrirDetalle(l.id, { foco: 'contacto' });
    aviso('Registrá cómo lo contactaste: al guardar pasa a Contactado.');
    return;
  }
  marcar(l, etapa);
  if (etapa === 'lista' && !demoDe(l).url) { abrirDetalle(l.id, { foco: 'demo' }); aviso('Pegá el link de la demo.'); }
  else aviso(`${l.nombre}: ${NOMBRE_ETAPA[etapa]}.`);
  mostrar({ conservarScroll: true });
}
function montarPipeline() {
  const form = $('#filtros-pipeline');
  const aplicar = () => { sessionStorage.setItem('radar-pipeline', JSON.stringify(Object.fromEntries(new FormData(form)))); mostrar({ conservarScroll: true }).then(() => { const q = $('#filtros-pipeline [name="q"]'); if (document.activeElement === document.body && q.value) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }); };
  form.onchange = (e) => { if (e.target.name !== 'q') aplicar(); };
  form.q.oninput = () => { clearTimeout(aplicar.t); aplicar.t = setTimeout(aplicar, 400); };
  form.onsubmit = (e) => { e.preventDefault(); aplicar(); };
  const vista = $('#vista');
  vista.onchange = (e) => {
    const sel = e.target.closest?.('[data-mover]');
    if (!sel || !sel.value) return;
    const l = E.leads[sel.dataset.mover];
    moverA(l, sel.value);
    // Si no cambió (por ejemplo, a Contactado se registra en la ficha), vuelve a mostrar dónde está.
    if (l && sel.isConnected && l.pipeline.etapa !== sel.value) sel.value = TABLERO.includes(l.pipeline.etapa) || CERRADAS.includes(l.pipeline.etapa) ? l.pipeline.etapa : '';
  };
  vista.ondragstart = (e) => {
    const c = e.target.closest?.('.carta');
    if (!c) return;
    arrastrando = true;
    e.dataTransfer.setData('text/plain', c.dataset.id);
    e.dataTransfer.effectAllowed = 'move';
    c.classList.add('arrastrando');
  };
  vista.ondragend = (e) => {
    arrastrando = false;
    e.target.closest?.('.carta')?.classList.remove('arrastrando');
    for (const c of $$('.columna-tablero.encima')) c.classList.remove('encima');
    if (repintar.pendiente) setTimeout(repintar, 100);
  };
  vista.ondragover = (e) => {
    const col = e.target.closest?.('.columna-tablero');
    if (!col || col.dataset.etapa === 'referidos') return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    for (const c of $$('.columna-tablero.encima')) if (c !== col) c.classList.remove('encima');
    col.classList.add('encima');
  };
  vista.ondrop = (e) => {
    const col = e.target.closest?.('.columna-tablero');
    if (!col) return;
    e.preventDefault();
    arrastrando = false;
    col.classList.remove('encima');
    moverA(E.leads[e.dataTransfer.getData('text/plain')], col.dataset.etapa);
  };
}

/* ---------- Prospectos: todos los negocios, para revisarlos, elegirlos y seguirlos ---------- */
// Cada pestaña es un momento: los que hay que decidir, los que estamos trabajando, los clientes, los referidos de Maná,
// los de prioridad baja, los sin diagnosticar y los descartados. Las celdas se editan ahí mismo y se pueden marcar varios.
const PESTANAS = [
  { id: 'revisar', t: 'Para revisar', f: paraRevisar, orden: ['prioridad', -1], triage: true },
  { id: 'trabajando', t: 'Trabajando', f: enCurso, orden: ['proximo', 1] },
  { id: 'clientes', t: 'Clientes', f: (l) => l.pipeline.etapa === 'ganado', orden: ['actualizado', -1] },
  { id: 'referidos', t: 'Referidos de Maná', f: esReferido, orden: ['recibido', -1], columnas: () => COLUMNAS_REFERIDOS },
  { id: 'bajos', t: 'Prioridad baja', f: (l) => l.pipeline.etapa === 'nuevo' && !esReferido(l) && Boolean(l.auditoria) && prioridad(l) < umbral(), orden: ['prioridad', -1], triage: true },
  { id: 'sin_diagnostico', t: 'Sin diagnosticar', f: sinDiagnostico, orden: ['encontrado', -1], triage: true },
  { id: 'cerrados', t: 'Descartados', f: (l) => CERRADAS.includes(l.pipeline.etapa), orden: ['actualizado', -1] },
  { id: 'todos', t: 'Todos', f: () => true, orden: ['actualizado', -1] },
];
const PESTANA_INICIAL = 'revisar';
const PAGINA = 150;
let SELECCION = new Set();
const opciones = (lista, actual) => lista.map(([v, t]) => `<option value="${esc(v)}"${v === (actual || '') ? ' selected' : ''}>${esc(t)}</option>`).join('');
const opcionesGente = (gente, actual) => opciones([['', '—'], ...[...new Set([...gente, actual].filter(Boolean))].map((n) => [n, n])], actual);
const fechaCelda = (campo, valor, nombre) => `<input type="date" data-campo="${campo}" value="${esc(valor || '')}" aria-label="${nombre}">`;
const opcionesFiltro = (claves, actual, nombre) => [...new Set([...claves, actual].filter(Boolean))]
  .sort((a, b) => nombre(a).localeCompare(nombre(b))).map((k) => `<option value="${esc(k)}"${k === actual ? ' selected' : ''}>${esc(nombre(k))}</option>`).join('');
const filtroRubro = (actual) => `<label>Rubro<select name="nicho"><option value="">Todos</option>${opcionesFiltro(todos().map((l) => l.nicho), actual, nombreNicho)}</select></label>`;
const filtroPais = (actual) => (variosPaises() || actual ? `<label>País<select name="pais"><option value="">Todos</option>${opcionesFiltro(todos().map(paisDe), actual, (k) => PAISES[k]?.nombre || k)}</select></label>` : '');
const actualizadoLead = (l) => [l.creado, l.auditoria?.auditado, l.analisis?.creado, l.demo_manual?.actualizado, l.diagnostico?.actualizado, l.pipeline.actualizado].filter(Boolean).sort().pop() || '';

const COLUMNAS = {
  sel: { t: '', sin_orden: true, c: (l) => `<input type="checkbox" data-sel="${esc(l.id)}" aria-label="Marcar ${esc(l.nombre)}"${SELECCION.has(l.id) ? ' checked' : ''}>` },
  negocio: { t: 'Negocio', v: (l) => l.nombre.toLowerCase(), c: (l) => `<button type="button" class="enlace" data-detalle title="Ver la ficha">${esc(l.nombre)}</button><small>${esc([nombreNicho(l.nicho), localidadCorta(l)].filter(Boolean).join(' · '))}</small>${esReferido(l) ? '<small class="de-mana">Referido de Maná</small>' : ''}` },
  pais: { t: 'País', soloVarios: true, v: nombrePais, c: (l) => esc(paisCorto(l)) },
  prioridad: { t: 'Prio.', num: true, v: prioridad, c: (l) => (prioridad(l) < 0 ? '–' : `<span class="prio ${prioridad(l) >= 75 ? 'alta' : ''}">${prioridad(l)}</span>`) },
  diagnostico: { t: 'Qué le falla a su web', v: (l) => ['sin_web', 'grave', 'mejorable', 'bien'].indexOf(diagDe(l)?.nivel), c: (l) => {
    const dg = diagDe(l);
    if (!dg) return esReferido(l) ? `<span class="tenue">${esc(resumenReferido(l) || 'Escribió por Maná')}</span>` : '<span class="tenue">Sin diagnosticar</span>';
    return `<div class="celda-diag" title="${esc(dg.problemas.map((x) => `${GRAVEDAD[x.g]}: ${x.t}`).join('\n') || 'Sin problemas técnicos')}">${chipNivel(dg)}<small>${esc(resumenDiag(l))}</small></div>`;
  } },
  web: { t: 'Su web', v: (l) => l.web || '', c: (l) => (l.web ? `<a href="${esc(l.web)}" target="_blank" rel="noopener">${esc(dominioDe(l.web))}</a>` : '<span class="tenue">Sin web</span>') },
  resenas: { t: 'Reseñas', num: true, v: (l) => l.resenas || 0, c: (l) => (l.rating ? `${String(l.rating).replace('.', ',')}<small>${num(l.resenas)} reseñas</small>` : '–') },
  oferta: { t: 'Ofrecer', v: (l) => ofertaDe(l), c: (l) => `<select data-campo="oferta" aria-label="Qué ofrecerle">${opciones([['', ofertaSugerida(l) ? `${OFERTAS[ofertaSugerida(l)].t} (sugerido)` : '—'], ...Object.entries(OFERTAS).map(([k, x]) => [k, x.t])], OFERTAS[l.diagnostico?.oferta] ? l.diagnostico.oferta : '')}</select>` },
  etapa: { t: 'Etapa', v: (l) => posicion(l.pipeline.etapa), c: (l) => `<select data-campo="etapa" class="etapa ${l.pipeline.etapa}" aria-label="Etapa">${opciones(ETAPAS.map((e) => [e, NOMBRE_ETAPA[e]]), l.pipeline.etapa)}</select>` },
  demo: { t: 'Demo', v: (l) => ORDEN_DEMO.indexOf(demoDe(l).estado || ''), c: (l) => { const dm = demoDe(l); return `${esc(ESTADO_DEMO[dm.estado || ''])}${dm.url ? ` <a href="${esc(dm.url)}" target="_blank" rel="noopener" title="Abrir la demo" aria-label="Abrir la demo">${ico('externo')}</a>` : ''}${dm.quien ? `<small>${esc(dm.quien)}</small>` : ''}`; } },
  contacto: { t: 'Último contacto', v: (l) => ultimoContacto(l)?.fecha || '', c: (l) => { const uc = ultimoContacto(l); return uc ? `${esc(uc.canal ? CANALES[uc.canal] || uc.canal : 'Contactado')}<small>${esc(uc.dia ? fechaCorta(uc.fecha.slice(0, 10)) : cuandoCorto(uc.fecha))}${uc.quien ? `, ${esc(uc.quien)}` : ''}</small>` : '–'; } },
  proximo: { t: 'Próximo contacto', v: (l) => l.pipeline.proximo || '', c: (l) => `${fechaCelda('proximo', l.pipeline.proximo, 'Próximo contacto')}${l.pipeline.proximo_que ? `<small>${esc(l.pipeline.proximo_que)}</small>` : ''}` },
  responsable: { t: 'A cargo', v: (l) => l.pipeline.responsable || '', c: (l, gente) => `<select data-campo="responsable" aria-label="A cargo">${opcionesGente(gente, l.pipeline.responsable)}</select>` },
  webnueva: { t: 'Su web nueva', v: (l) => Object.keys(ESTADO_WEB_CLIENTE).indexOf(l.pipeline.web || ''), c: (l) => `<select data-campo="web" class="web ${l.pipeline.web || ''}" aria-label="Su web nueva">${opciones(Object.entries(ESTADO_WEB_CLIENTE), l.pipeline.web)}</select>` },
  nota: { t: 'Notas', v: (l) => ultimaNota(l)?.fecha || '', c: (l) => {
    const n = ultimaNota(l);
    return `${n ? `<div class="ultima-nota" title="${esc(n.texto)}">${esc(n.texto)}<small>${esc(n.quien || '')}${n.quien ? ', ' : ''}${esc(haceCuanto(n.fecha))}</small></div>` : ''}<input data-campo="nota" placeholder="Agregar nota…" aria-label="Agregar nota">`;
  } },
  encontrado: { t: 'Encontrado', v: (l) => l.creado || '', c: (l) => celdaFecha(l.creado, l.encontrado_por) },
  actualizado: { t: 'Último cambio', v: actualizadoLead, c: (l) => `${esc(haceCuanto(actualizadoLead(l)))}${l.pipeline.actualizado_por ? `<small>${esc(l.pipeline.actualizado_por)}</small>` : ''}` },
  decidir: { t: 'Decidir', sin_orden: true, c: accionesProspecto },
};
// La pestaña de Referidos de Maná muestra lo que contaron en el formulario.
const COLUMNAS_REFERIDOS = ['sel', 'quien', 'recibido', 'proyecto', 'presupuesto', 'responder', 'mensaje', 'etapa', 'responsable', 'proximo', 'nota', 'actualizado'];
Object.assign(COLUMNAS, {
  quien: { t: 'Quién', v: (l) => l.nombre.toLowerCase(), c: (l) => `<button type="button" class="enlace" data-detalle title="Ver la ficha">${esc(l.nombre)}</button>${ref(l).contacto && ref(l).contacto !== l.nombre ? `<small>${esc(ref(l).contacto)}</small>` : ''}` },
  recibido: { t: 'Llegó', v: (l) => ref(l).recibido || l.creado || '', c: (l) => `${esc(cuandoCorto(ref(l).recibido || l.creado))}${l.pipeline.etapa === 'nuevo' ? '<small><span class="chip mana">Sin responder</span></small>' : ''}` },
  proyecto: { t: 'Qué quiere', v: (l) => PROYECTOS[ref(l).proyecto] || '', c: (l) => `<b>${esc(PROYECTOS[ref(l).proyecto] || '–')}</b><small>${esc([nombreNicho(l.nicho), OBJETIVOS[ref(l).objetivo]].filter(Boolean).join(' · '))}</small>` },
  presupuesto: { t: 'Presupuesto y plazo', v: (l) => Object.keys(PRESUPUESTOS).indexOf(ref(l).presupuesto), c: (l) => `${esc(PRESUPUESTOS[ref(l).presupuesto] || '–')}<small>${esc(PLAZOS[ref(l).plazo] || '')}</small>` },
  responder: { t: 'Responderle', v: (l) => PREFERENCIAS[ref(l).preferencia] || '', c: (l) => `<span class="responder">${contactoReferido(l).map((o) => `<a href="${esc(o.href)}" target="_blank" rel="noopener"${o.pref ? ' class="pref" title="Lo que prefiere"' : ''}>${esc(o.t)}</a>`).join('')}</span>` },
  mensaje: { t: 'Lo que contó', v: (l) => ref(l).mensaje || '', c: (l) => (ref(l).mensaje ? `<div class="ultima-nota" title="${esc(ref(l).mensaje)}">${esc(ref(l).mensaje)}</div>` : `<span class="tenue">${esc(textosDe(ref(l).funciones, FUNCIONES).join(', ') || '–')}</span>`) },
});
const COLUMNAS_TRIAGE = ['sel', 'negocio', 'pais', 'prioridad', 'diagnostico', 'oferta', 'web', 'resenas', 'decidir', 'encontrado'];
const COLUMNAS_TRABAJO = ['sel', 'negocio', 'pais', 'prioridad', 'diagnostico', 'oferta', 'etapa', 'demo', 'contacto', 'proximo', 'responsable', 'nota', 'actualizado'];
const ORDEN_DESCENDENTE = ['prioridad', 'nota', 'actualizado', 'recibido', 'encontrado', 'resenas', 'contacto'];
function columnasDe(pestana) {
  let ids = pestana.columnas ? pestana.columnas() : pestana.triage ? COLUMNAS_TRIAGE : COLUMNAS_TRABAJO;
  if (pestana.id === 'clientes') ids = ids.map((k) => (k === 'demo' ? 'webnueva' : k));
  if (!variosPaises()) ids = ids.filter((k) => !COLUMNAS[k].soloVarios);
  return ids.map((id) => ({ id, ...COLUMNAS[id] }));
}

function filasProspectos() {
  const f = JSON.parse(sessionStorage.getItem('radar-prospectos') || '{}');
  const pestana = PESTANAS.find((p) => p.id === f.pestana) || PESTANAS.find((p) => p.id === PESTANA_INICIAL);
  const texto = sinTildes(f.q || '').trim();
  const base = todos().filter((l) => (!f.pais || paisDe(l) === f.pais) && (!f.nicho || l.nicho === f.nicho)
    && (!f.oferta || ofertaDe(l) === f.oferta)
    && (!f.resp || (f.resp === '-' ? !l.pipeline.responsable : l.pipeline.responsable === f.resp))
    && (!texto || sinTildes(`${l.nombre} ${l.localidad || ''} ${l.web || ''} ${(l.pipeline.notas || []).map((n) => n.texto).join(' ')}`).includes(texto)));
  const [col, dir] = f.orden || pestana.orden;
  const columnas = columnasDe(pestana);
  const c = columnas.find((x) => x.id === col && x.v) || COLUMNAS[col] || COLUMNAS.negocio;
  const vacio = (v) => v === '' || v == null || v === -1;
  const filas = base.filter(pestana.f).sort((a, b) => {
    const va = c.v(a);
    const vb = c.v(b);
    if (vacio(va) !== vacio(vb)) return vacio(va) ? 1 : -1; // los vacíos siempre al final
    return (typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb))) * dir || a.nombre.localeCompare(b.nombre);
  });
  return { f, pestana, base, filas, col, dir, columnas, visibles: Math.max(PAGINA, Number(f.visibles) || PAGINA) };
}

function vistaProspectos() {
  const { f, pestana, base, filas, col, dir, columnas, visibles } = filasProspectos();
  const gente = usuarios();
  const sinResponder = referidosNuevos().length;
  const ids = new Set(filas.map((l) => l.id));
  for (const id of SELECCION) if (!ids.has(id)) SELECCION.delete(id);
  const vacio = {
    revisar: todos().some((l) => l.auditoria) ? 'No quedan prospectos para revisar: los diagnosticados ya están elegidos o descartados. Buscá más en <a href="#buscar">Buscar</a>.' : 'Todavía no hay webs diagnosticadas. Empezá en <a href="#buscar">Buscar</a>.',
    trabajando: 'No hay negocios en el tablero. Elegí algunos en la pestaña Para revisar.',
    referidos: 'Todavía no escribió nadie por el sitio de Maná. Cuando alguien complete "Hablemos", aparece acá en segundos.',
  }[pestana.id] || 'No hay negocios en esta pestaña con estos filtros.';
  // En el celular la planilla es una lista de tarjetas, sin títulos para tocar: el orden se elige acá.
  const ordenables = columnas.filter((c) => !c.sin_orden && c.v).flatMap((c) => [-1, 1].map((d) => `<option value="${c.id}:${d}"${c.id === col && d === dir ? ' selected' : ''}>${esc(c.t)} ${d < 0 ? '↓' : '↑'}</option>`)).join('');
  const th = (c, i) => (c.id === 'sel'
    ? `<th class="sel"><input type="checkbox" data-sel-todos aria-label="Marcar todos los que se ven"${filas.length && filas.slice(0, visibles).every((l) => SELECCION.has(l.id)) ? ' checked' : ''}></th>`
    : `<th class="${i === 1 ? 'fija' : ''}${c.num ? ' num' : ''}" aria-sort="${c.id === col ? (dir > 0 ? 'ascending' : 'descending') : 'none'}">${c.sin_orden ? `<span class="th-texto">${c.t}</span>` : `<button type="button" data-orden="${c.id}">${c.t}${c.id === col ? (dir > 0 ? ' ↑' : ' ↓') : ''}</button>`}</th>`);
  return `
  ${cabeceraPaso('prospectos')}
  <div class="pestanas" role="tablist" aria-label="Qué negocios">${PESTANAS.map((p) => `<button type="button" role="tab" data-pestana="${p.id}" aria-selected="${p === pestana}"${p.id === 'referidos' && sinResponder ? ` class="hay-nuevos" title="${esc(cuenta(sinResponder, 'referido sin responder', 'referidos sin responder'))}"` : ''}>${p.t} <span class="cuenta">${num(base.filter(p.f).length)}</span></button>`).join('')}</div>
  ${pestana.id === 'referidos' ? '<p class="tenue nota-referidos">Escribieron por el formulario "Hablemos" del sitio de Maná. Respondé por donde prefieren (el botón resaltado): el saludo ya va escrito. Después registrá el contacto en su ficha.</p>' : ''}
  ${pestana.id === 'revisar' ? `<p class="tenue nota-referidos">Diagnosticados con prioridad ${umbral()} o más, de mayor a menor. Mirá qué le falla a cada web (pasá el mouse por el diagnóstico para verlo completo o abrí la ficha) y decidí: <b>Elegir</b> lo pasa al tablero para hacerle la demo.</p>` : ''}
  <form id="filtros-prospectos" class="barra-hoja">
    <label>Buscar<input name="q" type="search" value="${esc(f.q || '')}" placeholder="Negocio, localidad, web o nota" autocomplete="off"></label>
    ${filtroRubro(f.nicho)}
    <label>Ofrecer<select name="oferta"><option value="">Todo</option>${opciones(Object.entries(OFERTAS).map(([k, x]) => [k, x.t]), f.oferta)}</select></label>
    <label>A cargo<select name="resp"><option value="">Todos</option><option value="-"${f.resp === '-' ? ' selected' : ''}>Sin asignar</option>${gente.map((n) => `<option${f.resp === n ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    ${filtroPais(f.pais)}
    <label class="solo-angosto">Ordenar<select name="orden_movil">${ordenables}</select></label>
    <span class="tenue">${cuenta(filas.length, 'negocio', 'negocios')}</span>
    <button class="boton chico" type="button" id="btn-csv"${filas.length ? '' : ' disabled'}>${ico('descargar')}Descargar para Excel</button>
  </form>
  <div class="barra-lote" id="barra-lote" hidden>
    <b id="cuenta-seleccion"></b>
    <button type="button" class="boton chico primario" data-lote="elegido">Elegir</button>
    <button type="button" class="boton chico" data-lote="descartado">Descartar</button>
    <label>Pasar a<select id="lote-etapa"><option value="">Etapa…</option>${opciones(ETAPAS.map((e) => [e, NOMBRE_ETAPA[e]]), '')}</select></label>
    <label>Asignar a<select id="lote-responsable"><option value="">Elegí…</option>${gente.map((n) => `<option>${esc(n)}</option>`).join('')}<option value="-">Nadie</option></select></label>
    <button type="button" class="boton chico" data-lote="diagnosticar">Diagnosticar sus webs</button>
    <button type="button" class="boton chico" data-lote="limpiar">Quitar la marca</button>
  </div>
  ${bloqueProgreso('pro')}
  ${filas.length ? `<div class="hoja-scroll"><table class="hoja">
    <thead><tr>${columnas.map(th).join('')}</tr></thead>
    <tbody>${filas.slice(0, visibles).map((l) => `<tr data-id="${esc(l.id)}"${SELECCION.has(l.id) ? ' class="marcada"' : ''}>${columnas.map((c, i) => `<td class="${c.id === 'sel' ? 'sel' : i === 1 ? 'fija' : ''}${c.num ? ' num' : ''}" data-col="${c.id}" data-label="${esc(c.t)}">${c.c(l, gente)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>
  ${filas.length > visibles ? `<p class="mas-filas"><span class="tenue">Se ven ${num(visibles)} de ${num(filas.length)}.</span> <button type="button" class="boton chico" data-mas-filas>Mostrar ${num(Math.min(PAGINA, filas.length - visibles))} más</button></p>` : ''}`
    : `<p class="vacio">${vacio}</p>`}
  ${pieDePaso('prospectos')}`;
}

const NOMBRE_CAMPO = { contacto_por: 'contactó', contactado_el: 'fecha de contacto', proximo: 'próximo contacto', responsable: 'a cargo', web: 'web nueva' };
function editarCelda(l, campo, valor) {
  const p = l.pipeline;
  if (campo === 'etapa') { if (ETAPAS.includes(valor) && valor !== p.etapa) marcar(l, valor); return; }
  if (campo === 'oferta') {
    l.diagnostico = { ...(l.diagnostico || {}), oferta: valor, quien: E.ajustes.quien || null, actualizado: ahora() };
    registrar(`${l.nombre}: ofrecer ${OFERTAS[valor]?.t.toLowerCase() || 'lo sugerido'}`);
    guardar();
    return;
  }
  if (!NOMBRE_CAMPO[campo]) return;
  p[campo] = valor || (campo === 'web' ? '' : null);
  if (campo === 'proximo' && !valor) p.proximo_que = '';
  tocar(l, `${l.nombre}: ${NOMBRE_CAMPO[campo]} → ${valor ? (campo === 'web' ? ESTADO_WEB_CLIENTE[valor] : campo === 'proximo' ? fechaCorta(valor).toLowerCase() : valor) : '—'}`);
}
// Lo mismo con varios a la vez (barra que aparece al marcar casillas).
async function accionEnLote(accion, valor) {
  const lista = [...SELECCION].map((id) => E.leads[id]).filter(Boolean);
  if (!lista.length) return;
  if (accion === 'limpiar') { SELECCION.clear(); mostrar({ conservarScroll: true }); return; }
  if (accion === 'diagnosticar') {
    if (TAREA) return aviso('Hay una tarea corriendo: esperá a que termine.');
    const sin = lista.filter((l) => !l.auditoria);
    const aRevisar = sin.length ? sin : lista;
    if (!sin.length && !confirm(`Los ${num(lista.length)} ya están diagnosticados. ¿Volver a diagnosticarlos?`)) return;
    $('#pro-prog').hidden = false;
    await revisarWebs(aRevisar, { id: 'pro' });
    SELECCION.clear();
    aviso(`${cuenta(aRevisar.length, 'web diagnosticada', 'webs diagnosticadas')}.`);
    if (vistaActual() === 'prospectos') mostrar({ conservarScroll: true });
    return;
  }
  if (accion === 'responsable') {
    for (const l of lista) { l.pipeline.responsable = valor === '-' ? null : valor; l.pipeline.actualizado = ahora(); l.pipeline.actualizado_por = E.ajustes.quien || null; }
    registrar(`${cuenta(lista.length, 'negocio', 'negocios')} ${valor === '-' ? 'sin asignar' : `a cargo de ${valor}`}: ${nombresDe(lista)}`);
    guardar();
  } else {
    const etapa = accion === 'etapa' ? valor : accion;
    if (!ETAPAS.includes(etapa)) return;
    if (lista.length > 10 && !confirm(`¿Pasar ${num(lista.length)} negocios a "${NOMBRE_ETAPA[etapa]}"?`)) return;
    // Cada uno queda registrado con su nombre (así aparece en su historial).
    for (const l of lista) if (l.pipeline.etapa !== etapa) marcar(l, etapa);
  }
  aviso(`Listo: ${cuenta(lista.length, 'negocio', 'negocios')}.`);
  SELECCION.clear();
  mostrar({ conservarScroll: true });
}
function pintarSeleccion() {
  const barra = $('#barra-lote');
  if (!barra) return;
  barra.hidden = !SELECCION.size;
  $('#cuenta-seleccion').textContent = `${cuenta(SELECCION.size, 'marcado', 'marcados')}:`;
}

function montarProspectos() {
  const vista = $('#vista');
  const form = $('#filtros-prospectos');
  const filtro = (cambios) => sessionStorage.setItem('radar-prospectos', JSON.stringify({ ...JSON.parse(sessionStorage.getItem('radar-prospectos') || '{}'), ...cambios }));
  const aplicar = async (enfocar, conOrden = false) => {
    const { orden_movil: orden, ...datos } = Object.fromEntries(new FormData(form));
    filtro({ ...datos, visibles: null, ...(conOrden && orden ? { orden: [orden.split(':')[0], Number(orden.split(':')[1])] } : {}) });
    await mostrar({ conservarScroll: true });
    if (enfocar) { const q = $('#filtros-prospectos [name="q"]'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  };
  form.onchange = (e) => { if (e.target.name !== 'q') aplicar(false, e.target.name === 'orden_movil'); };
  form.q.oninput = () => { clearTimeout(aplicar.t); aplicar.t = setTimeout(() => aplicar(true), 400); };
  form.onsubmit = (e) => { e.preventDefault(); aplicar(true); };
  pintarSeleccion();
  vista.onclick = (e) => {
    const p = e.target.closest('[data-pestana]');
    if (p) { SELECCION.clear(); filtro({ pestana: p.dataset.pestana, orden: null, visibles: null }); mostrar(); return; }
    const o = e.target.closest('[data-orden]');
    if (o) {
      const { col, dir } = filasProspectos();
      const id = o.dataset.orden;
      filtro({ orden: [id, id === col ? -dir : ORDEN_DESCENDENTE.includes(id) ? -1 : 1] });
      mostrar({ conservarScroll: true });
      return;
    }
    if (e.target.closest('[data-mas-filas]')) { filtro({ visibles: filasProspectos().visibles + PAGINA }); mostrar({ conservarScroll: true }); return; }
    const lote = e.target.closest('[data-lote]');
    if (lote) { accionEnLote(lote.dataset.lote); return; }
    if (e.target.closest('[data-detalle]')) abrirDetalle(e.target.closest('tr').dataset.id);
    else if (e.target.closest('#btn-csv')) descargarProspectos();
  };
  // Cada celda se guarda al cambiarla. Las notas, con Enter o al salir de la celda.
  vista.onchange = (e) => {
    const t = e.target;
    if (t.matches('[data-sel-todos]')) {
      const { filas, visibles } = filasProspectos();
      for (const l of filas.slice(0, visibles)) if (t.checked) SELECCION.add(l.id); else SELECCION.delete(l.id);
      for (const caja of $$('[data-sel]')) { caja.checked = t.checked; caja.closest('tr').classList.toggle('marcada', t.checked); }
      pintarSeleccion();
      return;
    }
    if (t.matches('[data-sel]')) {
      if (t.checked) SELECCION.add(t.dataset.sel); else SELECCION.delete(t.dataset.sel);
      t.closest('tr').classList.toggle('marcada', t.checked);
      pintarSeleccion();
      return;
    }
    if (t.id === 'lote-etapa' && t.value) { accionEnLote('etapa', t.value); return; }
    if (t.id === 'lote-responsable' && t.value) { accionEnLote('responsable', t.value); return; }
    const campo = t.dataset?.campo;
    const l = campo && E.leads[t.closest('tr')?.dataset.id];
    if (!l) return;
    const { pestana } = filasProspectos();
    if (campo === 'nota') { const texto = t.value.trim(); if (!texto) return; agregarNota(l, texto); } else editarCelda(l, campo, t.value);
    if (!pestana.f(l)) aviso(`${l.nombre} pasó a ${PESTANAS.find((x) => !['todos', 'referidos'].includes(x.id) && x.f(l))?.t || 'otra pestaña'}.`);
    mostrar({ conservarScroll: true });
  };
  vista.onkeydown = (e) => { if (e.key === 'Enter' && e.target.dataset?.campo === 'nota') { e.preventDefault(); e.target.blur(); } };
}

function descargarProspectos() {
  const { pestana, filas } = filasProspectos();
  const columnas = [
    ['Negocio', (l) => l.nombre], ['Rubro', (l) => nombreNicho(l.nicho)], ['Localidad', localidadCorta], ['País', nombrePais],
    ['Prioridad', (l) => (prioridad(l) < 0 ? '' : prioridad(l))], ['Teléfono', (l) => l.telefono || l.telefono_intl || ''], ['Email', (l) => l.email || l.auditoria?.email_web || ''],
    ['Web actual', (l) => l.web || ''], ['Diagnóstico', (l) => (diagDe(l) ? NIVELES[diagDe(l).nivel].t : '')],
    ['Qué le falla', (l) => (diagDe(l)?.problemas || []).map((x) => x.t).join('; ')],
    ['Lo que vimos', (l) => [...(l.diagnostico?.observaciones || []).map((k) => OBSERVACIONES[k]).filter(Boolean), l.diagnostico?.notas].filter(Boolean).join('; ')],
    ['Ofrecer', (l) => OFERTAS[ofertaDe(l)]?.t || ''], ['Etapa', (l) => NOMBRE_ETAPA[l.pipeline.etapa]],
    ['Demo', (l) => ESTADO_DEMO[demoDe(l).estado || '']], ['Link de la demo', (l) => demoDe(l).url || ''], ['Hizo la demo', (l) => demoDe(l).quien || ''],
    ['Último contacto', (l) => { const uc = ultimoContacto(l); return uc ? textoContacto(uc) : ''; }], ['Contactos', (l) => (l.pipeline.contactos || []).length],
    ['Contactó', (l) => l.pipeline.contacto_por || ''], ['Fecha de contacto', (l) => l.pipeline.contactado_el || ''],
    ['Próximo contacto', (l) => l.pipeline.proximo || ''], ['Qué hacer', (l) => l.pipeline.proximo_que || ''], ['A cargo', (l) => l.pipeline.responsable || ''],
    ['Su web nueva', (l) => (l.pipeline.web ? ESTADO_WEB_CLIENTE[l.pipeline.web] : '')],
    ['Notas', (l) => (l.pipeline.notas || []).map((n) => `${fechaHora(n.fecha)} ${n.quien ? `${n.quien}: ` : ''}${n.texto}`).join(' | ')],
    ['Origen', (l) => (esReferido(l) ? 'Referido de Maná' : l.fuente === 'manual' ? 'Cargado a mano' : l.fuente === 'csv' ? 'CSV' : 'Google Maps')],
    ['Pedido en Maná', (l) => (esReferido(l) ? resumenReferido(l) : '')], ['Lo que contó', (l) => ref(l).mensaje || ''],
  ];
  // Excel toma como fórmula lo que empieza con = + - @: se antepone un apóstrofo.
  const celda = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;
  const csv = `﻿${[columnas.map(([t]) => celda(t)).join(';'), ...filas.map((l) => columnas.map(([, f]) => celda(f(l))).join(';'))].join('\r\n')}`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `prospectos-${pestana.id}-${hoy()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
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
function saludoReferido(l) {
  const r = ref(l);
  const quien = E.ajustes.quien ? `, soy ${E.ajustes.quien}` : '';
  const empresa = r.empresa && r.empresa !== r.contacto ? ` para ${r.empresa}` : '';
  return `Hola ${String(r.contacto || '').split(' ')[0]}${quien} de Maná. Recibimos tu consulta por ${PARA_SALUDO[r.proyecto] || 'tu web'}${empresa}. ¿Te viene bien que lo charlemos?`;
}
function contactoReferido(l) {
  const r = ref(l);
  const [wa] = numeroWhatsapp(l);
  const saludo = saludoReferido(l);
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
    <p class="tenue">${nuevos.length ? 'Escribieron por el sitio del estudio y esperan respuesta.' : 'Todos respondidos. Los últimos que llegaron:'} <a href="#prospectos" data-abrir-pestana="referidos">Ver todos</a></p>
    <ul class="lista-vistas">${ver.map((l) => `<li><span><button type="button" class="enlace-chico" data-ver="${esc(l.id)}">${esc(l.nombre)}</button> <span class="tenue">${esc(haceCuanto(ref(l).recibido || l.creado))}</span></span>
      <span class="tenue">${esc(resumenReferido(l) || 'Sin detalles')}</span>
      ${l.pipeline.etapa === 'nuevo' ? `<span class="responder">${contactoReferido(l).map((o) => `<a href="${esc(o.href)}" target="_blank" rel="noopener"${o.pref ? ' class="pref"' : ''}>${esc(o.t)}</a>`).join('')}</span>` : `<span class="tenue">${esc(NOMBRE_ETAPA[l.pipeline.etapa])}${l.pipeline.responsable ? `, lo tiene ${esc(l.pipeline.responsable)}` : ''}</span>`}</li>`).join('')}</ul>
  </section>`;
}

/* ---------- Ficha de un negocio: diagnóstico, demo, contactos e historial ---------- */
const ajustesMensaje = () => ({ firma: E.ajustes.firma || E.ajustes.quien, marca: E.ajustes.marca, firma_web: E.ajustes.firma_web });
// El mensaje sugerido: el primero (con el link de la demo si ya está) o un seguimiento. A los referidos de Maná, el saludo.
function mensajeSugerido(l, demo) {
  const contactado = (l.pipeline.contactos || []).length > 0 || !ANTES_DE_CONTACTAR.includes(l.pipeline.etapa);
  if (esReferido(l) && !contactado) return { whatsapp: saludoReferido(l), asunto: 'Tu consulta en Maná', email: saludoReferido(l) };
  if (!contactado) return mensajeInicial(l, ajustesMensaje(), demo);
  const texto = seguimiento(l, Math.max(1, l.pipeline.intentos || 1), demo, E.ajustes.firma || E.ajustes.quien);
  return { whatsapp: texto, asunto: asuntoEmail(l), email: texto };
}
const linkDe = (url) => (/^https?:\/\//i.test(url || '') ? url : '');

async function abrirDetalle(id, { foco } = {}) {
  const l = E.leads[id];
  if (!l) return;
  const a = l.auditoria || {};
  const p = l.pipeline;
  const d = $('#detalle');
  const dg = diagDe(l);
  const dm = demoDe(l);
  const dx = l.diagnostico || {};
  const of = ofertaDe(l);
  // La demo automática de antes (si la tiene): la que se le mandó a los contactados antes del CRM.
  const demoAuto = l.analisis ? await linkDemo(l).catch(() => null) : null;
  // Sin demo propia, la plantilla de su rubro con sus datos sirve de punto de partida (no se manda sola).
  const base = !l.analisis && !esReferido(l) ? plantillaAutomatica(l) : null;
  const demoParaMensaje = dm.url || (!ANTES_DE_CONTACTAR.includes(p.etapa) && demoAuto ? demoAuto : '');
  const msj = mensajeSugerido(l, demoParaMensaje);
  const [wa, conf] = numeroWhatsapp(l);
  const email = a.email_web || l.email || '';
  const tel = l.telefono || l.telefono_intl ? telefonoIntl(l) : '';
  const redes = { ...(a.redes || {}), ...(l.instagram ? { instagram: l.instagram } : {}) };
  const gente = usuarios();
  const enfoque = enfoqueDe(l);
  const pasos = historial(l);
  const v = vistasDe(l);
  // Lo más probable para el próximo contacto: si ya está conversando, que respondió; si no, que se le escribió.
  const res = [...CONVERSACION, 'ganado'].includes(p.etapa) ? 'respondio' : 'enviado';
  d.className = 'detalle ficha';
  d.setAttribute('aria-labelledby', 'ficha-titulo');
  d.oncancel = null;
  d.innerHTML = `<header class="dialogo-cabeza">
    <div class="dialogo-titulo">
      <p class="ficha-sobre">${esc([nombreNicho(l.nicho) + (enfoque ? ` (${nombreEnfoque(l.nicho, enfoque)})` : ''), l.localidad, esReferido(l) && !l.pais ? ref(l).pais_otro || '' : nombrePais(l)].filter(Boolean).join(' · '))}</p>
      <h2 id="ficha-titulo">${esc(l.nombre)}</h2>
    </div>
    <button type="button" class="boton-icono" data-cerrar aria-label="Cerrar la ficha">${ico('cerrar')}</button>
  </header>
  <div class="interior">
    <p class="ficha-chips">${chipEtapa(l)} ${chipOferta(of)} ${chipNivel(dg)} ${esReferido(l) ? '<span class="chip mana">Referido de Maná</span>' : ''} ${prioridad(l) >= 0 ? `<span class="chip" title="Web ${a.score_oportunidad ?? '–'}, negocio ${a.score_valor ?? '–'}">Prioridad ${prioridad(l)}</span>` : ''} ${l.rating ? `<span class="chip">${String(l.rating).replace('.', ',')} en Google (${num(l.resenas)})</span>` : ''}</p>
    <p class="acciones-rapidas">
      ${wa ? `<a class="boton chico wa" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">${ico('whatsapp')}WhatsApp</a>` : ''}
      ${tel ? `<a class="boton chico" href="tel:+${esc(tel)}">${ico('telefono')}Llamar</a>` : ''}
      ${email ? `<a class="boton chico" href="mailto:${esc(email)}">${ico('email')}Email</a>` : ''}
      ${l.web ? `<a class="boton chico" href="${esc(linkDe(l.web) || `https://${l.web}`)}" target="_blank" rel="noopener">Su web${ico('externo')}</a>` : ''}
      ${l.maps_url ? `<a class="boton chico" href="${esc(l.maps_url)}" target="_blank" rel="noopener">Google Maps${ico('externo')}</a>` : ''}
      ${Object.entries(redes).map(([k, u]) => (linkDe(u) ? `<a class="boton chico" href="${esc(u)}" target="_blank" rel="noopener">${esc(k[0].toUpperCase() + k.slice(1))}${ico('externo')}</a>` : '')).join('')}
    </p>
    <p class="donde"><b>Dónde está:</b> ${enlaceDonde(l, dondeEsta(l))}${p.responsable ? `. A cargo de <b>${esc(p.responsable)}</b>` : ''}${p.actualizado_por ? `. Último cambio: ${esc(p.actualizado_por)}, ${esc(haceCuanto(p.actualizado))}` : ''}.</p>

    <form id="form-estado" class="fila ficha-estado">
      <label>Etapa<select name="etapa">${opciones(ETAPAS.map((e) => [e, NOMBRE_ETAPA[e]]), p.etapa)}</select></label>
      <label>A cargo<select name="responsable">${opcionesGente(gente, p.responsable)}</select></label>
      <label>Próximo contacto<input type="date" name="proximo" value="${esc(p.proximo || '')}"></label>
      <label class="ancho">Qué hacer<input name="proximo_que" value="${esc(p.proximo_que || '')}" placeholder="Ej.: llamarlo a las 18 h, mandarle el presupuesto"></label>
      ${p.etapa === 'ganado' ? `<label>Su web nueva<select name="web">${opciones(Object.entries(ESTADO_WEB_CLIENTE), p.web)}</select></label>` : ''}
      <button class="boton primario" type="submit">Guardar</button>
    </form>

    <div class="ficha-grilla">
      <div class="ficha-col">
        ${esReferido(l) ? `<section class="ficha-bloque">${detalleReferido(l)}</section>` : ''}
        <section class="ficha-bloque" id="ficha-diagnostico">
          <h3>Diagnóstico de su web</h3>
          ${dg ? `<p>${chipNivel(dg)} <span class="tenue">${esc(NIVELES[dg.nivel].x)} Revisada ${esc(cuandoCorto(a.auditado, true))}${a.quien ? ` por ${esc(a.quien)}` : ''}${a.psi_movil != null ? ', con PageSpeed' : ''}.</span></p>
            ${dg.problemas.length ? `<ul class="problemas">${dg.problemas.map((x) => `<li class="g-${x.g}"><span class="gravedad">${GRAVEDAD[x.g]}</span><div><b>${esc(x.t)}</b><small>${esc(x.x)}</small></div></li>`).join('')}</ul>` : '<p>La revisión automática no encontró problemas técnicos: la oportunidad está en el diseño, la marca y los textos.</p>'}
            ${dg.bien.length ? `<p class="tiene-bien"><b>Lo que tiene bien:</b> ${esc(dg.bien.join(', '))}.</p>` : ''}
            ${a.captura ? `<figure class="captura"><img src="${esc(a.captura)}" alt="Cómo se ve su web en el celular" loading="lazy"><figcaption>Así se ve en el celular (captura de PageSpeed).</figcaption></figure>` : ''}`
    : `<p class="tenue">${esReferido(l) ? 'Escribió por Maná: su web no se revisó.' : 'Todavía no se revisó su web.'}</p>`}
          <p class="fila">${l.web || !esReferido(l) ? `<button type="button" class="boton chico" data-rediagnosticar>${dg ? 'Volver a diagnosticar' : 'Diagnosticar ahora'}</button>` : ''}${l.web && l.auditoria?.estado_web === 'ok' ? '<button type="button" class="boton chico" data-rediagnosticar="psi">Con PageSpeed y captura (20 s)</button>' : ''}</p>
          <form id="form-diag">
            <fieldset class="observaciones"><legend>Lo que vi yo <span class="tenue">(lo que la revisión automática no detecta)</span></legend>
              ${Object.entries(OBSERVACIONES).map(([k, t]) => `<label class="check"><input type="checkbox" name="obs" value="${k}"${(dx.observaciones || []).includes(k) ? ' checked' : ''}> ${esc(t)}</label>`).join('')}
            </fieldset>
            <label>Notas del diagnóstico<textarea name="notas" rows="2" placeholder="Ej.: el logo está pixelado, el menú no anda en el celular, la competencia (…) tiene turnos online">${esc(dx.notas || '')}</textarea></label>
            <div class="fila">
              <label>Qué le ofrecemos<select name="oferta">${opciones([['', ofertaSugerida(l) ? `${OFERTAS[ofertaSugerida(l)].t} (sugerido)` : 'Sin decidir'], ...Object.entries(OFERTAS).map(([k, x]) => [k, x.t])], OFERTAS[dx.oferta] ? dx.oferta : '')}</select></label>
              <button class="boton" type="submit">Guardar diagnóstico</button>
            </div>
            ${dx.actualizado ? `<p class="tenue">Editado ${esc(cuandoCorto(dx.actualizado, true))}${dx.quien ? ` por ${esc(dx.quien)}` : ''}.</p>` : ''}
          </form>
        </section>

        <section class="ficha-bloque" id="ficha-demo">
          <h3>La demo</h3>
          <form id="form-demo-manual">
            <div class="fila">
              <label>Estado<select name="estado">${opciones(Object.entries(ESTADO_DEMO), dm.estado || '')}</select></label>
              <label>La hace<select name="quien">${opcionesGente(gente, dm.quien)}</select></label>
            </div>
            <div class="fila">
              <label class="ancho">Link de la demo<input type="url" name="url" value="${esc(dm.url || '')}" placeholder="https://… (Vercel, Netlify, Figma, Drive)"></label>
              ${dm.url ? `<a class="boton" href="${esc(dm.url)}" target="_blank" rel="noopener">Abrir${ico('externo')}</a>` : ''}
            </div>
            <label>Qué incluye o qué falta<textarea name="notas" rows="2" placeholder="Ej.: home + servicios + turnos por WhatsApp. Falta el logo en alta.">${esc(dm.notas || '')}</textarea></label>
            <div class="fila"><button class="boton" type="submit">Guardar la demo</button>
              <span class="tenue">${[dm.empezada ? `Empezada ${cuandoCorto(dm.empezada)}` : '', dm.lista_el ? `lista ${cuandoCorto(dm.lista_el)}` : '', dm.enviada_el ? `enviada ${cuandoCorto(dm.enviada_el)}` : ''].filter(Boolean).join(', ')}</span></div>
          </form>
          ${demoAuto ? `<p class="tenue demo-anterior">${p.etapa === 'nuevo' ? 'Radar le había armado una demo automática (sistema anterior, sin mandar):' : 'Se le mandó la demo automática del sistema anterior:'} <a href="${esc(verDemo(demoAuto))}" target="_blank" rel="noopener">verla</a>.${v ? ` ${esc(textoVistas(v))}` : ''}</p>` : ''}
          ${base ? `<p class="tenue demo-anterior">¿Necesitás una base? <button type="button" class="enlace-chico" data-ver-base>Ver la plantilla ${esc(base.nombre)} con sus datos</button> (no se le manda: sirve para arrancar).</p>` : ''}
        </section>
      </div>

      <div class="ficha-col">
        <section class="ficha-bloque" id="ficha-contacto">
          <h3>Contactarlo</h3>
          <label>Mensaje sugerido <span class="tenue">(editalo antes de mandarlo${demoParaMensaje ? '' : '; sin demo todavía, no lleva link'})</span><textarea id="mensaje-ficha" rows="6">${esc(msj.whatsapp)}</textarea></label>
          <p class="fila botones-mensaje">
            <button type="button" class="boton wa" data-enviar="whatsapp"${wa ? '' : ' disabled'}>${ico('whatsapp')}Mandar por WhatsApp</button>
            ${email ? `<button type="button" class="boton" data-enviar="email">${ico('email')}Mandar por email</button>` : ''}
            <button type="button" class="boton" data-enviar="copiar">${ico('copiar')}Copiar</button>
            <span class="confianza">${esc(CONFIANZA[wa ? conf : ''])}</span>
          </p>
          <form id="form-contacto" class="registro-contacto">
            <h4>Registrar un contacto</h4>
            <div class="fila">
              <label>Por dónde<select name="canal">${opciones(Object.entries(CANALES), wa ? 'whatsapp' : email ? 'email' : 'llamada')}</select></label>
              <label>Qué pasó<select name="resultado">${opciones(Object.entries(RESULTADOS).map(([k, x]) => [k, x.t]), res)}</select></label>
            </div>
            <label>Detalle<input name="texto" placeholder="Ej.: le gustó la demo, quiere ver precios; lo atendió la secretaria"></label>
            <div class="fila">
              <label>Queda en<select name="etapa">${opciones(ETAPAS.map((e) => [e, NOMBRE_ETAPA[e]]), etapaTrasContacto(l, res))}</select></label>
              <label>Próximo contacto<input type="date" name="proximo" value="${RESULTADOS[res].dias ? enDias(RESULTADOS[res].dias) : ''}"></label>
            </div>
            <label>Qué hacer en el próximo<input name="proximo_que" placeholder="Ej.: preguntarle si la vio, llamarlo a la tarde"></label>
            ${dm.url ? `<label class="check"><input type="checkbox" name="demo"${dm.estado === 'lista' || (dm.estado !== 'enviada' && ANTES_DE_CONTACTAR.includes(p.etapa)) ? ' checked' : ''}> Le mandé la demo (${esc(dominioDe(dm.url))})</label>` : ''}
            <button class="boton primario" type="submit">Registrar contacto</button>
          </form>
        </section>

        <section class="ficha-bloque" id="ficha-historial">
          <h3>Historial</h3>
          <form id="form-nota" class="fila"><label class="ancho">Nota<input name="texto" required placeholder="Ej.: pidió presupuesto, el dueño se llama Juan"></label><button class="boton" type="submit">Agregar</button></form>
          ${pasos.length ? `<ol class="recorrido">${pasos.map((x) => `<li class="${x.tipo}">${esc(x.t)}${x.texto ? `<span class="detalle-paso">${esc(x.texto)}</span>` : ''}<small>${esc(x.dia ? new Date(x.f).toLocaleDateString('es-AR') : cuandoCorto(x.f))}${x.q ? `, ${esc(x.q)}` : ''}</small></li>`).join('')}</ol>` : '<p class="tenue">Sin movimientos todavía.</p>'}
        </section>
      </div>
    </div>

    <details class="ficha-bloque ficha-datos"><summary>Datos del negocio</summary>
      <form id="form-datos" class="fila">
        <label>Nombre<input name="nombre" value="${esc(l.nombre)}" required></label>
        <label>Teléfono<input name="telefono" value="${esc(l.telefono || l.telefono_intl || '')}"></label>
        <label>Email<input type="email" name="email" value="${esc(l.email || '')}" placeholder="${esc(a.email_web || '')}"></label>
        <label>Web<input name="web" value="${esc(l.web || '')}" placeholder="https://…"></label>
        <label>Instagram<input name="instagram" value="${esc(l.instagram || '')}" placeholder="https://instagram.com/…"></label>
        <label>Localidad<input name="localidad" value="${esc(l.localidad || '')}"></label>
        <button class="boton" type="submit">Guardar datos</button>
      </form>
      <dl>
        <dt>Dirección</dt><dd>${esc(l.direccion || '–')}</dd>
        <dt>Cómo llegó</dt><dd>${esc(pasos.at(-1)?.t || '–')}</dd>
        <dt>Plataforma de su web</dt><dd>${esc(a.plataforma || '–')}</dd>
        ${a.titulo ? `<dt>Título de su web</dt><dd>${esc(a.titulo)}</dd>` : ''}
      </dl>
      <p><button type="button" class="boton chico peligro" data-eliminar>Eliminar negocio</button></p>
    </details>
  </div>`;
  if (!d.open) d.showModal();
  if (foco) {
    const destino = { contacto: '#ficha-contacto', demo: '#ficha-demo', diagnostico: '#ficha-diagnostico' }[foco];
    const el = destino && $(destino, d);
    if (el) {
      el.scrollIntoView({ block: 'start' });
      el.classList.add('resaltado');
      if (foco === 'demo') $('[name="url"]', el)?.focus();
    }
  }
  const refrescar = (opciones = {}) => { abrirDetalle(id, opciones); };
  const formContacto = $('#form-contacto');
  // Al elegir qué pasó, la etapa y el próximo contacto se sugieren solos.
  formContacto.resultado.onchange = () => {
    const r = RESULTADOS[formContacto.resultado.value];
    formContacto.etapa.value = etapaTrasContacto(l, formContacto.resultado.value);
    formContacto.proximo.value = r?.dias ? enDias(r.dias) : '';
  };
  d.onclick = async (e) => {
    if (e.target === d || e.target.closest('[data-cerrar]')) { d.close(); return; }
    if (e.target.closest('[data-eliminar]') && confirm(`¿Eliminar ${l.nombre}? Se borra también para tu compañero.`)) { borrarLead(id); registrar(`Eliminado: ${l.nombre}`); guardar(); d.close(); mostrar(); return; }
    const diag = e.target.closest('[data-rediagnosticar]');
    if (diag) {
      if (TAREA) return aviso('Hay una tarea corriendo: esperá a que termine.');
      diag.disabled = true;
      diag.textContent = 'Revisando…';
      await revisarWebs([l], { psi: diag.dataset.rediagnosticar === 'psi', id: 'ficha' });
      aviso('Diagnóstico actualizado.');
      if (d.open) refrescar({ foco: 'diagnostico' });
      return;
    }
    if (e.target.closest('[data-ver-base]')) {
      const w = window.open('', '_blank');
      if (w) w.opener = null;
      linkDemo(l, base).then((url) => { if (w) w.location.href = verDemo(url); }).catch(() => { w?.close(); aviso('No se pudo armar la vista.'); });
      return;
    }
    const enviar = e.target.closest('[data-enviar]');
    if (enviar) {
      const texto = $('#mensaje-ficha').value;
      const como = enviar.dataset.enviar;
      if (como === 'copiar') { try { await navigator.clipboard.writeText(texto); aviso('Mensaje copiado.'); } catch { aviso('No se pudo copiar: seleccioná el texto.'); } return; }
      if (como === 'whatsapp') window.open(`https://wa.me/${wa}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
      else location.href = `mailto:${email}?subject=${encodeURIComponent(msj.asunto)}&body=${encodeURIComponent(texto)}`;
      // Lo que se mandó queda listo para registrarlo con un toque.
      formContacto.canal.value = como;
      formContacto.resultado.value = 'enviado';
      formContacto.resultado.onchange();
      if (formContacto.demo) formContacto.demo.checked = Boolean(dm.url && texto.includes(dm.url));
      formContacto.texto.value ||= texto.slice(0, 120);
      formContacto.classList.add('resaltado');
      formContacto.scrollIntoView({ block: 'center' });
      aviso('¿Lo mandaste? Tocá "Registrar contacto".');
    }
  };
  $('#form-estado').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const etapa = f.get('etapa');
    if (etapa !== p.etapa) marcar(l, etapa);
    const cambios = [];
    for (const campo of ['responsable', 'proximo', 'proximo_que', 'web']) {
      if (!f.has(campo)) continue;
      const valor = String(f.get(campo) || '').trim();
      if (valor === (p[campo] || '')) continue;
      p[campo] = valor || (campo === 'web' || campo === 'proximo_que' ? '' : null);
      if (campo !== 'proximo_que') cambios.push(`${NOMBRE_CAMPO[campo]} → ${valor ? (campo === 'web' ? ESTADO_WEB_CLIENTE[valor] : campo === 'proximo' ? fechaCorta(valor).toLowerCase() : valor) : '—'}`);
    }
    if (cambios.length || etapa === p.etapa) tocar(l, cambios.length ? `${l.nombre}: ${cambios.join(', ')}` : '');
    aviso('Guardado.');
    refrescar();
    mostrar({ conservarScroll: true });
  };
  $('#form-diag').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    l.diagnostico = { observaciones: f.getAll('obs'), notas: String(f.get('notas') || '').trim(), oferta: f.get('oferta') || '', quien: E.ajustes.quien || null, actualizado: ahora() };
    registrar(`${l.nombre}: diagnóstico editado${l.diagnostico.oferta ? `, ofrecer ${OFERTAS[l.diagnostico.oferta].t.toLowerCase()}` : ''}`);
    guardar();
    aviso('Diagnóstico guardado.');
    refrescar();
    mostrar({ conservarScroll: true });
  };
  $('#form-demo-manual').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const url = String(f.get('url') || '').trim();
    if (url && !linkDe(url)) return aviso('El link tiene que empezar con https://');
    const estado = f.get('estado') || (url ? 'lista' : '');
    const antes = demoDe(l);
    cambiarDemo(l, { estado, url, quien: f.get('quien') || antes.quien || E.ajustes.quien || null, notas: String(f.get('notas') || '').trim() });
    // La etapa acompaña a la demo mientras todavía no se lo contactó.
    const etapaDemo = { haciendo: 'demo', lista: 'lista' }[estado];
    if (etapaDemo && ANTES_DE_CONTACTAR.includes(p.etapa) && posicion(etapaDemo) > posicion(p.etapa)) marcar(l, etapaDemo);
    else {
      tocar(l, url !== (antes.url || '') ? `${l.nombre}: link de la demo ${url ? 'cargado' : 'borrado'}` : estado !== (antes.estado || '') ? `${l.nombre}: demo ${ESTADO_DEMO[estado].toLowerCase()}` : '');
    }
    aviso(estado === 'lista' ? 'Demo lista: ya se puede mandar.' : 'Demo guardada.');
    refrescar();
    mostrar({ conservarScroll: true });
  };
  formContacto.onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(formContacto);
    registrarContacto(l, { canal: f.get('canal'), resultado: f.get('resultado'), texto: String(f.get('texto') || ''), demo: Boolean(f.get('demo')), etapa: f.get('etapa'), proximo: f.get('proximo') || '', proximo_que: String(f.get('proximo_que') || '') });
    aviso(`Contacto registrado. ${l.pipeline.proximo ? `Próximo: ${fechaCorta(l.pipeline.proximo).toLowerCase()}.` : ''}`);
    refrescar();
    mostrar({ conservarScroll: true });
  };
  $('#form-nota').onsubmit = (e) => {
    e.preventDefault();
    agregarNota(l, String(new FormData(e.target).get('texto') || '').trim());
    refrescar();
  };
  $('#form-datos').onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries([...new FormData(e.target)].map(([k, x]) => [k, String(x).trim()]));
    if (!f.nombre) return aviso('Falta el nombre.');
    const webAntes = l.web || '';
    const telAntes = l.telefono || l.telefono_intl || '';
    // El nombre viejo deja de encontrar sus eventos en el historial: se anota el cambio.
    if (f.nombre !== l.nombre) registrar(`${l.nombre}: ahora se llama ${f.nombre}`);
    Object.assign(l, { nombre: f.nombre, email: f.email, web: f.web, instagram: f.instagram, localidad: f.localidad });
    if (f.telefono !== telAntes) Object.assign(l, { telefono: f.telefono, telefono_intl: f.telefono.startsWith('+') ? f.telefono : '' });
    tocar(l, `${l.nombre}: datos editados`);
    aviso(f.web !== webAntes ? 'Guardado. Cambió la web: tocá "Volver a diagnosticar".' : 'Guardado.');
    refrescar(f.web !== webAntes ? { foco: 'diagnostico' } : {});
    mostrar({ conservarScroll: true });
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
  if (textos) cambia.push(`${textos === 1 ? 'un texto' : `${textos} textos`} del negocio`);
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
    if (['ganado', ...CERRADAS].includes(l.pipeline.etapa)) continue;
    const k = `${l.nicho}|${idiomaDe(l)}`;
    pendientes[k] = (pendientes[k] || 0) + 1;
  }
  const primero = Object.entries(pendientes).filter(([k]) => { const [nicho, idioma] = k.split('|'); return NICHOS[nicho] && !plantillasDelRubro(nicho, idioma).length; })
    .sort((a, b) => b[1] - a[1]).slice(0, 3);
  // Las del nivel más específico: si son varias, se turnan entre los negocios del rubro.
  const celda = (nicho, idioma) => {
    const todas = plantillasDelRubro(nicho, idioma);
    if (!todas.length) return '<span class="tenue">Ninguna</span>';
    const p = todas[0];
    const nivel = (x) => (x.rubros?.includes(nicho) ? 3 : x.categorias?.includes(NICHOS[nicho]?.cat) ? 2 : 1);
    const mismas = todas.filter((x) => nivel(x) === nivel(p));
    const por = p.rubros?.includes(nicho) ? '' : p.categorias?.includes(NICHOS[nicho]?.cat) ? ' <span class="tenue">(la de su categoría)</span>' : ' <span class="tenue">(la general)</span>';
    return `${mismas.length > 1 ? `<span class="chip">${num(mismas.length)} se turnan</span> ` : ''}${mismas.map((x) => `<button type="button" class="enlace-chico" data-pl-editar="${esc(x.id)}">${esc(x.nombre)}</button>`).join(', ')}${por}`;
  };
  const cubiertos = Object.keys(NICHOS).filter((k) => plantillasDelRubro(k, 'es').length).length;
  const filas = Object.entries(CATEGORIAS).map(([kc, nc]) => `<tr class="grupo-fila"><th colspan="5">${esc(nc)}</th></tr>
    ${Object.entries(NICHOS).filter(([, n]) => n.cat === kc).map(([k, n]) => `<tr><td>${esc(n.nombre)}</td><td class="num">${num(pendientes[`${k}|es`] || 0)}${pendientes[`${k}|en`] ? ` / ${num(pendientes[`${k}|en`])} en inglés` : ''}</td><td>${celda(k, 'es')}</td><td>${celda(k, 'en')}</td>
      <td><button type="button" class="boton chico fantasma" data-pl-nueva="${k}">${ico('mas')}Agregar</button></td></tr>`).join('')}`).join('');
  const sinBase = CONF && !conBase();
  return `
  ${cabecera('Plantillas de la vitrina', 'Páginas completas por rubro que se muestran en el sitio de Maná (en la home y en /rubros/&lt;rubro&gt;) para que el cliente vea el tipo de web que hacemos. Radar ya no arma demos solas con ellas: desde la ficha de un negocio se puede ver la de su rubro con sus datos, como punto de partida de la demo que le hacés.', `${botonAyuda('plantillas')}<button type="button" class="boton primario" id="btn-nueva-plantilla"${sinBase ? ' disabled' : ''}>${ico('mas')}Agregar plantilla</button>`, 'Maná')}
  ${sinBase ? '<p class="nota">Las plantillas se guardan en la base de datos compartida y falta <code>DATABASE_URL</code> en Vercel.</p>' : ''}
  ${PLANTILLAS.error ? `<p class="nota">No se pudieron traer las plantillas: ${esc(PLANTILLAS.error)}</p>` : ''}
  <section class="bloque" id="bloque-plantillas"><h2>Plantillas cargadas (${num(lista.length)})</h2>
    ${lista.length ? `<div class="plantillas">${lista.map(tarjetaPlantilla).join('')}</div>` : '<p class="vacio">Todavía no hay plantillas. Armá la primera para el rubro que más trabajás y cargala con "Agregar plantilla".</p>'}
  </section>
  <section class="bloque" id="cobertura"><h2>Por rubro</h2>
    <p>${num(cubiertos)} de ${num(Object.keys(NICHOS).length)} rubros tienen plantilla en español. ${primero.length ? `Conviene armar primero: ${primero.map(([k, n]) => { const [nicho, idioma] = k.split('|'); return `<b>${esc(nombreRubro(nicho))}</b>${idioma === 'en' ? ' en inglés' : ''} (${cuenta(n, 'negocio', 'negocios')})`; }).join(', ')}.` : ''}</p>
    <p class="tenue">La vitrina muestra, para cada rubro, las plantillas que lo nombran y después las de su categoría. La columna Negocios cuenta los que todavía no son clientes ni están cerrados: dónde una plantilla rinde más.</p>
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
    <div class="instrucciones"><pre id="instrucciones-ia"></pre><button type="button" class="boton chico" id="btn-copiar-instrucciones">${ico('copiar')}Copiar instrucciones</button></div>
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
    <header><h3>${esc(p.nombre)}</h3><span class="chip">${NOMBRE_IDIOMA[p.idioma] || p.idioma}</span>${p.activa ? '' : '<span class="chip contactado">Borrador: no se muestra</span>'}</header>
    <p class="meta">Para ${esc(alcancePlantilla(p))}${p.enfoques?.length ? ` (${esc(textoEnfoques(p))})` : ''}${p.paises?.length ? `. Solo en ${esc(p.paises.map((k) => PAISES[k]?.corto || k).join(', '))}` : ''}.</p>
    <p class="meta">${pesoTexto(p.bytes || 0)}${p.ejemplo?.color && !p.ejemplo.fijo ? `. Color principal <span class="muestra-color" style="background:${esc(p.ejemplo.color)}"></span>` : ''}. Actualizada ${esc(cuandoFue(p.actualizado))}${p.quien ? ` por ${esc(p.quien)}` : ''}.</p>
    ${listaCambios(p.resumen, p.ejemplo)}
    ${p.referencias?.length ? `<p class="meta">Referencias: ${p.referencias.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(dominioDe(u))}</a>`).join(', ')}</p>` : ''}
    ${p.notas ? `<p class="meta notas-plantilla">${esc(p.notas)}</p>` : ''}
    <div class="botones">
      <button type="button" class="boton chico" data-pl-probar="${esc(p.id)}">Ver con datos de ejemplo</button>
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
      if (!confirm(`¿Eliminar la plantilla "${p.nombre}"? Deja de mostrarse en la vitrina de Maná. Las demos ya mandadas con ella siguen andando.`)) return;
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
  d.className = 'detalle editor';
  d.setAttribute('aria-labelledby', 'editor-titulo');
  d.innerHTML = `<header class="dialogo-cabeza">
    <div class="dialogo-titulo"><p class="ficha-sobre">Plantillas de la vitrina</p><h2 id="editor-titulo">${id ? `Editar ${esc(p.nombre || 'plantilla')}` : 'Nueva plantilla'}</h2></div>
    <button type="button" class="boton-icono" data-cerrar-plantilla aria-label="Cerrar">${ico('cerrar')}</button>
  </header>
  <div class="interior">
    <form id="form-plantilla" class="form-plantilla">
      <div class="fila">
        <label>Nombre<input name="nombre" required maxlength="120" value="${esc(p.nombre)}" placeholder="Ej.: Clínica de implantes premium"></label>
        <label>Idioma de los textos<select name="idioma">${Object.entries(NOMBRE_IDIOMA).map(([k, t]) => `<option value="${k}"${p.idioma === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="check"><input type="checkbox" name="activa"${p.activa ? ' checked' : ''}> Mostrarla en la vitrina de Maná (sin tildar queda como borrador)</label>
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
    const lista = leads().filter(sirve).sort((a, b) => prioridad(b) - prioridad(a)).slice(0, 40);
    sel.innerHTML = `<option value="">Un negocio de ejemplo</option>${lista.map((l) => `<option value="${esc(l.id)}">${esc(l.nombre)} (${esc(localidadCorta(l))})</option>`).join('')}`;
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
      aviso(r.plantilla.activa ? 'Plantilla guardada. En un rato aparece en la vitrina de Maná.' : 'Plantilla guardada como borrador.');
      if (vistaActual() === 'plantillas') mostrar({ conservarScroll: true });
    } catch (err) { aviso(err.message); boton.disabled = false; boton.textContent = 'Guardar plantilla'; }
  };
}

/* ---------- Configuración ---------- */
function vistaConfig() {
  const A = E.ajustes;
  const clave = (k, ok) => `<div class="estado-clave"><span class="punto ${ok ? 'ok' : ''}"></span><code>${k}</code>: ${ok ? 'cargada' : 'falta'}</div>`;
  const u = usoGoogle();
  const tema = temaElegido();
  const seccion = (id, titulo, texto, cuerpo) => `<section class="bloque ajuste"${id ? ` id="${id}"` : ''}><header><h2>${titulo}</h2>${texto ? `<p>${texto}</p>` : ''}</header><div class="ajuste-cuerpo">${cuerpo}</div></section>`;
  return `
  ${cabecera('Configuración', 'Cómo firmamos los mensajes sugeridos, desde qué prioridad un prospecto vale la pena, cómo se ve el panel y las claves.', botonAyuda('config'), 'Ajustes')}
  <div class="ajustes">
  ${seccion('', 'Cómo firmamos', 'Tu nombre, la firma y la marca van en los mensajes sugeridos.', `
    <form id="form-ajustes" class="campos">
      <label>Tu nombre<input name="quien" value="${esc(A.quien)}" required></label>
      <label>Firma de los mensajes<input name="firma" value="${esc(A.firma)}" placeholder="Si queda vacío, tu nombre"></label>
      <label>Marca<input name="marca" value="${esc(A.marca)}" placeholder="Nombre del estudio"></label>
      <label>Web para la firma<input name="firma_web" value="${esc(A.firma_web)}" placeholder="https://…"></label>
      <label>Prioridad mínima<input type="number" name="umbral" min="0" max="100" value="${esc(A.umbral)}"><span class="ayuda-campo">Desde qué puntaje (0 a 100) un prospecto aparece en "Para revisar". 45 es un buen punto de partida.</span></label>
      <label>Meta de contactos por día<input type="number" name="tamano_lote" min="1" max="60" value="${esc(A.tamano_lote)}"><span class="ayuda-campo">La que muestra Hoy. Más de 30 por día desde un número arriesga que WhatsApp lo suspenda.</span></label>
      <button class="boton primario" type="submit">Guardar</button>
    </form>`)}
  ${seccion('bloque-tema', 'Apariencia', 'Claro, oscuro o el que use tu dispositivo. Se recuerda en este navegador.', `
    <div class="tema-opciones" role="radiogroup" aria-label="Tema">${[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([k, t]) => `<label><input type="radio" name="tema" value="${k}"${tema === k ? ' checked' : ''}>${t}</label>`).join('')}</div>`)}
  ${seccion('bloque-limites', 'Límites de Google', 'Google da 1.000 búsquedas gratis por mes; el tope de 30 por día reparte el cupo y evita que una búsqueda grande lo gaste de una.', `
    ${medidor('Búsquedas de hoy', u.hoy, u.diario, `${num(u.hoy)} de ${num(u.diario)}`)}
    ${medidor('Búsquedas del mes', u.mes, u.cupoMes, `${num(u.mes)} de ${num(u.cupoMes)}`, u.compartido ? 'Se cuentan las de los dos, en la base.' : 'Se cuentan solo las de este navegador (falta la base de datos).')}
    <p class="tenue">El día de Google arranca a la medianoche de California (4 o 5 de la mañana de Argentina). Para cambiar los topes: <code>PLACES_LIMITE_DIARIO</code> y <code>PLACES_CUPO_MES</code> en Vercel (lo que pase de 1.000 por mes lo cobra Google).</p>`)}
  ${seccion('bloque-claves', 'Claves en Vercel', 'Se cargan en Vercel, no acá: proyecto <b>radar-panel</b>, Settings, Environment Variables. Después hay que hacer Redeploy del último deployment.', `
    ${CONF ? clave('DATABASE_URL (base de datos compartida)', CONF.claves.base) + clave('GOOGLE_MAPS_API_KEY', CONF.claves.google) + clave('PAGESPEED_API_KEY (opcional, usa la de Google si falta)', CONF.claves.pagespeed) + clave('PLANILLA_URL (reporte en Google Sheets)', CONF.claves.planilla) : ''}
    <p class="tenue">En Google Cloud: habilitar Places API (New) y PageSpeed Insights API, crear una API key restringida a esas dos y, para no pagar nunca, limitar Text Search a 30 llamadas por día (Places API (New), Cuotas, SearchTextRequest por día): así no se pasa de las 1.000 gratis del mes.</p>`)}
  ${seccion('', 'Reporte en Google Sheets', 'Una fila por negocio en la hoja Leads, el historial en Actividad y los totales en Resumen.', CONF?.claves.planilla ? `<p>Cada cambio del panel se manda solo a la planilla.</p>
      <p class="tenue">${esc(estadoPlanilla())}</p>
      <div class="fila"><button class="boton" id="btn-planilla">Probar y mandar todo</button>${PLANILLA.url ? `<a class="boton" href="${esc(PLANILLA.url)}" target="_blank" rel="noopener">Abrir planilla${ico('externo')}</a>` : ''}</div>`
    : '<p>Todavía no está conectada. En la planilla: Extensiones, Apps Script, pegar el archivo <code>planilla/Codigo.gs</code> del repositorio, implementarlo como aplicación web con acceso "Cualquier usuario" y cargar la URL en Vercel como <code>PLANILLA_URL</code>.</p>')}
  ${seccion('bloque-datos', 'Datos', conBase() ? 'Todo se guarda en la base compartida (Supabase): lo que carga uno lo ve el otro en segundos.' : 'Los datos se guardan solo en este navegador porque falta <code>DATABASE_URL</code> en Vercel.', `
    ${conBase() ? `<p>Este navegador guarda además una copia para abrir rápido y seguir andando si se corta internet (se sube cuando vuelve).</p>
      <p class="tenue">${esc(SYNC.error ? `Último intento con error: ${SYNC.error}` : SYNC.ultimo ? `Sincronizado ${haceCuanto(SYNC.ultimo)}.` : 'Todavía no se sincronizó.')}</p>
      <p>Exportar sirve como copia de seguridad. Importar suma un archivo exportado antes a la base, sin pisar lo que ya hay (gana el cambio más reciente de cada negocio).</p>`
    : '<p>Para compartir la lista, exportala y que tu compañero la importe: se combinan sin pisarse (gana el cambio más reciente de cada negocio).</p>'}
    <p class="tenue">${num(todos().length)} negocios, ${num(E.eventos.length)} eventos.</p>
    <div class="fila">
      ${conBase() ? '<button class="boton" id="btn-sync">Sincronizar ahora</button>' : ''}
      <button class="boton" id="btn-exportar">${ico('descargar')}Exportar archivo</button>
      <label class="boton boton-archivo">Importar archivo<input type="file" id="archivo-importar" accept=".json,application/json" hidden></label>
      <button class="boton peligro" id="btn-borrar">Borrar todos los negocios</button>
    </div>`)}
  ${seccion('', 'Sesión', E.ajustes.quien ? `Entraste como <b>${esc(E.ajustes.quien)}</b>.` : '', `<button class="boton" id="btn-salir">${ico('salir')}Cerrar sesión</button>`)}
  </div>`;
}
function montarConfig() {
  for (const r of $$('input[name="tema"]')) r.onchange = () => aplicarTema(r.value);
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
  prospectos: [vistaProspectos, montarProspectos], pipeline: [vistaPipeline, montarPipeline], brecha: [vistaBrecha],
  plantillas: [vistaPlantillas, montarPlantillas], config: [vistaConfig, montarConfig],
};
const TITULOS = { inicio: 'Hoy', buscar: 'Buscar negocios', auditar: 'Diagnosticar webs', prospectos: 'Elegir prospectos', pipeline: 'Demo y contacto', brecha: 'Brecha por rubro', guia: 'Guía y manual', plantillas: 'Plantillas de la vitrina', config: 'Configuración' };
// Las pantallas de antes del CRM llevan a las que las reemplazan (por si quedó un link o una pestaña abierta).
const ANTES = { planilla: 'prospectos', crm: 'prospectos', analizar: 'prospectos', lote: 'pipeline' };
const vistaActual = () => { const h = location.hash.slice(1); return VISTAS[h] ? h : ANTES[h] || 'inicio'; };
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
  if (ANTES[location.hash.slice(1)]) history.replaceState(null, '', `#${nombre}`);
  const main = $('#vista');
  const y = window.scrollY;
  const hoja = $('.hoja-scroll');
  const [hx, hy] = [hoja?.scrollLeft || 0, hoja?.scrollTop || 0];
  main.onclick = null;
  main.onchange = null;
  main.onkeydown = null;
  main.oninput = null;
  for (const ev of ['ondragstart', 'ondragend', 'ondragover', 'ondrop']) main[ev] = null;
  delete main.dataset.editado;
  main.dataset.vista = nombre;
  repintar.pendiente = false;
  main.innerHTML = vista();
  window.scrollTo(0, conservarScroll ? y : 0);
  const hojaNueva = $('.hoja-scroll');
  if (conservarScroll && hojaNueva) { hojaNueva.scrollLeft = hx; hojaNueva.scrollTop = hy; }
  for (const a of $$('[data-nav]')) {
    if (a.dataset.nav === nombre) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  document.title = nombre === 'inicio' ? 'Radar' : `${TITULOS[nombre]} · Radar`;
  $('#titulo-movil').textContent = nombre === 'inicio' ? '' : TITULOS[nombre];
  menuMovil(false);
  await montar?.();
  pintarNav();
  if (!conservarScroll) irABloque();
}
let confPromesa = null;
function cargarConf() {
  confPromesa ??= api('estado').then((c) => { CONF = c; }).catch((e) => { confPromesa = null; aviso(e.message); });
  return confPromesa;
}
function pintarUsuario() {
  $('#usuario').textContent = E.ajustes.quien || 'Sin nombre';
  $('#avatar-usuario').textContent = iniciales(E.ajustes.quien);
}
// Tema: automático (el del dispositivo), claro u oscuro. Va en <html data-tema>, que index.html aplica antes de dibujar.
const temaElegido = () => { try { return localStorage.getItem('radar-tema') || 'auto'; } catch { return 'auto'; } };
const COLOR_BARRA = { claro: '#F5F5F2', oscuro: '#0E0F12' };
function aplicarTema(t) {
  try { if (t === 'auto') localStorage.removeItem('radar-tema'); else localStorage.setItem('radar-tema', t); } catch { /* vale solo por ahora */ }
  if (t === 'auto') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = t;
  // La barra del navegador del celular acompaña al tema elegido.
  for (const m of $$('meta[name="theme-color"]')) m.content = COLOR_BARRA[t] || (m.media.includes('dark') ? COLOR_BARRA.oscuro : COLOR_BARRA.claro);
}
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
  // La primera vez en este navegador (y la primera con el CRM) arranca el tutorial; después se abre con "Ver el tutorial".
  let visto = true;
  try { visto = Boolean(localStorage.getItem(CLAVE_TUTORIAL)); } catch { /* sin almacenamiento, no se insiste */ }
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
// Decisiones rápidas desde cualquier lista (Buscar, Diagnosticar, Prospectos, Hoy). En una tabla, la celda se actualiza ahí
// mismo para no perder lo que se estaba mirando.
function decidir(boton, l, etapa) {
  marcar(l, etapa);
  aviso(`${l.nombre}: ${NOMBRE_ETAPA[etapa]}.`);
  const celda = boton.closest('td');
  if (celda && vistaActual() !== 'prospectos') celda.innerHTML = accionesProspecto(l);
  else mostrar({ conservarScroll: true });
}
// Lo que se puede tocar en cualquier pantalla: la ayuda, la ficha de un negocio, elegirlo o descartarlo, empezar o
// terminar su demo, ir a Prospectos con un negocio ya buscado y ver todo en las listas de lo hecho.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tour]');
  if (b) { e.preventDefault(); lanzarTour(b.dataset.tour); }
  const ver = e.target.closest('[data-ver]');
  if (ver) { e.preventDefault(); abrirDetalle(ver.dataset.ver); return; }
  const accion = e.target.closest('[data-elegir], [data-descartar], [data-contactar], [data-empezar-demo], [data-demo-lista]');
  if (accion) {
    const { elegir, descartar, contactar, empezarDemo, demoLista } = accion.dataset;
    const l = E.leads[elegir || descartar || contactar || empezarDemo || demoLista];
    if (!l) return;
    if (elegir) decidir(accion, l, 'elegido');
    else if (descartar) decidir(accion, l, 'descartado');
    else if (contactar) abrirDetalle(l.id, { foco: 'contacto' });
    else if (empezarDemo) { marcar(l, 'demo'); aviso(`${l.nombre}: demo empezada. Cuando esté publicada, pegá el link en su ficha.`); mostrar({ conservarScroll: true }); }
    else if (!demoDe(l).url) abrirDetalle(l.id, { foco: 'demo' });
    else { marcar(l, 'lista'); aviso(`${l.nombre}: demo lista para mandar.`); mostrar({ conservarScroll: true }); }
    return;
  }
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
  const mas = e.target.closest('[data-traza-mas]');
  if (mas) { const caja = mas.closest('[data-traza]'); caja.dataset.todos = '1'; filtrarTraza(caja); return; }
  const enProspectos = e.target.closest('[data-prospectos-buscar]');
  if (enProspectos) {
    const l = E.leads[enProspectos.dataset.prospectosBuscar];
    if (l) sessionStorage.setItem('radar-prospectos', JSON.stringify({ pestana: enProspectos.dataset.pestanaIr || 'todos', q: l.nombre }));
    if ($('#detalle').open) $('#detalle').close();
    if (vistaActual() === 'prospectos') { e.preventDefault(); mostrar(); }
    return;
  }
  const pestanaIr = e.target.closest('[data-abrir-pestana]');
  if (pestanaIr && pestanaIr.dataset.abrirPestana) {
    sessionStorage.setItem('radar-prospectos', JSON.stringify({ pestana: pestanaIr.dataset.abrirPestana }));
    if (vistaActual() === 'prospectos') { e.preventDefault(); mostrar(); }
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
// Enter en el buscador de una lista filtra; no manda el formulario en el que esté (en Buscar, empezaría una búsqueda).
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.closest?.('[data-traza-buscar]')) e.preventDefault();
  if (e.key === 'Escape' && $('#app').classList.contains('menu-abierto')) menuMovil(false);
});

// Menú del celular: se desliza desde la izquierda y se cierra con el velo, con Esc, con la cruz o al elegir algo.
function menuMovil(abrir) {
  const app = $('#app');
  if (abrir === app.classList.contains('menu-abierto')) return;
  app.classList.toggle('menu-abierto', abrir);
  $('#velo-menu').hidden = !abrir;
  $('#btn-menu').setAttribute('aria-expanded', String(abrir));
  if (abrir) ($('#lateral a[aria-current]') || $('#btn-cerrar-menu')).focus({ preventScroll: true });
  else if ($('#lateral').contains(document.activeElement)) $('#btn-menu').focus({ preventScroll: true });
}
$('#btn-menu').onclick = () => menuMovil(true);
$('#btn-cerrar-menu').onclick = () => menuMovil(false);
$('#velo-menu').onclick = () => menuMovil(false);
$('#lateral').addEventListener('click', (e) => { if (e.target.closest('a, [data-tour]')) menuMovil(false); });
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
  try { localStorage.setItem(`radar-ayuda2-${d.dataset.ayuda}`, d.open ? 'abierta' : 'cerrada'); } catch { /* no se recuerda */ }
}, true);

if (localStorage.getItem('radar-clave')) entrar(); else { $('#acceso').hidden = false; $('#quien').value = localStorage.getItem('radar-quien') || ''; }
