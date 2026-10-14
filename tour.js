// Tutorial guiado: oscurece la página, ilumina una parte y explica qué es, paso por paso.
// Cada paso: { vista?, el?, titulo, texto, opcional? }. vista: pantalla a la que hay que ir antes (la abre irA).
// el: selector de lo que se ilumina (con varios separados por coma, el primero que se ve: el menú lateral o el de abajo en el
// celular); sin el (o si no está en pantalla) el globo aparece centrado.
// opcional: si el elemento no está, el paso se saltea.

let actual = null;
export const tourActivo = () => Boolean(actual);

const crear = (tag, clase, html = '') => Object.assign(document.createElement(tag), { className: clase, innerHTML: html });

export async function iniciarTour(pasos, { irA = async () => {}, alTerminar = () => {} } = {}) {
  if (actual) cerrar();
  // El velo son cuatro paneles oscuros alrededor del hueco (una sombra gigante no siempre se dibuja con zoom).
  const capa = crear('div', 'tour-capa', '<div></div><div></div><div></div><div></div>');
  const foco = crear('div', 'tour-foco');
  const globo = crear('div', 'tour-globo');
  Object.assign(globo, { tabIndex: -1 });
  globo.setAttribute('role', 'dialog');
  globo.setAttribute('aria-modal', 'true');
  globo.setAttribute('aria-labelledby', 'tour-titulo');
  document.body.append(capa, foco, globo);
  document.documentElement.classList.add('con-tour');
  actual = { pasos, i: -1, capa, foco, globo, irA, alTerminar, previo: document.activeElement, el: null };
  const reubicar = () => requestAnimationFrame(ubicar);
  actual.reubicar = reubicar;
  window.addEventListener('resize', reubicar);
  window.addEventListener('scroll', reubicar, true);
  document.addEventListener('keydown', teclas, true);
  globo.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tour-accion]');
    if (!b) return;
    const accion = b.dataset.tourAccion;
    if (accion === 'siguiente') ir(actual.i + 1, 1);
    else if (accion === 'anterior') ir(actual.i - 1, -1);
    else cerrar();
  });
  await ir(0, 1);
}

async function ir(i, sentido) {
  const t = actual;
  if (!t) return;
  if (i >= t.pasos.length) { cerrar(); return; }
  if (i < 0) return;
  const p = t.pasos[i];
  if (p.vista) await t.irA(p.vista);
  if (actual !== t) return;
  const el = buscar(p.el);
  if (p.el && !visible(el) && p.opcional) { await ir(i + sentido, sentido); return; }
  t.i = i;
  t.el = visible(el) ? el : null;
  const ultimo = i === t.pasos.length - 1;
  t.globo.innerHTML = `
    <p class="tour-progreso">${i + 1} de ${t.pasos.length}</p>
    <h2 id="tour-titulo">${p.titulo}</h2>
    <div class="tour-texto">${p.texto}</div>
    <div class="tour-botones">
      <button type="button" class="boton chico" data-tour-accion="salir">${ultimo ? 'Cerrar' : 'Salir'}</button>
      <span></span>
      ${i ? '<button type="button" class="boton chico" data-tour-accion="anterior">Anterior</button>' : ''}
      <button type="button" class="boton chico primario" data-tour-accion="siguiente">${ultimo ? 'Terminar' : 'Siguiente'}</button>
    </div>`;
  if (t.el) {
    // Se lleva el elemento a la vista dejando lugar para el globo debajo: los dos juntos, centrados.
    t.el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    const r = t.el.getBoundingClientRect();
    const alto = t.globo.getBoundingClientRect().height + 36;
    const arriba = r.height + alto <= innerHeight ? Math.max(12, (innerHeight - r.height - alto) / 2) : 12;
    window.scrollBy({ top: r.top - arriba, behavior: 'instant' });
  }
  ubicar();
  t.globo.querySelector('[data-tour-accion="siguiente"]').focus({ preventScroll: true });
}

