import { NEGOCIO, TURNOS, CARTA, TAGS, DESTACADOS, MOMENTOS, EVENTOS, RESENAS, DESTACAN, PROPUESTAS, FOTOS } from './datos.js';

/* ================= Utilidades ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const pesos = (n) => '$ ' + Math.round(n).toLocaleString('es-AR');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const normal = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const ico = (id, extra = '') => `<svg ${extra}><use href="#i-${id}"/></svg>`;
const linkWA = (texto) => `https://wa.me/${NEGOCIO.whatsapp}?text=${encodeURIComponent(texto)}`;
const abrirWA = (texto) => window.open(linkWA(texto), '_blank', 'noopener');
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// Hora de Buenos Aires, esté donde esté quien mira.
function ahoraAR() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const y = +p.year, m = +p.month, d = +p.day, h = +p.hour, min = +p.minute;
  return { y, m, d, h, min, total: h * 60 + min, iso: `${p.year}-${p.month}-${p.day}`, dow: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}
const isoAFecha = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const fechaAIso = (f) => f.toISOString().slice(0, 10);
const fechaLarga = (iso) => { const f = isoAFecha(iso); return `${DIAS[f.getUTCDay()]} ${f.getUTCDate()} de ${MESES[f.getUTCMonth()]}`; };
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const minus = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const aMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const aHora = (min) => { const m = ((min % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

/* ================= Índice de la carta ================= */
const PRODUCTOS = new Map();
CARTA.forEach((r) => r.items.forEach((i) => PRODUCTOS.set(i.id, { ...i, rubro: r.id, esPizza: !!r.pizzas })));
const PIZZAS = CARTA.find((r) => r.pizzas).items;
const precioDe = (id, variante) => { const p = PRODUCTOS.get(id); if (!p) return 0; return p.esPizza ? p[variante || 'grande'] : p.precio; };
const nombreDe = (id) => { const p = PRODUCTOS.get(id); return p ? (p.esPizza ? `Pizza ${p.nombre.charAt(0).toLowerCase()}${p.nombre.slice(1)}` : p.nombre) : id; };
const tagsHtml = (tags = []) => tags.map((t) => TAGS[t] ? `<span class="tag ${TAGS[t].clase}" title="${TAGS[t].nombre}">${ico(TAGS[t].icono)}${TAGS[t].nombre}</span>` : '').join('');

/* ================= Enlaces de WhatsApp ================= */
function prepararWA(raiz = document) {
  $$('[data-wa]', raiz).forEach((a) => { a.href = linkWA(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener'; });
}

/* ================= Abierto / cerrado ================= */
function estadoLocal() {
  const a = ahoraAR();
  const abierto = a.total >= NEGOCIO.abre || a.total < NEGOCIO.cierra;
  let faltan;
  if (abierto) faltan = (a.total >= NEGOCIO.abre ? 1440 - a.total + NEGOCIO.cierra : NEGOCIO.cierra - a.total);
  else faltan = NEGOCIO.abre - a.total;
  const fh = Math.floor(faltan / 60), fm = faltan % 60;
  const cuanto = fh ? `${fh} h${fm ? ` ${fm} min` : ''}` : `${fm} min`;
  return { ...a, abierto, cuanto };
}

function pintarEstado() {
  const e = estadoLocal();
  $$('[data-estado]').forEach((el) => {
    el.classList.toggle('cerrado', !e.abierto);
    $('span', el).textContent = e.abierto ? 'Abierto · hasta las 2' : 'Cerrado · abre 8:30';
  });
  $$('[data-estado-texto]').forEach((el) => { el.textContent = e.abierto ? `Abierto ahora · cerramos a las 2` : `Cerrado ahora · abrimos a las 8:30`; });
  const t = $('[data-tarjeta-estado]');
  if (t) {
    t.classList.toggle('cerrado', !e.abierto);
    $('[data-estado-grande]', t).textContent = e.abierto ? 'Abierto' : 'Cerrado';
    $('[data-estado-detalle]', t).textContent = e.abierto
      ? `Cerramos a las 2 de la mañana, dentro de ${e.cuanto}. El horno está prendido.`
      : `Abrimos a las 8:30 con el desayuno, en ${e.cuanto}.`;
    const r = $('[data-reloj]', t);
    r.innerHTML = Array.from({ length: 24 }, (_, h) => {
      const abre = h >= 8 || h < 2;
      return `<b class="${abre ? 'abre' : ''} ${h === e.h ? 'ahora' : ''}" title="${h} h"></b>`;
    }).join('');
  }
  // Qué conviene en este momento
  const m = e.total;
  let turno = 'desayuno';
  if (!e.abierto) turno = 'desayuno';
  else if (m >= 720 && m < 960) turno = 'almuerzo';
  else if (m >= 960 && m < 1200) turno = 'merienda';
  else if (m >= 1200 && m < 1410) turno = 'cena';
  else if (m >= 1410 || m < 120) turno = 'trasnoche';
  const mo = MOMENTOS.find((x) => x.turno === turno);
  const tt = $('[data-turno-tarjeta]');
  if (tt && mo) {
    $('[data-turno-titulo]', tt).textContent = `${mo.titulo}: ${nombreDe(mo.items[0]).toLowerCase()}`;
    $('.rotulo', tt).textContent = e.abierto ? 'Para este momento' : 'Cuando abramos';
    $('[data-turno-texto]', tt).textContent = mo.items.slice(1).map((id) => `${nombreDe(id)} ${pesos(precioDe(id))}`).join(' · ');
    $('[data-turno-titulo]', tt).style.textTransform = 'none';
  }
  $$('.momento').forEach((el) => el.classList.toggle('ahora', e.abierto && el.dataset.turno === turno));
}

/* ================= Router ================= */
const VISTAS = $$('[data-vista]').map((v) => v.dataset.vista);
let vistaActual = null;

function leerRuta() {
  const h = location.hash;
  if (!h.startsWith('#/')) return null;
  const [ruta, qs] = h.slice(2).split('?');
  const nombre = ruta.split('/')[0] || 'inicio';
  return { nombre: VISTAS.includes(nombre) ? nombre : 'inicio', params: new URLSearchParams(qs || '') };
}

function irA(ruta) {
  if (!ruta) { if (!vistaActual) ruta = { nombre: 'inicio', params: new URLSearchParams() }; else return; }
  const cambia = ruta.nombre !== vistaActual;
  $$('[data-vista]').forEach((v) => { v.hidden = v.dataset.vista !== ruta.nombre; });
  const vista = $(`[data-vista="${ruta.nombre}"]`);
  document.title = vista.dataset.titulo || document.title;
  $$('.nav a').forEach((a) => { if (a.dataset.ruta === ruta.nombre) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  vistaActual = ruta.nombre;
  cerrarMenu();
  if (cambia) window.scrollTo({ top: 0, behavior: 'instant' });
  $$('iframe[data-src]', vista).forEach((f) => { f.src = f.dataset.src; f.removeAttribute('data-src'); });
  observarRevelados(vista);
  ALENTRAR[ruta.nombre]?.(ruta.params);
  actualizarHeader();
}
const ALENTRAR = {};

/* ================= Header, menú y barra ================= */
const header = $('#header');
function actualizarHeader() {
  const enHero = vistaActual === 'inicio';
  const y = window.scrollY;
  const sobre = enHero && y < 30;
  header.classList.toggle('sobre-hero', sobre);
  header.classList.toggle('solido', !sobre);
  $('[data-barra-abajo]').classList.toggle('visible', !enHero || y > 420);
}
addEventListener('scroll', actualizarHeader, { passive: true });
addEventListener('resize', actualizarHeader);

const menu = $('#menu-movil');
menu.inert = true;
function abrirMenu() { menu.inert = false; menu.classList.add('abierto'); menu.setAttribute('aria-hidden', 'false'); $('[data-abrir-menu]').setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden'; }
function cerrarMenu() { if (!menu.classList.contains('abierto')) return; menu.inert = true; menu.classList.remove('abierto'); menu.setAttribute('aria-hidden', 'true'); $('[data-abrir-menu]').setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; }
$('[data-abrir-menu]').addEventListener('click', abrirMenu);
$('[data-cerrar-menu]').addEventListener('click', cerrarMenu);
$$('a', menu).forEach((a) => a.addEventListener('click', cerrarMenu));

/* ================= Revelado al hacer scroll ================= */
const obs = 'IntersectionObserver' in window && !reducido
  ? new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visto'); obs.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
  : null;
function observarRevelados(raiz) { $$('.revelar:not(.visto)', raiz).forEach((el) => obs ? obs.observe(el) : el.classList.add('visto')); }

/* ================= Brasas del hero ================= */
function brasas() {
  const c = $('#brasas');
  if (!c || reducido) return;
  const ctx = c.getContext('2d');
  let w, h, dpr, parts = [], visible = true, raf;
  const crear = (inicio) => ({
    x: Math.random() * w, y: inicio ? Math.random() * h : h + 10, r: (Math.random() * 1.8 + .6) * dpr,
    vy: (Math.random() * .7 + .35) * dpr, vx: (Math.random() - .5) * .35 * dpr, vida: Math.random() * .6 + .4, fase: Math.random() * 6.28,
  });
  function medir() {
    dpr = Math.min(devicePixelRatio || 1, 2); w = c.width = c.offsetWidth * dpr; h = c.height = c.offsetHeight * dpr;
    const n = Math.round(Math.min(70, c.offsetWidth / 18));
    parts = Array.from({ length: n }, () => crear(true));
  }
  function cuadro(t) {
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      p.y -= p.vy; p.x += p.vx + Math.sin(t / 900 + p.fase) * .25 * dpr;
      const alto = 1 - p.y / h;
      const a = Math.max(0, Math.min(1, (1 - alto * 1.25))) * p.vida * (0.6 + Math.sin(t / 120 + p.fase) * .4);
      if (p.y < -10 || a <= 0.01 && alto > .5) Object.assign(p, crear(false));
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
      g.addColorStop(0, `rgba(255,214,140,${a})`); g.addColorStop(.35, `rgba(255,140,50,${a * .6})`); g.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4, 0, 6.283); ctx.fill();
    }
    if (visible) raf = requestAnimationFrame(cuadro);
  }
  medir(); addEventListener('resize', medir);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; cancelAnimationFrame(raf); if (visible) raf = requestAnimationFrame(cuadro); }).observe(c);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; cancelAnimationFrame(raf); if (visible) raf = requestAnimationFrame(cuadro); });
  raf = requestAnimationFrame(cuadro);
}

