// Plantillas de demo: una página completa de un rubro, armada por nosotros, que se convierte en la demo de cada negocio.
// Se cambian los campos ({{nombre}}, {{telefono}}…) y los datos del negocio de ejemplo por los del negocio, los links de
// contacto (WhatsApp, llamar, email, mapa) y el color de la marca. Lo usan la demo (d/index.html) y la vista previa del
// panel, con los mismos datos que viajan en el link de la demo. Corre en el navegador (DOMParser).
import { coloresDe, recolorear } from './colores.js';
import { PAISES } from './config.js';

// Lo que se puede escribir en una plantilla, como {{campo}} o {{campo|texto si el negocio no lo tiene}}.
export const CAMPOS = [
  ['nombre', 'Nombre del negocio'],
  ['ciudad', 'Barrio o ciudad (por ejemplo, Palermo)'],
  ['direccion', 'Dirección'],
  ['telefono', 'Teléfono, tal como se muestra'],
  ['whatsapp', 'Link para escribirle: WhatsApp o, si no tiene, una llamada'],
  ['llamar', 'Link para llamar (tel:)'],
  ['mapa', 'Link a su ficha de Google Maps'],
  ['puntaje', 'Puntaje en Google (por ejemplo, 4,8)'],
  ['resenas', 'Cantidad de reseñas en Google'],
  ['titulo', 'Título principal: el que escribe el análisis para ese negocio'],
  ['bajada', 'Bajada del título'],
  ['sobre', 'Párrafo "quiénes somos"'],
  ['boton', 'Texto del botón principal'],
  ['servicio1', 'Servicios (del 1 al 6): servicio1 es el nombre y servicio1_texto la descripción'],
  ['diferencial1', 'Por qué elegirlos (del 1 al 4): diferencial1 es el título y diferencial1_texto el texto'],
  ['pregunta1', 'Preguntas frecuentes (de la 1 a la 5): pregunta1 y respuesta1'],
  ['pais', 'País del negocio: AR, ES, MX, US o CA (para precios, medidas y textos de cada país)'],
  ['moneda', 'Moneda en la que se cotiza en su país: USD, EUR, MXN o CAD'],
  ['enfoque', 'Qué tipo de negocio es dentro del rubro (por ejemplo, en constructoras: desarrollos, viviendas o empresas)'],
  ['marca', 'Nuestro estudio, para el pie ("Diseño: …")'],
  ['año', 'Año actual, para el pie'],
];
const CLAVES = new Set([...CAMPOS.map(([k]) => k), 'anio', 'email', 'logo',
  ...[1, 2, 3, 4, 5, 6].flatMap((i) => [`servicio${i}`, `servicio${i}_texto`]),
  ...[1, 2, 3, 4].flatMap((i) => [`diferencial${i}`, `diferencial${i}_texto`]),
  ...[1, 2, 3, 4, 5].flatMap((i) => [`pregunta${i}`, `respuesta${i}`])]);
const RE_CAMPO = /\{\{\s*([a-zñ0-9_]+)\s*(?:\|([^{}]*))?\}\}/gi;
const RE_WA = /(wa\.me\/|api\.whatsapp\.com\/send\/?\?phone=|web\.whatsapp\.com\/send\/?\?phone=|whatsapp:\/\/send\/?\?phone=)\+?\d{6,15}/gi;
const RE_MAPA = /google\.[a-z.]+\/maps|maps\.google\.|goo\.gl\/maps|maps\.app\.goo\.gl/i;
// Datos del negocio de ejemplo que se buscan tal cual en la página (para plantillas armadas sin campos).
export const EJEMPLOS = [['nombre', 'Nombre'], ['ciudad', 'Barrio o ciudad'], ['direccion', 'Dirección'], ['telefono', 'Teléfono']];

const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Los valores de cada campo, a partir de los datos del link de la demo (los arma linkDemo en app.js).
export function valores(d) {
  const c = d.c || {};
  const en = d.lg === 'en';
  const llamar = d.tt ? `tel:+${d.tt}` : '';
  const anio = String(new Date().getFullYear());
  const v = {
    nombre: d.n || '', ciudad: d.l || '', direccion: d.d || '', telefono: d.t || '',
    whatsapp: d.w ? `https://wa.me/${d.w}` : llamar, llamar, mapa: d.m || '', email: d.e || '', logo: d.lo || '',
    puntaje: d.r ? (en ? String(d.r) : String(d.r).replace('.', ',')) : '', resenas: d.r && d.rc ? String(d.rc) : '',
    titulo: c.th || '', bajada: c.bh || '', sobre: c.so || '', boton: c.cta || '',
    pais: PAISES[d.pa] ? d.pa : '', moneda: PAISES[d.pa]?.moneda || '', enfoque: c.e || '',
    marca: d.mk || '', año: anio, anio,
  };
  (c.s || []).slice(0, 6).forEach(([titulo, texto], i) => { v[`servicio${i + 1}`] = titulo || ''; v[`servicio${i + 1}_texto`] = texto || ''; });
  (c.d || []).slice(0, 4).forEach(([titulo, texto], i) => { v[`diferencial${i + 1}`] = titulo || ''; v[`diferencial${i + 1}_texto`] = texto || ''; });
  (c.p || []).slice(0, 5).forEach(([pregunta, respuesta], i) => { v[`pregunta${i + 1}`] = pregunta || ''; v[`respuesta${i + 1}`] = respuesta || ''; });
  return v;
}

