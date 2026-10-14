// Auditoría de la web de un negocio. Sin dependencias: fetch + expresiones regulares.
import http from 'node:http';
import https from 'node:https';
import { conTono, hexNormal } from './colores.js';
import { oportunidad, prioridad, valor } from './puntaje.js';

export const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const MAX_BYTES = 1_500_000;

const DOMINIOS_SOCIALES = ['facebook.com', 'instagram.com', 'linktr.ee', 'wa.me', 'api.whatsapp.com', 'linkedin.com',
  'twitter.com', 'x.com', 'tiktok.com', 'youtube.com', 'business.site', 'g.page', 'maps.app.goo.gl', 'beacons.ai',
  'taplink', 'bio.link'];

const FIRMAS = [
  ['Wix', ['static.wixstatic.com', 'wix.com', '_wixcssimports']],
  ['Squarespace', ['squarespace.com', 'static1.squarespace']],
  ['Tiendanube', ['mitiendanube.com', 'tiendanube']],
  ['Shopify', ['cdn.shopify.com']],
  ['Webflow', ['webflow.com', 'w-webflow']],
  ['Blogger', ['blogger.com', 'blogspot.com']],
  ['Google Sites', ['sites.google.com']],
  ['Weebly', ['weebly.com', 'editmysite.com']],
  ['Jimdo', ['jimdo', 'jimcdn.com']],
  ['Joomla', ['/media/jui/', 'joomla']],
  ['GoDaddy Builder', ['img1.wsimg.com']],
  ['Hostinger Builder', ['zyrosite']],
  ['WordPress', ['wp-content', 'wp-includes']],
  ['Flash', ['.swf']],
];