/* ================= Carrito ================= */
let carrito = leer('sauza-carrito', []);
const totalCarrito = () => carrito.reduce((s, l) => s + l.precio * l.cant, 0);
const cuentaCarrito = () => carrito.reduce((s, l) => s + l.cant, 0);

function agregar(id, variante, extra) {
  let linea;
  if (extra) linea = extra; // mitad y mitad
  else {
    const p = PRODUCTOS.get(id);
    if (!p) return;
    const k = p.esPizza ? `${id}:${variante}` : id;
    linea = { k, id, nombre: nombreDe(id), detalle: p.esPizza ? (variante === 'chica' ? 'Chica' : 'Grande') : '', precio: precioDe(id, variante), cant: 1 };
  }
  const ya = carrito.find((l) => l.k === linea.k);
  if (ya) ya.cant += 1; else carrito.push(linea);
  cambioCarrito();
  avisar(`Sumaste ${minus(linea.nombre)}${linea.detalle && !extra ? ` (${linea.detalle.split(' ·')[0].toLowerCase()})` : ''}`);
  $$('.btn-carrito').forEach((b) => { b.classList.remove('salto'); void b.offsetWidth; b.classList.add('salto'); });
}
function cambiarCant(k, d) {
  const l = carrito.find((x) => x.k === k); if (!l) return;
  l.cant += d; if (l.cant <= 0) carrito = carrito.filter((x) => x !== l);
  cambioCarrito();
}
function cambioCarrito() {
  guardar('sauza-carrito', carrito);
  const n = cuentaCarrito();
  $$('[data-cuenta]').forEach((el) => { el.textContent = n; el.hidden = n === 0; });
  pintarCajon();
  if (vistaActual === 'pedido') pintarPedido();
}
const lineaHtml = (l) => `
  <div class="linea-pedido">
    <div><b>${esc(l.nombre)}</b>${l.detalle ? `<small>${esc(l.detalle)}</small>` : ''}<small>${pesos(l.precio)} c/u</small></div>
    <div style="display:grid;justify-items:end;gap:8px"><span class="precio">${pesos(l.precio * l.cant)}</span>
      <div class="cantidad"><button type="button" data-cant="-1" data-k="${esc(l.k)}" aria-label="Uno menos">${ico(l.cant === 1 ? 'x' : 'menos')}</button><output>${l.cant}</output><button type="button" data-cant="1" data-k="${esc(l.k)}" aria-label="Uno más">${ico('mas')}</button></div>
    </div>
  </div>`;
const vacioHtml = `<div class="vacio">${ico('bolsa')}<b>Todavía no sumaste nada</b><p>Mirá la carta y tocá el + en lo que quieras.</p><a class="btn btn-rojo btn-chico" href="#/carta" data-cerrar-carrito>Ver la carta</a></div>`;
function pintarCajon() {
  $('[data-cajon-lineas]').innerHTML = carrito.length ? carrito.map(lineaHtml).join('') : vacioHtml;
  $('[data-cajon-total]').textContent = pesos(totalCarrito());
  $('[data-cajon-pie]').hidden = !carrito.length;
}
const cajon = $('[data-cajon]'), velo = $('[data-velo]');
cajon.inert = true;
function abrirCarrito() { cajon.inert = false; cajon.classList.add('abierto'); velo.classList.add('visible'); cajon.setAttribute('aria-hidden', 'false'); ocultarAviso(); }
function cerrarCarrito() { cajon.inert = true; cajon.classList.remove('abierto'); velo.classList.remove('visible'); cajon.setAttribute('aria-hidden', 'true'); }
velo.addEventListener('click', () => { cerrarCarrito(); cerrarVisor(); });

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-agregar],[data-cant],[data-abrir-carrito],[data-cerrar-carrito]');
  if (!t) return;
  if (t.matches('[data-agregar]')) {
    agregar(t.dataset.agregar, t.dataset.variante);
    t.classList.add('hecho'); t.innerHTML = ico('check');
    setTimeout(() => { t.classList.remove('hecho'); t.innerHTML = ico('mas'); }, 1100);
  } else if (t.matches('[data-cant]')) cambiarCant(t.dataset.k, +t.dataset.cant);
  else if (t.matches('[data-abrir-carrito]')) abrirCarrito();
  else if (t.matches('[data-cerrar-carrito]')) cerrarCarrito();
});

let tAviso;
function avisar(txt, conBoton = true) {
  const t = $('[data-toast]');
  $('[data-toast-txt]', t).textContent = txt;
  $('button', t).hidden = !conBoton;
  t.classList.add('visible');
  clearTimeout(tAviso); tAviso = setTimeout(ocultarAviso, 3200);
}
function ocultarAviso() { $('[data-toast]').classList.remove('visible'); }