const AVISO_FORMULARIO = {
  es: 'Así les llegarían las consultas: en la web publicada, este formulario se las manda al negocio por email o WhatsApp.',
  en: 'This is how inquiries would arrive: on the live site, this form sends them to the business by email or text.',
};

// Va primero en la página. La demo corre aislada (iframe sin el origen del panel): no hay almacenamiento ni cookies, así
// que se simulan para que los scripts de la plantilla no fallen. Los links a secciones se resuelven acá (en un iframe
// irían a otra página), los de afuera se abren en otra pestaña y los formularios no mandan nada.
const puente = (aviso) => `(() => {
  const memoria = () => { const m = new Map(); return { getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null), setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: (k) => { m.delete(String(k)); }, clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
  for (const k of ['localStorage', 'sessionStorage']) { try { window[k].length; } catch { try { Object.defineProperty(window, k, { value: memoria(), configurable: true }); } catch {} } }
  try { document.cookie; } catch { try { Object.defineProperty(document, 'cookie', { get: () => '', set: () => {}, configurable: true }); } catch {} }
  window.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented) return;
    const h = a.getAttribute('href') || '';
    if (h.startsWith('#')) {
      e.preventDefault();
      let id = h.slice(1);
      try { id = decodeURIComponent(id); } catch {}
      const destino = id && (document.getElementById(id) || document.getElementsByName(id)[0]);
      if (destino) destino.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (/^javascript:/i.test(h)) return;
    if (/^https?:/i.test(a.href)) { a.target = '_blank'; a.rel = 'noopener'; } else a.target = '_top';
  });
  window.addEventListener('submit', (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    const f = e.target;
    let p = f.querySelector('[data-radar-aviso]');
    if (!p) {
      p = document.createElement('p');
      p.setAttribute('data-radar-aviso', '');
      p.setAttribute('role', 'status');
      p.style.cssText = 'margin:.75rem 0 0;padding:.65rem .85rem;border-radius:6px;background:#FFF4D6;color:#5C4300;font:500 14px/1.45 system-ui,sans-serif;text-align:left';
      f.append(p);
    }
    p.textContent = ${JSON.stringify(aviso)};
  }, true);
})();`;

function reemplazarCampos(html, v) {
  return html.replace(RE_CAMPO, (todo, clave, defecto) => {
    const k = clave.toLowerCase();
    if (!CLAVES.has(k)) return todo; // {{ }} de otras herramientas (Vue, Handlebars) quedan como están
    return v[k] ? escapar(v[k]) : (defecto ?? '');
  });
}

function reemplazarEjemplos(html, ejemplo, v) {
  const pares = EJEMPLOS.map(([k]) => [String(ejemplo[k] || '').trim(), v[k] || ''])
    .filter(([viejo]) => viejo.length >= 3).sort((a, b) => b[0].length - a[0].length);
  for (const [viejo, nuevo] of pares) {
    html = html.split(viejo).join(escapar(nuevo));
    const mayus = viejo.toUpperCase();
    if (mayus !== viejo) html = html.split(mayus).join(escapar(nuevo.toUpperCase()));
  }
  return html;
}