// Se ve: tiene tamaño y no está escondido (el menú del celular, cerrado, queda fuera de la pantalla con visibility: hidden).
const visible = (el) => Boolean(el && el.getClientRects().length && el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden');
const buscar = (sel) => (sel ? [...document.querySelectorAll(sel)].find(visible) || null : null);

// Pone el foco sobre el elemento y el globo al lado, sin salirse de la pantalla.
function ubicar() {
  const t = actual;
  if (!t || t.i < 0) return;
  const { foco, globo } = t;
  const vw = document.documentElement.clientWidth;
  const vh = innerHeight;
  const m = 12;
  const g = globo.getBoundingClientRect();
  if (!t.el || !t.el.isConnected) {
    // Si la pantalla se volvió a dibujar, se busca de nuevo el elemento.
    const p = t.pasos[t.i];
    t.el = buscar(p.el);
  }
  if (!t.el) {
    foco.classList.add('centrado');
    Object.assign(foco.style, { top: `${vh / 2}px`, left: `${vw / 2}px`, width: '0px', height: '0px' });
    sombrear(t.capa, vw, vh, null);
    Object.assign(globo.style, { top: `${Math.max(m, (vh - g.height) / 2)}px`, left: `${Math.max(m, (vw - g.width) / 2)}px` });
    return;
  }
  foco.classList.remove('centrado');
  const r = t.el.getBoundingClientRect();
  const pad = 6;
  const top = Math.max(r.top - pad, 4);
  const bottom = Math.min(r.bottom + pad, vh - 4);
  const left = Math.max(r.left - pad, 4);
  const right = Math.min(r.right + pad, vw - 4);
  Object.assign(foco.style, { top: `${top}px`, left: `${left}px`, width: `${Math.max(right - left, 0)}px`, height: `${Math.max(bottom - top, 0)}px` });
  sombrear(t.capa, vw, vh, { top, bottom, left, right });
  let gy;
  let gx = Math.min(Math.max(left, m), vw - g.width - m);
  if (bottom + m + g.height <= vh - m) gy = bottom + m;
  else if (top - m - g.height >= m) gy = top - m - g.height;
  else if (right + m + g.width <= vw - m) { gx = right + m; gy = Math.min(Math.max(top, m), vh - g.height - m); }
  else if (left - m - g.width >= m) { gx = left - m - g.width; gy = Math.min(Math.max(top, m), vh - g.height - m); }
  else gy = (top + bottom) / 2 > vh / 2 ? m : vh - g.height - m; // pantallas chicas: arriba o abajo, donde no tape
  Object.assign(globo.style, { top: `${Math.max(gy, m)}px`, left: `${Math.max(gx, m)}px` });
}

// Arriba, abajo, izquierda y derecha del hueco; sin hueco, todo oscuro.
function sombrear(capa, vw, vh, h) {
  const px = (n) => `${Math.max(n, 0)}px`;
  const [a, b, c, d] = capa.children;
  const poner = (el, top, left, width, height) => Object.assign(el.style, { top: px(top), left: px(left), width: px(width), height: px(height) });
  if (!h) { poner(a, 0, 0, vw, vh); for (const el of [b, c, d]) poner(el, 0, 0, 0, 0); return; }
  poner(a, 0, 0, vw, h.top);
  poner(b, h.bottom, 0, vw, vh - h.bottom);
  poner(c, h.top, 0, h.left, h.bottom - h.top);
  poner(d, h.top, h.right, vw - h.right, h.bottom - h.top);
}

function teclas(e) {
  if (!actual) return;
  if (e.key === 'Escape') { e.preventDefault(); cerrar(); return; }
  if (e.target.closest?.('.tour-globo button') && (e.key === 'Enter' || e.key === ' ')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); ir(actual.i + 1, 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); ir(actual.i - 1, -1); }
  else if (e.key === 'Tab') {
    // El foco del teclado queda dentro del globo mientras dura el tutorial.
    const botones = [...actual.globo.querySelectorAll('button')];
    const i = botones.indexOf(document.activeElement);
    e.preventDefault();
    botones[(i + (e.shiftKey ? -1 : 1) + botones.length) % botones.length]?.focus();
  }
}

function cerrar() {
  const t = actual;
  if (!t) return;
  actual = null;
  window.removeEventListener('resize', t.reubicar);
  window.removeEventListener('scroll', t.reubicar, true);
  document.removeEventListener('keydown', teclas, true);
  t.capa.remove(); t.foco.remove(); t.globo.remove();
  document.documentElement.classList.remove('con-tour');
  t.previo?.focus?.({ preventScroll: true });
  t.alTerminar();
}