/* ================= Inicio ================= */
function pintarInicio() {
  // Lo más pedido
  $('[data-destacados]').innerHTML = DESTACADOS.map((d) => {
    const p = PRODUCTOS.get(d.id); const precio = p.esPizza ? p.grande : p.precio;
    const foto = d.foto
      ? `<div class="plato-foto"><img src="${d.foto}" alt="${esc(p.nombre)}" loading="lazy">${d.rotulo ? `<span class="tag tag-casa">${ico('sauce')}${esc(d.rotulo)}</span>` : ''}</div>`
      : `<div class="plato-tipo ${d.color || ''}"><b>${d.tipo}</b></div>`;
    return `<article class="plato revelar ${d.ancho ? 'ancho' : ''}">${foto}
      <div class="plato-cuerpo">
        <div style="display:flex;gap:6px;flex-wrap:wrap">${tagsHtml(p.tags.filter((t) => t !== 'c'))}</div>
        <h3>${esc(p.esPizza ? `Pizza de ${p.nombre.charAt(0).toLowerCase()}${p.nombre.slice(1)}` : p.nombre)}</h3>
        <p>${esc(d.texto || p.desc || '')}</p>
        <div class="plato-pie"><span class="precio">${pesos(precio)}${p.esPizza ? ' <small class="mini">grande</small>' : ''}</span>
        <button class="mas" type="button" data-agregar="${p.id}" data-variante="grande" aria-label="Sumar ${esc(p.nombre)} al pedido">${ico('mas')}</button></div>
      </div></article>`;
  }).join('');

  // Un día
  $('[data-dia]').innerHTML = MOMENTOS.map((m) => `
    <div class="momento revelar" data-turno="${m.turno}">
      <span class="punto"></span>
      <span class="hora">${m.hora}</span>
      <h3>${m.titulo}</h3>
      <ul>${m.items.map((id) => `<li><span>${esc(nombreDe(id))}</span><span>${pesos(precioDe(id))}</span></li>`).join('')}</ul>
    </div>`).join('');

  // Reseñas
  $('[data-citas]').innerHTML = RESENAS.map((r) => `
    <figure class="cita revelar"><blockquote>${esc(r.texto)}</blockquote>
      <figcaption><i>${esc(r.autor.charAt(0))}</i><span><b>${esc(r.autor)}</b><small>${esc(r.cuando)} · Google</small></span></figcaption></figure>`).join('');
  $('[data-destacan]').innerHTML = DESTACAN.map((d) => `<span class="chip" style="cursor:default">${esc(d)}</span>`).join('');

  armadorMitades();
}

/* ================= Mitad y mitad ================= */
// Ingredientes dibujados sobre la mitad. forma: c (círculo), t (tira), h (hoja), a (aro), m (mancha)
const ING = {
  muzza: { n: 5, f: 'c', col: 'hsl(95 45% 32%)', r: 6 },
  cebolla: { n: 9, f: 'a', col: 'hsl(48 60% 92%)', r: 13 },
  tomate: { n: 6, f: 'c', col: 'hsl(4 75% 50%)', r: 16 },
  ajo: { n: 10, f: 'c', col: 'hsl(48 40% 96%)', r: 3 },
  jamon: { n: 7, f: 'm', col: 'hsl(350 60% 78%)', r: 17 },
  morron: { n: 7, f: 't', col: 'hsl(2 78% 46%)', r: 26 },
  calabresa: { n: 8, f: 'c', col: 'hsl(358 55% 36%)', r: 12 },
  albahaca: { n: 6, f: 'h', col: 'hsl(120 50% 30%)', r: 12 },
  provolone: { n: 6, f: 'm', col: 'hsl(36 75% 58%)', r: 20 },
  azul: { n: 14, f: 'c', col: 'hsl(205 25% 62%)', r: 4 },
  caramelo: { n: 9, f: 't', col: 'hsl(28 60% 38%)', r: 20 },
  brie: { n: 6, f: 'm', col: 'hsl(48 50% 95%)', r: 18 },
  rucula: { n: 14, f: 'h', col: 'hsl(100 55% 30%)', r: 11 },
  crudo: { n: 6, f: 't', col: 'hsl(355 50% 52%)', r: 28 },
  cherry: { n: 7, f: 'c', col: 'hsl(2 82% 52%)', r: 8 },
  parmesano: { n: 16, f: 'c', col: 'hsl(48 50% 92%)', r: 2.5 },
  panceta: { n: 7, f: 't', col: 'hsl(8 55% 62%)', r: 24 },
  secos: { n: 9, f: 'm', col: 'hsl(355 65% 30%)', r: 8 },
  anchoa: { n: 6, f: 't', col: 'hsl(25 30% 30%)', r: 30 },
  verdeo: { n: 18, f: 'c', col: 'hsl(110 45% 40%)', r: 3 },
};
const RECETA = {
  'pz-muzza': ['muzza'], 'pz-fugazzeta': ['cebolla', 'muzza'], 'pz-napo': ['tomate', 'ajo'], 'pz-napo-jamon': ['jamon', 'tomate', 'ajo'],
  'pz-muzza-jamon': ['jamon', 'muzza'], 'pz-jamon-morron': ['jamon', 'morron'], 'pz-calabresa': ['calabresa'], 'pz-caprese': ['tomate', 'albahaca'],
  'pz-provolone': ['provolone'], 'pz-4quesos': ['provolone', 'azul', 'brie'], 'pz-azul': ['azul', 'caramelo'], 'pz-brie-cebolla': ['brie', 'caramelo'],
  'pz-brie-rucula': ['brie', 'rucula'], 'pz-crudo': ['crudo', 'rucula'], 'pz-rucula-cherry': ['rucula', 'cherry', 'parmesano'], 'pz-rucula-panceta': ['panceta', 'rucula'],
  'pz-tomates-secos': ['secos', 'rucula'], 'pz-acelga': ['rucula'], 'pz-anchoas': ['anchoa', 'tomate'],
};
const BASE = { 'pz-acelga': 'hsl(78 38% 62%)', 'pz-anchoas': 'hsl(10 65% 52%)', 'pz-napo': 'hsl(42 80% 74%)', 'pz-4quesos': 'hsl(46 80% 80%)' };