const RE_COPYRIGHT = /(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–/]\s*)?((?:19|20)\d{2})/gi;
const RE_EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const RE_WA = /(?:wa\.me\/|api\.whatsapp\.com\/send\?phone=|whatsapp\.com\/send\?phone=)\+?(\d{8,15})/i;
const RE_PLACEHOLDER = /lorem ipsum|en construcci[oó]n|pr[oó]ximamente|sitio en mantenimiento|coming soon|under construction|site under maintenance/i;
const ERRORES_TLS = ['CERT', 'SSL', 'TLS', 'SELF_SIGNED', 'UNABLE_TO_VERIFY', 'ALTNAME'];
const RE_MEDICION = /googletagmanager\.com|google-analytics\.com|gtag\(|\bfbq\(|connect\.facebook\.net\/[^"']*fbevents|clarity\.ms|plausible\.io|static\.hotjar\.com/i;
// Links a sus perfiles (no los botones de compartir).
const REDES = [
  ['instagram', /^https?:\/\/([\w-]+\.)?instagram\.com\/(?!share|sharer)[\w.]+/i],
  ['facebook', /^https?:\/\/([\w-]+\.)?facebook\.com\/(?!sharer|share|dialog|plugins|tr\b)[\w.-]+/i],
  ['linkedin', /^https?:\/\/([\w-]+\.)?linkedin\.com\/(?:company|in|school)\//i],
  ['tiktok', /^https?:\/\/([\w-]+\.)?tiktok\.com\/@/i],
  ['youtube', /^https?:\/\/([\w-]+\.)?youtube\.com\/(?:@|c\/|channel\/|user\/)/i],
];

export function clasificar(web) {
  if (!web) return 'sin_web';
  let dominio = '';
  try { dominio = new URL(web.includes('//') ? web : `http://${web}`).hostname.toLowerCase(); } catch { return 'caida'; }
  return DOMINIOS_SOCIALES.some((d) => dominio.includes(d)) ? 'red_social' : 'ok';
}

export function decodificar(buffer, contentType, max = MAX_BYTES) {
  const bytes = new Uint8Array(buffer.slice(0, max));
  let charset = (/charset=([\w-]+)/i.exec(contentType || '') || [])[1];
  if (!charset) {
    const cabeza = new TextDecoder('latin1').decode(bytes.slice(0, 4000));
    charset = (/<meta[^>]+charset=["']?([\w-]+)/i.exec(cabeza) || [])[1];
  }
  const intentar = (cs) => { try { return new TextDecoder(cs || 'utf-8').decode(bytes); } catch { return null; } };
  let texto = intentar(charset) ?? intentar('utf-8');
  if (!charset && (texto.match(/\uFFFD/g) || []).length > 5) texto = intentar('windows-1252');
  return texto;
}

// Descarga sin validar el certificado (solo para sitios con SSL roto), siguiendo hasta 4 redirecciones.
function descargarInseguro(url, saltos = 0) {
  return new Promise((resolve, reject) => {
    const cliente = url.startsWith('https') ? https : http;
    const req = cliente.get(url, { headers: { 'User-Agent': UA }, rejectUnauthorized: false, timeout: 12000 }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && saltos < 4) {
        res.resume();
        resolve(descargarInseguro(new URL(res.headers.location, url).href, saltos + 1));
        return;
      }
      const partes = [];
      let total = 0;
      res.on('data', (c) => { total += c.length; if (total <= MAX_BYTES) partes.push(c); });
      res.on('end', () => resolve({ status: res.statusCode, url, contentType: res.headers['content-type'], buffer: Buffer.concat(partes) }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

async function descargar(url) {
  const inicio = Date.now();
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(12000) });
    const buffer = await r.arrayBuffer();
    return { status: r.status, url: r.url, contentType: r.headers.get('content-type'), buffer, ssl_ok: 1, segundos: (Date.now() - inicio) / 1000 };
  } catch (e) {
    const codigo = String(e?.cause?.code || e?.cause?.message || e?.message || '');
    if (ERRORES_TLS.some((t) => codigo.toUpperCase().includes(t))) {
      const r = await descargarInseguro(url);
      return { ...r, ssl_ok: 0, segundos: (Date.now() - inicio) / 1000 };
    }
    throw e;
  }
}

const sinEtiquetas = (html) => html.replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&copy;/g, '©').replace(/\s+/g, ' ').trim();

function metas(html) {
  const lista = [];
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const atributos = {};
    for (const a of m[0].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) atributos[a[1].toLowerCase()] = a[2] ?? a[3] ?? a[4];
    lista.push(atributos);
  }
  return lista;
}

export async function auditarHtml(web) {
  const estado = clasificar(web);
  if (estado !== 'ok') return { estado_web: estado, url_final: web };

  let url = web.includes('//') ? web : `https://${web}`;
  let r;
  try {
    r = await descargar(url);
  } catch {
    if (url.startsWith('https://')) {
      try { r = await descargar(`http://${url.slice(8)}`); } catch { return { estado_web: 'caida', url_final: url }; }
    } else return { estado_web: 'caida', url_final: url };
  }
  if (r.status >= 400) return { estado_web: 'caida', url_final: r.url, status_code: r.status };

  const html = decodificar(r.buffer, r.contentType);
  const min = html.toLowerCase();
  const limpio = html.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ');
  const textoCompleto = sinEtiquetas(limpio);
  const hrefs = [...limpio.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
  const listaMetas = metas(html);
  const meta = (nombre) => listaMetas.find((m) => (m.name || '').toLowerCase() === nombre || (m.property || '').toLowerCase() === nombre);

  const wa = (hrefs.map((h) => RE_WA.exec(h)).find(Boolean) || RE_WA.exec(html) || [])[1] || null;
  const emails = new Set(hrefs.filter((h) => h.toLowerCase().startsWith('mailto:')).map((h) => h.slice(7).split('?')[0]));
  for (const e of textoCompleto.match(RE_EMAIL) || []) if (!/\.(png|jpe?g|webp|svg|gif)$/i.test(e)) emails.add(e);
  const dominio = new URL(r.url).hostname.replace(/^www\./, '');
  const email = [...emails].sort((a, b) => (a.includes(dominio) ? 0 : 1) - (b.includes(dominio) ? 0 : 1) || a.length - b.length)[0] || null;

  const anios = [...html.matchAll(RE_COPYRIGHT)].map((m) => Number(m[1]));
  let plataforma = (FIRMAS.find(([, firmas]) => firmas.some((f) => min.includes(f))) || [])[0] || null;
  if (!plataforma && meta('generator')?.content) plataforma = meta('generator').content.split(/\s/)[0].slice(0, 30);

  const tecnologiaVieja = /jquery[.-]?1\.\d+/i.test(html) || /<(marquee|font|center|frameset)\b/i.test(html)
    || (html.match(/<table[^>]+width\s*=/gi) || []).length >= 2;

  const imgLogo = [...limpio.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]).find((t) => /logo/i.test(t));
  let logo = imgLogo ? (/src\s*=\s*["']([^"']+)["']/i.exec(imgLogo) || [])[1] : null;
  if (!logo) logo = (/<link[^>]+rel=["'][^"']*(?:apple-touch-icon|icon)[^"']*["'][^>]*href=["']([^"']+)["']/i.exec(html) || [])[1] || null;

  const titulo = sinEtiquetas((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '').slice(0, 200);
  const h1 = sinEtiquetas((/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(limpio) || [])[1] || '').slice(0, 200);

  // Para la IA: solo el contenido principal (sin menú ni pie) y los títulos de sección.
  const principal = limpio.replace(/<(nav|footer)\b[\s\S]*?<\/\1>/gi, ' ');
  const encabezados = [...new Set([...principal.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)]
    .map((m) => sinEtiquetas(m[1])).filter((t) => t && t.length < 90))].join(' | ').slice(0, 500);

  // Para el diagnóstico (lib/diagnostico.js): si mide visitas, si una página segura carga partes por http, cuánto texto
  // tiene y los links a sus redes (la ficha los muestra).
  const analytics = RE_MEDICION.test(html) ? 1 : 0;
  const mixto = r.url.startsWith('https://') && (/<(?:img|script|iframe|source|video|audio)\b[^>]+src\s*=\s*["']http:\/\//i.test(html)
    || /<link\b[^>]+rel=["']?stylesheet[^>]+href\s*=\s*["']http:\/\//i.test(html));
  const redes = {};
  for (const h of hrefs) {
    const [k] = REDES.find(([red, re]) => !redes[red] && re.test(h)) || [];
    if (k) redes[k] = h.split('#')[0].slice(0, 200);
  }

  const og = meta('og:image')?.content;
  return {
    estado_web: 'ok',
    url_final: r.url,
    status_code: r.status,
    https: r.url.startsWith('https://') ? 1 : 0,
    ssl_ok: r.ssl_ok,
    tiempo_carga: Math.round(r.segundos * 100) / 100,
    viewport: meta('viewport') ? 1 : 0,
    copyright_anio: anios.length ? Math.max(...anios) : null,
    plataforma,
    tecnologia_vieja: tecnologiaVieja ? 1 : 0,
    placeholder: RE_PLACEHOLDER.test(textoCompleto.slice(0, 20000)) ? 1 : 0,
    whatsapp_web: wa,
    email_web: email,
    tiene_form: /<form\b/i.test(limpio) ? 1 : 0,
    tiene_tel: hrefs.some((h) => h.toLowerCase().startsWith('tel:')) ? 1 : 0,
    meta_desc: meta('description')?.content?.trim() ? 1 : 0,
    analytics,
    contenido_mixto: mixto ? 1 : 0,
    palabras: textoCompleto.split(/\s+/).filter((w) => /\p{L}{2,}/u.test(w)).length,
    redes,
    titulo,
    h1,
    encabezados,
    texto: sinEtiquetas(principal).slice(0, 1500),
    og_image: og ? new URL(og, r.url).href : null,
    logo: logo ? new URL(logo, r.url).href : null,
    color_web: colorDeMarca(html, meta('theme-color')?.content || meta('msapplication-tilecolor')?.content),
  };
}

// Color de su marca, para la demo: el theme-color de la página o, si no tiene, el color con tono más usado en sus
// estilos (sin la paleta que WordPress trae de fábrica, que aparece en casi todas). Las hojas de estilo aparte no se bajan.
const PALETA_WORDPRESS = new Set(['#cf2e2e', '#ff6900', '#fcb900', '#7bdcb5', '#00d084', '#8ed1fc', '#0693e3', '#9b51e0', '#f78da7', '#abb8c3']);
function colorDeMarca(html, tema) {
  if (tema && conTono(tema)) return hexNormal(tema);
  const estilos = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi), ...html.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)]
    .map((m) => m[1]).join(';').replace(/--wp--preset--[\w-]+\s*:[^;}]*/g, '');
  const cuentas = new Map();
  for (const [hex] of estilos.matchAll(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi)) {
    const color = hexNormal(hex);
    if (color && conTono(color) && !PALETA_WORDPRESS.has(color)) cuentas.set(color, (cuentas.get(color) || 0) + 1);
  }
  const [mejor] = [...cuentas].sort((a, b) => b[1] - a[1]);
  return mejor && mejor[1] >= 2 ? mejor[0] : null;
}

// PageSpeed Insights: puntaje de rendimiento móvil y la captura del celular que genera Google.
export async function pagespeed(url, clave) {
  try {
    const params = new URLSearchParams({ url, strategy: 'mobile', category: 'performance', key: clave });
    const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${params}`, { signal: AbortSignal.timeout(50000) });
    const datos = (await r.json()).lighthouseResult;
    const score = datos?.categories?.performance?.score;
    return {
      psi_movil: score == null ? null : Math.round(score * 100),
      lcp_seg: datos?.audits?.['largest-contentful-paint']?.numericValue ? Math.round(datos.audits['largest-contentful-paint'].numericValue / 100) / 10 : null,
      captura: datos?.audits?.['final-screenshot']?.details?.data || null,
    };
  } catch {
    return {};
  }
}

export async function auditarLead(lead, { psi = false } = {}) {
  let a;
  try { a = await auditarHtml(lead.web); } catch { a = { estado_web: 'caida', url_final: lead.web }; }
  const clave = process.env.PAGESPEED_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
  if (psi && clave && a.estado_web === 'ok') Object.assign(a, await pagespeed(a.url_final, clave));
  const [op, motivos] = oportunidad(a);
  const val = valor(lead.rating, lead.resenas);
  return { ...a, motivos, score_oportunidad: op, score_valor: val, prioridad: prioridad(op, val), auditado: new Date().toISOString() };
}