// Números de WhatsApp y teléfonos que aparecen en el código (también los que arma un script).
function reemplazarNumeros(html, d) {
  if (d.w) html = html.replace(RE_WA, (todo, inicio) => `${inicio}${d.w}`);
  if (d.tt) html = html.replace(/(["'(])tel:\+?[\d\s().-]{6,20}(?=["')])/gi, (todo, comilla) => `${comilla}tel:+${d.tt}`);
  return html;
}

function textoDeWhatsapp(href) {
  try { return new URL(href.replace(/^whatsapp:\/\//i, 'https://wa.me/')).searchParams.get('text'); } catch { return null; }
}

function ajustarDocumento(doc, d, v) {
  const contacto = v.whatsapp || '#';
  const lugar = [d.n, d.d || d.l].filter(Boolean).join(', ');
  const mapa = d.m || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar)}`;
  for (const a of doc.querySelectorAll('a[href]')) {
    const h = a.getAttribute('href').trim();
    if (/^(?:https?:)?\/\/(?:wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\b|^whatsapp:/i.test(h)) {
      const texto = textoDeWhatsapp(h);
      a.setAttribute('href', d.w ? `https://wa.me/${d.w}${texto ? `?text=${encodeURIComponent(texto)}` : ''}` : contacto);
    } else if (/^tel:/i.test(h)) a.setAttribute('href', v.llamar || contacto);
    else if (/^sms:/i.test(h)) a.setAttribute('href', d.tt ? `sms:+${d.tt}` : contacto);
    else if (/^mailto:/i.test(h)) a.setAttribute('href', d.e ? `mailto:${d.e}${(/\?.*$/.exec(h) || [''])[0]}` : contacto);
    else if (RE_MAPA.test(h)) a.setAttribute('href', mapa);
  }
  for (const f of doc.querySelectorAll('iframe[src]')) {
    if (RE_MAPA.test(f.getAttribute('src'))) f.setAttribute('src', `https://maps.google.com/maps?q=${encodeURIComponent(lugar)}&z=15&output=embed`);
  }
  // Logo: el del negocio si se eligió uno; si no, su nombre en texto.
  for (const el of doc.querySelectorAll('[data-radar="logo"]')) {
    if (v.logo) {
      const img = el.tagName === 'IMG' ? el : doc.createElement('img');
      img.setAttribute('src', v.logo);
      img.setAttribute('alt', v.nombre);
      img.removeAttribute('srcset');
      if (img !== el) { img.style.cssText = 'display:block;max-height:3rem;width:auto'; el.replaceChildren(img); }
    } else if (el.tagName === 'IMG') {
      const texto = doc.createElement('span');
      texto.className = el.className;
      texto.textContent = v.nombre;
      el.replaceWith(texto);
    }
  }
  // data-radar-si="puntaje": la parte se saca si el negocio no tiene ese dato. Si el análisis no trajo servicios,
  // diferenciales o preguntas propios (sin Claude), quedan todos los de la plantilla.
  const c = d.c || {};
  const listas = { servicio: c.s, diferencial: c.d, pregunta: c.p, respuesta: c.p };
  const falta = (k) => {
    const grupo = /^(servicio|diferencial|pregunta|respuesta)\d/.exec(k)?.[1];
    return grupo && !listas[grupo]?.length ? false : !v[k];
  };
  for (const el of doc.querySelectorAll('[data-radar-si]')) {
    if (el.getAttribute('data-radar-si').split(/[\s,]+/).filter(Boolean).some((k) => falta(k.toLowerCase()))) el.remove();
  }
}

// La plantilla convertida en la demo de un negocio: el HTML completo para el iframe.
// ejemplo: los datos del negocio de ejemplo de la plantilla y su color principal (color; fijo: no cambiar colores).
export function adaptarPlantilla(html, d, ejemplo = {}) {
  const v = valores(d);
  let texto = reemplazarCampos(String(html || ''), v);
  texto = reemplazarEjemplos(texto, ejemplo, v);
  texto = reemplazarNumeros(texto, d);
  if (ejemplo.color && d.cm && !ejemplo.fijo) texto = recolorear(texto, ejemplo.color, d.cm);
  const doc = new DOMParser().parseFromString(texto, 'text/html');
  ajustarDocumento(doc, d, v);
  const script = doc.createElement('script');
  script.textContent = puente(AVISO_FORMULARIO[d.lg === 'en' ? 'en' : 'es']);
  doc.head.prepend(script);
  if (!doc.querySelector('meta[name="viewport"]')) {
    const meta = doc.createElement('meta');
    meta.setAttribute('name', 'viewport');
    meta.setAttribute('content', 'width=device-width, initial-scale=1');
    doc.head.prepend(meta);
  }
  return `<!doctype html>\n${doc.documentElement.outerHTML}`;
}

// Qué va a poder cambiar Radar en una plantilla, para mostrarlo al cargarla.
export function analizarPlantilla(html, ejemplo = {}) {
  html = String(html || '');
  const campos = {};
  for (const m of html.matchAll(RE_CAMPO)) {
    const k = m[1].toLowerCase();
    if (CLAVES.has(k)) campos[k] = (campos[k] || 0) + 1;
  }
  const cuenta = (re) => (html.match(re) || []).length;
  const ejemplos = {};
  for (const [k] of EJEMPLOS) {
    const x = String(ejemplo[k] || '').trim();
    if (x.length >= 3) ejemplos[k] = html.split(x).length - 1 + (x.toUpperCase() !== x ? html.split(x.toUpperCase()).length - 1 : 0);
  }
  const scripts = html.match(/<script\b[^>]*>/gi) || [];
  return {
    bytes: new Blob([html]).size,
    titulo: ((/<title[^>]*>([^<]*)/i.exec(html) || [])[1] || '').trim().slice(0, 120),
    campos,
    ejemplos,
    whatsapp: cuenta(/wa\.me\/|api\.whatsapp\.com\/send|web\.whatsapp\.com\/send|whatsapp:\/\//gi),
    llamar: cuenta(/["']tel:/gi),
    email: cuenta(/["']mailto:/gi),
    mapas: cuenta(new RegExp(RE_MAPA.source, 'gi')),
    formularios: cuenta(/<form\b/gi),
    logo: /data-radar\s*=\s*["']?logo/i.test(html),
    colores: coloresDe(html).slice(0, 6),
    // Una app de React o Vite publicada en otro lado puede quedar en blanco al copiarla.
    app: scripts.some((s) => /type\s*=\s*["']module["']/i.test(s) && /\bsrc\s*=\s*["'](?:https?:)?\/\//i.test(s))
      || /<div[^>]+id=["'](?:root|app|__next)["'][^>]*>\s*<\/div>/i.test(html),
    completa: /<body[\s>]/i.test(html),
  };
}