function azar(semilla) { let s = semilla % 2147483647 || 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function dibujarIngredientes(lado, pizzaId) {
  const g = $(`[data-toppings="${lado}"]`); if (!g) return;
  const rnd = azar([...pizzaId + lado].reduce((a, c) => a + c.charCodeAt(0) * 31, 0));
  let out = '';
  (RECETA[pizzaId] || []).forEach((ingId) => {
    const ing = ING[ingId];
    for (let i = 0; i < ing.n; i++) {
      // Punto al azar dentro de la media luna (radio 148)
      let x, y, k = 0;
      do { const ang = rnd() * Math.PI - Math.PI / 2; const rad = Math.sqrt(rnd()) * 140; x = 200 + Math.cos(ang) * rad * (lado === 'a' ? -1 : 1); y = 200 + Math.sin(ang) * rad; k++; } while (Math.abs(x - 200) < ing.r * .6 && k < 6);
      const rot = Math.round(rnd() * 180);
      const r = ing.r * (0.8 + rnd() * .4);
      if (ing.f === 'c') out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${ing.col}"/>`;
      else if (ing.f === 'a') out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="${ing.col}" stroke-width="3.2" opacity=".9"/>`;
      else if (ing.f === 't') out += `<rect x="${(x - r / 2).toFixed(1)}" y="${(y - 3.5).toFixed(1)}" width="${r.toFixed(1)}" height="7" rx="3.5" fill="${ing.col}" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
      else if (ing.f === 'h') out += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${r.toFixed(1)}" ry="${(r / 2.6).toFixed(1)}" fill="${ing.col}" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
      else out += `<path d="M${(x - r).toFixed(1)} ${y.toFixed(1)} q${(r * .3).toFixed(1)} ${(-r).toFixed(1)} ${r.toFixed(1)} ${(-r * .7).toFixed(1)} t${r.toFixed(1)} ${(r * .5).toFixed(1)} q${(-r * .2).toFixed(1)} ${(r * 1.1).toFixed(1)} ${(-r).toFixed(1)} ${(r * .9).toFixed(1)} z" fill="${ing.col}" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }
  });
  g.innerHTML = out;
  $(`[data-mitad="${lado}"]`).setAttribute('fill', BASE[pizzaId] || 'hsl(44 85% 78%)');
}

function armadorMitades() {
  const f = $('[data-armador]'); if (!f) return;
  // Gratinado: manchas tostadas y burbujas de queso, fijas
  const rq = azar(1094); let q = '';
  for (let i = 0; i < 70; i++) {
    const ang = rq() * 6.283, rad = Math.sqrt(rq()) * 150, x = 200 + Math.cos(ang) * rad, y = 200 + Math.sin(ang) * rad;
    const r = 3 + rq() * 9, tostada = rq() < .45;
    q += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${r.toFixed(1)}" ry="${(r * (.6 + rq() * .4)).toFixed(1)}" fill="${tostada ? 'hsl(32 70% 52% / .35)' : 'hsl(48 95% 90% / .55)'}"/>`;
  }
  $('[data-queso]').innerHTML = q;
  const opciones = PIZZAS.map((p) => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('');
  f.a.innerHTML = opciones; f.b.innerHTML = opciones;
  f.a.value = 'pz-crudo'; f.b.value = 'pz-4quesos';
  const actualizar = () => {
    const tam = f.tam.value;
    const pa = PRODUCTOS.get(f.a.value), pb = PRODUCTOS.get(f.b.value);
    $('[data-mitad-precio]').textContent = pesos(Math.max(pa[tam], pb[tam]));
    $('[data-etq="a"]').textContent = pa.nombre; $('[data-etq="b"]').textContent = pb.nombre;
    dibujarIngredientes('a', pa.id); dibujarIngredientes('b', pb.id);
  };
  f.addEventListener('change', actualizar);
  f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const tam = f.tam.value, pa = PRODUCTOS.get(f.a.value), pb = PRODUCTOS.get(f.b.value);
    if (pa.id === pb.id) { agregar(pa.id, tam); return; }
    const [x, y] = [pa, pb].sort((m, n) => m.id.localeCompare(n.id));
    agregar(null, null, {
      k: `mitad:${x.id}:${y.id}:${tam}`, id: 'mitad', nombre: `Pizza mitad ${minus(pa.nombre)} y mitad ${minus(pb.nombre)}`,
      detalle: tam === 'chica' ? 'Chica' : 'Grande', precio: Math.max(pa[tam], pb[tam]), cant: 1,
    });
  });
  actualizar();
}

/* ================= Agenda ================= */
const eventosFuturos = () => { const hoy = ahoraAR().iso; return EVENTOS.filter((e) => e.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha)); };
function eventoHtml(e, destacado) {
  const f = isoAFecha(e.fecha);
  return `<article class="evento revelar ${destacado ? 'destacado' : ''}">
    <span class="fecha-bloque"><b>${f.getUTCDate()}</b><small>${MESES[f.getUTCMonth()].slice(0, 3)}</small></span>
    <div>
      <h3>${esc(e.titulo)}${e.real ? '' : '<span class="ejemplo" title="Fecha de ejemplo para la demo">Ejemplo</span>'}</h3>
      <p class="mini" style="margin:0 0 8px">${esc(e.subtitulo)} · ${esc(e.texto)}</p>
      <div class="meta"><span>${ico('cal')}${capital(DIAS[f.getUTCDay()])}</span><span>${ico('reloj')}${e.desde.replace(':00', '')} a ${e.hasta.replace(':00', '')} h</span><span>${ico('pin')}${esc(e.lugar)}</span><span>${ico(e.tipo === 'festival' ? 'sol' : 'musica')}${esc(e.precio)}</span></div>
    </div>
    <div class="acciones">
      <button class="btn ${destacado ? 'btn-vidrio' : 'btn-borde'} btn-chico" type="button" data-ics-evento="${e.id}">${ico('cal')}Agendar</button>
      <a class="btn ${destacado ? 'btn-claro' : 'btn-rojo'} btn-chico" href="#/reservas?fecha=${e.fecha}">Reservar ese día</a>
    </div>
  </article>`;
}
function pintarEventos() {
  const futuros = eventosFuturos();
  $$('[data-eventos]').forEach((cont) => {
    const lim = cont.dataset.eventos;
    let lista = futuros;
    if (lim === 'todos') { const tipo = $('[data-filtro-agenda] [aria-pressed="true"]')?.dataset.tipo; if (tipo) lista = lista.filter((e) => e.tipo === tipo); }
    else lista = lista.slice(0, +lim);
    cont.innerHTML = lista.length ? lista.map((e, i) => eventoHtml(e, i === 0 && e.real)).join('') : '<p class="mini">No hay fechas cargadas por ahora. Seguinos en Instagram para enterarte.</p>';
    observarRevelados(cont);
  });
  const prox = futuros[0];
  const t = $('[data-proximo-evento]');
  if (t && prox) {
    const f = isoAFecha(prox.fecha);
    $('[data-ev-dia]', t).textContent = f.getUTCDate();
    $('[data-ev-mes]', t).textContent = MESES[f.getUTCMonth()].slice(0, 3);
    $('[data-ev-titulo]', t).textContent = prox.titulo;
    $('[data-ev-meta]', t).textContent = `${capital(DIAS[f.getUTCDay()])} · ${prox.desde.replace(':00', '')} a ${prox.hasta.replace(':00', '')} h · ${prox.precio}`;
  }
}
$('[data-filtro-agenda]').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-tipo]'); if (!b) return;
  $$('[data-filtro-agenda] [data-tipo]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  pintarEventos();
});

// Calendario (.ics)
function descargarIcs({ titulo, fecha, desde, hasta, lugar, detalle, archivo }) {
  const aUtc = (iso, hhmm, sumarDia) => {
    const [y, m, d] = iso.split('-').map(Number); const [h, mi] = hhmm.split(':').map(Number);
    const f = new Date(Date.UTC(y, m - 1, d + (sumarDia ? 1 : 0), h + 3, mi)); // Argentina = UTC-3
    return f.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  };
  const cruza = aMin(hasta) <= aMin(desde);
  const madrugada = aMin(desde) < 180;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sauzalito//Reservas//ES', 'BEGIN:VEVENT',
    `UID:${Date.now()}@sauzalito`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
    `DTSTART:${aUtc(fecha, desde, madrugada)}`, `DTEND:${aUtc(fecha, hasta, madrugada || cruza)}`,
    `SUMMARY:${titulo}`, `LOCATION:${lugar || 'Sauzalito, Primera Junta 1094, San Isidro'}`, `DESCRIPTION:${(detalle || '').replace(/\n/g, '\\n')}`,
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: archivo || 'sauzalito.ics' });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-ics-evento]'); if (!b) return;
  const e = EVENTOS.find((x) => x.id === b.dataset.icsEvento);
  descargarIcs({ titulo: `${e.titulo} · Sauzalito`, fecha: e.fecha, desde: e.desde, hasta: e.hasta, lugar: `${e.lugar}, Primera Junta 1094, San Isidro`, detalle: e.texto, archivo: `${e.id}.ics` });
  avisar('Listo: se bajó el evento para tu calendario', false);
});

/* ================= Carta ================= */
const filtros = new Set();
let busqueda = '';
function itemHtml(i, q) {
  const marcar = (s) => { if (!q) return esc(s); const n = normal(s); const k = n.indexOf(q); return k < 0 ? esc(s) : esc(s.slice(0, k)) + '<mark>' + esc(s.slice(k, k + q.length)) + '</mark>' + esc(s.slice(k + q.length)); };
  return `<div class="item"><div class="item-nombre">${marcar(i.nombre)} ${tagsHtml(i.tags)}</div>${i.desc ? `<p class="item-desc">${marcar(i.desc)}</p>` : ''}
    <div class="item-der"><span class="precio">${pesos(i.precio)}</span><button class="mas" type="button" data-agregar="${i.id}" aria-label="Sumar ${esc(i.nombre)}">${ico('mas')}</button></div></div>`;
}
function pintarCarta() {
  const q = normal(busqueda.trim());
  const pasa = (i) => (!q || normal(i.nombre + ' ' + (i.desc || '')).includes(q)) && [...filtros].every((t) => i.tags.includes(t));
  let total = 0;
  const html = CARTA.map((r) => {
    const items = r.items.filter(pasa); total += items.length;
    if (!items.length) return '';
    const cuerpo = r.pizzas
      ? `<table class="pizzas-tabla"><thead><tr><th>Gusto</th><th>Grande</th><th>Chica</th></tr></thead><tbody>${items.map((p) => `
          <tr><td><div class="item-nombre">${esc(p.nombre)} ${tagsHtml(p.tags)}</div>${p.desc ? `<p class="item-desc">${esc(p.desc)}</p>` : ''}</td>
          <td><span class="pz-precio"><span class="precio">${pesos(p.grande)}</span><button class="mas" type="button" data-agregar="${p.id}" data-variante="grande" aria-label="Sumar ${esc(p.nombre)} grande">${ico('mas')}</button></span></td>
          <td><span class="pz-precio"><span class="precio">${pesos(p.chica)}</span><button class="mas" type="button" data-agregar="${p.id}" data-variante="chica" aria-label="Sumar ${esc(p.nombre)} chica">${ico('mas')}</button></span></td></tr>`).join('')}</tbody></table>
         <p class="mini" style="margin-top:14px">¿Dos gustos? <a href="#/" data-ir-mitades>Armá tu pizza mitad y mitad</a>.</p>`
      : `<div class="items">${items.map((i) => itemHtml(i, q)).join('')}</div>`;
    return `<section class="rubro" id="r-${r.id}" data-rubro="${r.id}"><div class="rubro-cab"><h2>${esc(r.nombre)}</h2>${r.nota ? `<p>${esc(r.nota)}</p>` : ''}</div>${cuerpo}</section>`;
  }).join('');
  const destacados = !q && !filtros.size ? `<div class="destacados-carta">${DESTACADOS.filter((d) => d.foto).map((d) => {
    const p = PRODUCTOS.get(d.id);
    return `<article class="plato"><div class="plato-foto" style="aspect-ratio:16/10"><img src="${d.foto}" alt="${esc(p.nombre)}" loading="lazy"></div><div class="plato-cuerpo"><h3>${esc(nombreDe(p.id))}</h3><div class="plato-pie" style="padding-top:0"><span class="precio">${pesos(precioDe(p.id))}</span><button class="mas" type="button" data-agregar="${p.id}" data-variante="grande" aria-label="Sumar">${ico('mas')}</button></div></div></article>`;
  }).join('')}</div>` : '';
  $('[data-carta]').innerHTML = total ? destacados + html : `<div class="sin-resultados"><b>No encontramos “${esc(busqueda)}”</b>Probá con otra palabra o sacá los filtros.</div>`;
  $('[data-rubros]').innerHTML = CARTA.filter((r) => r.items.some(pasa)).map((r) => `<a href="#/carta" data-ir-rubro="${r.id}">${esc(r.nombre)}</a>`).join('');
  espiarRubros();
}
let espia;
function espiarRubros() {
  espia?.disconnect();
  espia = new IntersectionObserver((ents) => {
    ents.forEach((e) => {
      if (!e.isIntersecting) return;
      $$('[data-ir-rubro]').forEach((a) => a.classList.toggle('activo', a.dataset.irRubro === e.target.dataset.rubro));
      const act = $(`[data-ir-rubro="${e.target.dataset.rubro}"]`);
      act?.parentElement.scrollTo({ left: act.offsetLeft - 20, behavior: 'smooth' });
    });
  }, { rootMargin: '-35% 0px -60% 0px' });
  $$('[data-rubro]').forEach((s) => espia.observe(s));
}
$('[data-rubros]').addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-ir-rubro]'); if (!a) return;
  ev.preventDefault();
  $(`#r-${a.dataset.irRubro}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-ir-mitades]'); if (!a) return;
  ev.preventDefault(); location.hash = '#/';
  setTimeout(() => $('#mitad-y-mitad')?.scrollIntoView({ behavior: 'smooth' }), 80);
});
$('[data-buscar]').addEventListener('input', (ev) => { busqueda = ev.target.value; pintarCarta(); });
$('[data-filtros]').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-filtro]'); if (!b) return;
  const on = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', String(on));
  on ? filtros.add(b.dataset.filtro) : filtros.delete(b.dataset.filtro);
  pintarCarta();
});
ALENTRAR.carta = (params) => { if (params.get('q')) { busqueda = params.get('q'); $('[data-buscar]').value = busqueda; } pintarCarta(); };

/* ================= Pedido ================= */
const fPedido = $('[data-pedido-form]');
function horasPedido() {
  const a = ahoraAR();
  const desde = Math.ceil((a.total + 45) / 15) * 15;
  const opciones = [];
  const fin = a.total < NEGOCIO.cierra ? NEGOCIO.cierra - 30 : 1440 + NEGOCIO.cierra - 30;
  const ini = a.total < NEGOCIO.cierra ? desde : Math.max(desde, NEGOCIO.abre + 30);
  for (let m = Math.ceil(ini / 30) * 30; m <= fin; m += 30) opciones.push(aHora(m));
  return opciones;
}
function pintarPedido() {
  const lineas = $('[data-pedido-lineas]');
  lineas.innerHTML = carrito.length ? carrito.map(lineaHtml).join('') : vacioHtml;
  $('[data-subtotal]').textContent = pesos(totalCarrito());
  $('[data-total]').textContent = pesos(totalCarrito()) + (fPedido.entrega.value === 'envio' && carrito.length ? ' + envío' : '');
  $('[data-enviar-pedido]').disabled = !carrito.length;
}
fPedido.addEventListener('change', () => {
  const envio = fPedido.entrega.value === 'envio';
  $('[data-envio]').hidden = !envio; $('[data-fila-envio]').hidden = !envio;
  $('[data-programado]').hidden = fPedido.cuando.value !== 'programado';
  pintarPedido();
});
$('[data-enviar-pedido]').addEventListener('click', () => {
  const f = fPedido;
  const faltan = [];
  if (!f.nombre.value.trim()) faltan.push(f.nombre);
  if (f.telefono.value.replace(/\D/g, '').length < 8) faltan.push(f.telefono);
  if (f.entrega.value === 'envio' && !f.direccion.value.trim()) faltan.push(f.direccion);
  $$('.entrada.error', f).forEach((x) => x.classList.remove('error'));
  if (faltan.length) { faltan.forEach((x) => x.classList.add('error')); faltan[0].focus(); avisar('Completá los datos marcados para mandar el pedido', false); return; }
  const num = 'SZ-' + String(Math.floor(1000 + Math.random() * 9000));
  const txt = [
    `Hola Sauzalito! Quiero hacer un pedido 🍕`,
    `*Pedido ${num}*`, '',
    ...carrito.map((l) => `${l.cant} x ${l.nombre}${l.detalle ? ` (${l.detalle.split(' ·')[0].toLowerCase()})` : ''} — ${pesos(l.precio * l.cant)}`), '',
    `*Total: ${pesos(totalCarrito())}*${f.entrega.value === 'envio' ? ' + envío' : ''}`,
    f.entrega.value === 'envio' ? `Envío a: ${f.direccion.value.trim()}${f.piso.value ? `, ${f.piso.value}` : ''}, ${f.localidad.value}${f.referencia.value ? ` (${f.referencia.value})` : ''}` : 'Retiro en el local',
    `Para: ${f.cuando.value === 'programado' ? `las ${f.hora.value}` : 'lo antes posible'}`,
    `Pago: ${f.pago.value}`,
    `Nombre: ${f.nombre.value.trim()} · ${f.telefono.value.trim()}`,
    f.notas.value.trim() ? `Notas: ${f.notas.value.trim()}` : '',
  ].filter((x, i, arr) => x !== '' || arr[i - 1] !== '').join('\n').trim();
  abrirWA(txt);
  avisar(`Pedido ${num} listo para enviar por WhatsApp`, false);
});
ALENTRAR.pedido = () => {
  $('[data-pedido-cerrado]').hidden = estadoLocal().abierto;
  fPedido.hora.innerHTML = horasPedido().map((h) => `<option>${h}</option>`).join('') || '<option>Mañana desde las 9:15</option>';
  pintarPedido();
};

/* ================= Reservas ================= */
const R = { personas: 2, fecha: null, turno: null, hora: null, mesCal: null, paso: 0 };
const rv = $('[data-reserva]');
const diasConEvento = new Set(EVENTOS.map((e) => e.fecha));
function pintarCalendario() {
  const hoy = isoAFecha(ahoraAR().iso);
  const limite = new Date(hoy); limite.setUTCDate(limite.getUTCDate() + 60);
  if (!R.mesCal) R.mesCal = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), 1));
  const m = R.mesCal;
  const primero = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), 1));
  const offset = (primero.getUTCDay() + 6) % 7; // semana arranca en lunes
  const diasMes = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0)).getUTCDate();
  let celdas = '';
  for (let i = 0; i < offset; i++) celdas += '<span></span>';
  for (let d = 1; d <= diasMes; d++) {
    const f = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), d)); const iso = fechaAIso(f);
    const off = f < hoy || f > limite;
    const ev = diasConEvento.has(iso);
    celdas += `<button type="button" data-fecha-cal="${iso}" ${off ? 'disabled' : ''} class="${iso === fechaAIso(hoy) ? 'hoy' : ''} ${ev ? 'con-evento' : ''}" aria-pressed="${iso === R.fecha}" aria-label="${fechaLarga(iso)}${ev ? ', hay evento' : ''}">${d}</button>`;
  }
  const puedeAtras = m > new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), 1));
  const puedeAdelante = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1)) <= limite;
  $('[data-calendario]', rv).innerHTML = `
    <div class="cal-cab"><button class="icono-btn" type="button" data-mes="-1" ${puedeAtras ? '' : 'disabled'} aria-label="Mes anterior">${ico('izq')}</button><b>${MESES[m.getUTCMonth()]} ${m.getUTCFullYear()}</b><button class="icono-btn" type="button" data-mes="1" ${puedeAdelante ? '' : 'disabled'} aria-label="Mes siguiente">${ico('der')}</button></div>
    <div class="cal-dias">${['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map((d) => `<span>${d}</span>`).join('')}</div>
    <div class="cal-grilla">${celdas}</div>
    <div class="cal-leyenda"><span><i></i>Hay show o evento</span>${R.fecha && diasConEvento.has(R.fecha) ? `<span style="color:var(--rojo-700);font-weight:600">${esc(EVENTOS.find((e) => e.fecha === R.fecha).titulo)} ese día</span>` : ''}</div>`;
}
function horasTurno(turno) {
  const t = TURNOS.find((x) => x.id === turno);
  let ini = aMin(t.desde), fin = aMin(t.hasta); if (fin < ini) fin += 1440;
  if (turno === 'trasnoche') { ini = 1440; fin = 1440 + 60; }
  const out = []; for (let m = ini; m <= fin; m += 30) out.push(m);
  return out;
}
function pintarHoras() {
  const a = ahoraAR(); const esHoy = R.fecha === a.iso;
  $('[data-turnos]', rv).innerHTML = TURNOS.map((t) => `<button class="chip" type="button" data-turno="${t.id}" aria-pressed="${R.turno === t.id}">${ico(t.icono === 'estrella' ? 'luna' : t.icono)}${t.nombre}</button>`).join('');
  if (!R.turno) { $('[data-horas]', rv).innerHTML = ''; $('[data-horas-nota]', rv).textContent = 'Elegí el momento del día y te mostramos los horarios.'; return; }
  const horas = horasTurno(R.turno);
  $('[data-horas]', rv).innerHTML = horas.map((m) => {
    const pasado = esHoy && m <= a.total + 30 && !(a.total < NEGOCIO.cierra && m >= 1440);
    return `<button type="button" data-hora="${aHora(m)}" ${pasado ? 'disabled' : ''} aria-pressed="${R.hora === aHora(m)}">${aHora(m)}</button>`;
  }).join('');
  const ev = EVENTOS.find((e) => e.fecha === R.fecha);
  $('[data-horas-nota]', rv).textContent = R.turno === 'trasnoche' ? 'La trasnoche es pasada la medianoche: la reserva queda para la madrugada siguiente.'
    : ev ? `Ese día: ${ev.titulo} de ${ev.desde.replace(':00', '')} a ${ev.hasta.replace(':00', '')} h. Llegá temprano.` : '';
}
function pintarResumenReserva() {
  const sector = $('input[name="sector"]:checked', rv)?.value;
  const ocasion = $('input[name="ocasion"]:checked', rv)?.value;
  const filas = [
    ['Personas', `${R.personas} ${R.personas === 1 ? 'persona' : 'personas'}`],
    ['Día', R.fecha ? capital(fechaLarga(R.fecha)) : ''],
    ['Horario', R.hora ? `${R.hora} h · ${TURNOS.find((t) => t.id === R.turno).nombre}` : ''],
    ['Sector', R.paso >= 2 ? sector : ''],
    ['Ocasión', R.paso >= 2 ? (ocasion || 'Ninguna') : ''],
  ];
  $('[data-resumen-reserva]').innerHTML = filas.map(([k, v]) => `<div><dt>${k}</dt><dd class="${v ? '' : 'vacio-dato'}">${v ? esc(v) : 'A elegir'}</dd></div>`).join('');
  const nota = $('[data-personas-nota]', rv);
  nota.innerHTML = R.personas >= 15 ? `¿Son ${R.personas}? Para grupos grandes te conviene <a href="#/eventos">armar un evento</a>: te armamos la mesa y el menú.` : R.personas >= 9 ? 'Mesa grande: la armamos juntando mesas.' : '';
  // Botones siguiente
  const ok = [!!R.fecha, !!R.hora, true];
  $$('[data-paso]', rv).forEach((p) => { const b = $('[data-siguiente]', p); const i = +p.dataset.paso; if (b && ok[i] !== undefined) b.disabled = !ok[i]; });
  $$('[data-ir-paso]', rv).forEach((b) => {
    const i = +b.dataset.irPaso;
    const alcanzable = !R.fecha ? 0 : !R.hora ? 1 : 3;
    b.disabled = i > Math.max(alcanzable, R.paso);
    if (i === R.paso) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    b.classList.toggle('hecho', i < R.paso);
  });
}
function irPaso(n) {
  R.paso = n;
  $$('[data-paso]', rv).forEach((p) => { p.hidden = +p.dataset.paso !== n; });
  $('[data-pasos]', rv).hidden = n === 4;
  if (n === 1) pintarHoras();
  pintarResumenReserva();
  const top = rv.getBoundingClientRect().top + scrollY - 100;
  if (scrollY > top) scrollTo({ top, behavior: 'smooth' });
}
rv.addEventListener('click', (ev) => {
  const t = ev.target;
  const dia = t.closest('[data-fecha-cal]'); if (dia) { R.fecha = dia.dataset.fechaCal; R.hora = null; pintarCalendario(); pintarResumenReserva(); return; }
  const mes = t.closest('[data-mes]'); if (mes) { R.mesCal = new Date(Date.UTC(R.mesCal.getUTCFullYear(), R.mesCal.getUTCMonth() + +mes.dataset.mes, 1)); pintarCalendario(); return; }
  const tu = t.closest('[data-turno]'); if (tu) { R.turno = tu.dataset.turno; R.hora = null; pintarHoras(); pintarResumenReserva(); return; }
  const ho = t.closest('[data-hora]'); if (ho) { R.hora = ho.dataset.hora; pintarHoras(); pintarResumenReserva(); return; }
  if (t.closest('[data-siguiente]')) { irPaso(R.paso + 1); return; }
  if (t.closest('[data-anterior]')) { irPaso(R.paso - 1); return; }
  const ip = t.closest('[data-ir-paso]'); if (ip && !ip.disabled) { irPaso(+ip.dataset.irPaso); return; }
  const cont = t.closest('[data-contador] button'); if (cont) { R.personas = Math.max(1, Math.min(30, R.personas + (cont.matches('[data-mas]') ? 1 : -1))); $('[data-contador] output', rv).textContent = R.personas; pintarResumenReserva(); return; }
  if (t.closest('[data-reserva-ics]')) { descargarIcsReserva(); return; }
  if (t.closest('[data-reserva-wa]')) { abrirWA(textoReserva()); return; }
  if (t.closest('[data-reserva-nueva]')) { Object.assign(R, { fecha: null, turno: null, hora: null, paso: 0 }); $('form[data-paso="3"]', rv).reset(); pintarCalendario(); irPaso(0); }
});
rv.addEventListener('change', pintarResumenReserva);
function textoReserva() {
  const f = $('form[data-paso="3"]', rv);
  const sector = $('input[name="sector"]:checked', rv).value;
  const ocasion = $('input[name="ocasion"]:checked', rv).value;
  const extras = $$('input[name="extra"]:checked', rv).map((x) => x.value);
  const madrugada = R.turno === 'trasnoche';
  return [
    'Hola Sauzalito! Quiero reservar una mesa:',
    `📅 ${capital(fechaLarga(R.fecha))}${madrugada ? ' (trasnoche)' : ''} · ${R.hora} h`,
    `👥 ${R.personas} ${R.personas === 1 ? 'persona' : 'personas'}`,
    `📍 ${sector}`,
    ocasion ? `🎉 ${ocasion}` : '',
    ...extras,
    `A nombre de: ${f.nombre.value.trim()}`,
    `Celular: ${f.telefono.value.trim()}`,
    f.notas.value.trim() ? `Notas: ${f.notas.value.trim()}` : '',
  ].filter(Boolean).join('\n');
}
function descargarIcsReserva() {
  const fin = aHora(aMin(R.hora) + 120);
  descargarIcs({ titulo: `Reserva en Sauzalito (${R.personas} personas)`, fecha: R.fecha, desde: R.hora, hasta: fin, detalle: textoReserva(), archivo: 'reserva-sauzalito.ics' });
}
$('form[data-paso="3"]', rv).addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const faltan = [];
  if (!f.nombre.value.trim()) faltan.push(f.nombre);
  if (f.telefono.value.replace(/\D/g, '').length < 8) faltan.push(f.telefono);
  $$('.entrada.error', f).forEach((x) => x.classList.remove('error'));
  if (faltan.length) { faltan.forEach((x) => x.classList.add('error')); faltan[0].focus(); return; }
  const codigo = 'R-' + R.fecha.slice(5).replace('-', '') + '-' + String(Math.floor(100 + Math.random() * 900));
  $('[data-reserva-ok]', rv).innerHTML = `
    <div class="ticket">
      <div class="ticket-cab"><img src="img/logo.svg" alt=""><span class="rotulo sin-linea" style="color:#fff;margin:0 0 8px">Casi listo</span><h2>¡Te esperamos, ${esc(f.nombre.value.trim().split(' ')[0])}!</h2></div>
      <div class="ticket-corte"></div>
      <div class="ticket-cuerpo">
        <dl class="resumen-lista">
          <div><dt>Día</dt><dd>${capital(fechaLarga(R.fecha))}</dd></div>
          <div><dt>Hora</dt><dd>${R.hora} h</dd></div>
          <div><dt>Personas</dt><dd>${R.personas}</dd></div>
          <div><dt>Sector</dt><dd>${esc($('input[name="sector"]:checked', rv).value)}</dd></div>
        </dl>
        <div class="codigo">${codigo}</div>
        <p class="mini" style="text-align:center">Último paso: mandanos la reserva por WhatsApp y te confirmamos la mesa.</p>
        <div style="display:grid;gap:10px;margin-top:16px">
          <button class="btn btn-wa btn-ancho" type="button" data-reserva-wa>${ico('wa')}Confirmar por WhatsApp</button>
          <button class="btn btn-borde btn-ancho" type="button" data-reserva-ics>${ico('cal')}Agregar a mi calendario</button>
          <button class="btn btn-borde btn-ancho" type="button" data-reserva-nueva style="border:0">Hacer otra reserva</button>
        </div>
      </div>
    </div>`;
  irPaso(4);
  abrirWA(textoReserva());
});
ALENTRAR.reservas = (params) => {
  const fecha = params.get('fecha');
  if (fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) && fecha >= ahoraAR().iso) {
    R.fecha = fecha; R.hora = null; const f = isoAFecha(fecha); R.mesCal = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), 1));
    const ev = EVENTOS.find((e) => e.fecha === fecha);
    if (ev) R.turno = aMin(ev.desde) < 900 ? 'almuerzo' : 'cena';
  }
  pintarCalendario();
  irPaso(R.paso === 4 ? 4 : (fecha ? 0 : R.paso));
};

/* ================= Mesa grande ================= */
const fEvento = $('[data-evento-form]');
const porPersona = (p) => Math.round(p.calculo.reduce((s, [id, q]) => s + precioDe(id) * q, 0) / 500) * 500;
function pintarPropuestas() {
  $('[data-propuestas]').innerHTML = PROPUESTAS.map((p, i) => `
    <label class="propuesta"><input type="radio" name="propuesta" value="${p.id}" ${i === 0 ? 'checked' : ''}>
      <span class="rotulo sin-linea" style="margin:0">${esc(p.para)}</span>
      <h3>${esc(p.nombre)}</h3>
      <ul>${p.incluye.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="por-persona"><span class="mini">por persona</span><b>${pesos(porPersona(p))}</b></div>
    </label>`).join('');
}
function calcularEvento() {
  const n = +fEvento.personas.value;
  const p = PROPUESTAS.find((x) => x.id === fEvento.propuesta.value);
  const pp = porPersona(p);
  $('[data-e-personas]').textContent = n;
  $('[data-e-total]').textContent = pesos(pp * n);
  $('[data-e-detalle]').textContent = `${p.nombre} para ${n} personas · ${pesos(pp)} por persona`;
  $('[data-e-lineas]').innerHTML = p.calculo.map(([id, q]) => {
    const cant = Math.ceil(q * n);
    return `<div><dt>${cant} × ${esc(nombreDe(id))}</dt><dd>${pesos(cant * precioDe(id))}</dd></div>`;
  }).join('');
}
fEvento.addEventListener('input', calcularEvento);
$('[data-enviar-evento]').addEventListener('click', () => {
  const f = fEvento;
  const faltan = [];
  if (!f.nombre.value.trim()) faltan.push(f.nombre);
  if (f.telefono.value.replace(/\D/g, '').length < 8) faltan.push(f.telefono);
  if (!f.fecha.value) faltan.push(f.fecha);
  $$('.entrada.error', f).forEach((x) => x.classList.remove('error'));
  if (faltan.length) { faltan.forEach((x) => x.classList.add('error')); faltan[0].focus(); avisar('Completá fecha, nombre y celular', false); return; }
  const p = PROPUESTAS.find((x) => x.id === f.propuesta.value);
  const extras = $$('input[name="extra"]:checked', f).map((x) => x.value);
  abrirWA([
    'Hola Sauzalito! Quiero armar un evento:',
    `🎉 ${f.tipo.value} · ${f.personas.value} personas`,
    `📅 ${capital(fechaLarga(f.fecha.value))} · ${f.turno.value}`,
    `🍕 Propuesta: ${p.nombre} (estimado ${pesos(porPersona(p))} por persona, total ${pesos(porPersona(p) * f.personas.value)})`,
    extras.length ? `Extras: ${extras.join(', ')}` : '',
    `Nombre: ${f.nombre.value.trim()} · ${f.telefono.value.trim()}`,
    f.notas.value.trim() ? `Notas: ${f.notas.value.trim()}` : '',
  ].filter(Boolean).join('\n'));
});
ALENTRAR.eventos = () => {
  const min = isoAFecha(ahoraAR().iso); min.setUTCDate(min.getUTCDate() + 2);
  fEvento.fecha.min = fechaAIso(min);
  calcularEvento();
};

/* ================= El lugar: galería y visor ================= */
let visorI = 0;
function pintarGaleria() {
  $('[data-galeria]').innerHTML = FOTOS.map((f, i) => `<button type="button" data-foto="${i}" aria-label="Ver foto: ${esc(f.alt)}"><img src="${f.src}" alt="${esc(f.alt)}" loading="lazy"></button>`).join('');
}
const visor = $('[data-visor]');
visor.inert = true;
function abrirVisor(i) { visorI = (i + FOTOS.length) % FOTOS.length; $('[data-visor-img]').src = FOTOS[visorI].src; $('[data-visor-img]').alt = FOTOS[visorI].alt; $('[data-visor-txt]').textContent = `${FOTOS[visorI].alt} · ${visorI + 1} de ${FOTOS.length}`; visor.inert = false; visor.classList.add('abierto'); visor.setAttribute('aria-hidden', 'false'); $('.cerrar', visor).focus(); }
function cerrarVisor() { visor.inert = true; visor.classList.remove('abierto'); visor.setAttribute('aria-hidden', 'true'); }
document.addEventListener('click', (ev) => {
  const f = ev.target.closest('[data-foto]'); if (f) return abrirVisor(+f.dataset.foto);
  if (ev.target.closest('[data-cerrar-visor]')) return cerrarVisor();
  const p = ev.target.closest('[data-visor-paso]'); if (p) abrirVisor(visorI + +p.dataset.visorPaso);
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') { cerrarVisor(); cerrarCarrito(); cerrarMenu(); }
  if (visor.classList.contains('abierto') && ev.key === 'ArrowRight') abrirVisor(visorI + 1);
  if (visor.classList.contains('abierto') && ev.key === 'ArrowLeft') abrirVisor(visorI - 1);
});

/* ================= Regalos ================= */
const fRegalo = $('[data-regalo-form]');
const gc = $('[data-giftcard]');
function montoRegalo() { return fRegalo.monto.value === 'otro' ? Math.max(0, +$('#g-otro').value || 0) : +fRegalo.monto.value; }
const FRASES = {
  'pz-brie-cebolla': ['una pizza de brie y cebolla', 'pizzas de brie y cebolla'],
  provoleta: ['una provoleta', 'provoletas'],
  'papas-sauza': ['unas papas Sauza', 'porciones de papas Sauza'],
  panqueques: ['panqueques al horno de barro', 'porciones de panqueques'],
  limonada: ['una limonada', 'limonadas'],
  aperol: ['un Aperol spritz', 'Aperol spritz'],
  'emp-bondiola-frita': ['una empanada frita de bondiola', 'empanadas fritas de bondiola'],
};
const NUM = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis'];
function equivale(monto) {
  const opciones = ['pz-brie-cebolla', 'provoleta', 'limonada', 'limonada', 'papas-sauza', 'panqueques', 'aperol', 'emp-bondiola-frita'];
  let resto = monto; const elegidos = [];
  for (let vuelta = 0; vuelta < 4; vuelta++) for (const id of opciones) { const pr = precioDe(id); if (pr <= resto) { elegidos.push(id); resto -= pr; } }
  if (!elegidos.length) return '';
  const cuenta = elegidos.reduce((m, id) => m.set(id, (m.get(id) || 0) + 1), new Map());
  const partes = [...cuenta].map(([id, n]) => (n === 1 ? FRASES[id][0] : `${NUM[n] || n} ${FRASES[id][1]}`));
  return 'Alcanza, por ejemplo, para ' + partes.join(', ').replace(/, ([^,]*)$/, ' y $1') + '.';
}

function pintarRegalo() {
  const m = montoRegalo();
  $('[data-otro-monto]').hidden = fRegalo.monto.value !== 'otro';
  $('[data-gc-monto]').textContent = m ? pesos(m) : '$ —';
  $('[data-gc-para]').textContent = fRegalo.para.value.trim() ? `Para ${fRegalo.para.value.trim()}` : 'Para vos';
  $('[data-gc-msg]').textContent = (fRegalo.mensaje.value.trim() || 'Que lo disfrutes con una pizza a la leña.') + (fRegalo.de.value.trim() ? ` — ${fRegalo.de.value.trim()}` : '');
  gc.className = 'giftcard ' + fRegalo.diseno.value;
  $('[data-gc-equivale]').textContent = m ? equivale(m) : '';
}
fRegalo.addEventListener('input', pintarRegalo);
fRegalo.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const m = montoRegalo();
  if (m < 10000) { $('#g-otro').classList.add('error'); $('#g-otro').focus(); return; }
  abrirWA(['Hola Sauzalito! Quiero comprar una tarjeta de regalo 🎁', `Monto: ${pesos(m)}`, `Para: ${fRegalo.para.value.trim() || '—'}`, `De: ${fRegalo.de.value.trim() || '—'}`, fRegalo.mensaje.value.trim() ? `Mensaje: ${fRegalo.mensaje.value.trim()}` : '', `Diseño: ${{ '': 'Rojo', 'd-tinta': 'Noche', 'd-papel': 'Papel' }[fRegalo.diseno.value]}`].filter(Boolean).join('\n'));
});
if (!reducido) {
  gc.addEventListener('pointermove', (ev) => {
    const r = gc.getBoundingClientRect(); const x = (ev.clientX - r.left) / r.width - .5; const y = (ev.clientY - r.top) / r.height - .5;
    gc.style.setProperty('--ry', `${x * 14}deg`); gc.style.setProperty('--rx', `${-y * 10}deg`); gc.style.setProperty('--brillo', `${x * 120}%`);
  });
  gc.addEventListener('pointerleave', () => { gc.style.setProperty('--ry', '0deg'); gc.style.setProperty('--rx', '0deg'); gc.style.setProperty('--brillo', '-60%'); });
}

/* ================= Trabajá con nosotros ================= */
$('[data-equipo-form]').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const faltan = [];
  if (!f.nombre.value.trim()) faltan.push(f.nombre);
  if (f.telefono.value.replace(/\D/g, '').length < 8) faltan.push(f.telefono);
  $$('.entrada.error', f).forEach((x) => x.classList.remove('error'));
  if (faltan.length) { faltan.forEach((x) => x.classList.add('error')); faltan[0].focus(); return; }
  const puestos = $$('input[name="puesto"]:checked', f).map((x) => x.value);
  const disp = $$('input[name="disp"]:checked', f).map((x) => x.value);
  abrirWA(['Hola Sauzalito! Quiero sumarme al equipo.', `Nombre: ${f.nombre.value.trim()} · ${f.telefono.value.trim()}`, puestos.length ? `Puesto: ${puestos.join(', ')}` : '', disp.length ? `Disponibilidad: ${disp.join(', ')}` : '', f.zona.value.trim() ? `Vivo en: ${f.zona.value.trim()}` : '', `Experiencia: ${f.experiencia.value}`, f.cv.value.trim() ? `CV: ${f.cv.value.trim()}` : '', f.mensaje.value.trim() ? f.mensaje.value.trim() : ''].filter(Boolean).join('\n'));
});

/* ================= Contacto ================= */
function pintarHorarios() {
  const hoy = ahoraAR().dow;
  const orden = [1, 2, 3, 4, 5, 6, 0];
  $('[data-horarios]').innerHTML = orden.map((d) => `<tr class="${d === hoy ? 'hoy' : ''}"><td>${capital(DIAS[d])}${d === hoy ? ' · hoy' : ''}</td><td>8:30 a 2:00</td></tr>`).join('');
}

/* ================= Arranque ================= */
prepararWA();
pintarInicio();
pintarEventos();
pintarCarta();
pintarPropuestas();
pintarGaleria();
pintarHorarios();
pintarRegalo();
cambioCarrito();
pintarEstado();
setInterval(pintarEstado, 60_000);
brasas();
addEventListener('hashchange', () => irA(leerRuta()));
irA(leerRuta() || { nombre: 'inicio', params: new URLSearchParams() });
