// Colores: conversiones, contraste y el cambio de la paleta de una demo al color de la marca de cada negocio.
// Lo usan la demo (d/index.html y lib/demo.js), el panel y la auditoría (el color de marca que se ve en su web).

const limitar = (x, min, max) => Math.min(max, Math.max(min, x));

export function hexARgb(hex) {
  let h = String(hex || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3,4}$/i.test(h)) h = [...h].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
export const rgbAHex = (rgb) => `#${rgb.map((x) => Math.round(limitar(x, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
export const hexNormal = (hex) => { const rgb = hexARgb(hex); return rgb ? rgbAHex(rgb) : null; };

// h de 0 a 360; s y l de 0 a 1.
export function rgbAHsl([r, g, b]) {
  [r, g, b] = [r / 255, g / 255, b / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: limitar(s, 0, 1), l };
}
export function hslARgb({ h, s, l }) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => (v + m) * 255);
}
const lineal = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminancia = ([r, g, b]) => 0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b);
export function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
const distanciaTono = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

// Un color que sirve como marca: con tono (no gris, blanco ni negro).
export function conTono(hex) {
  const rgb = hexARgb(hex);
  if (!rgb) return false;
  const { s, l } = rgbAHsl(rgb);
  return s >= 0.25 && l > 0.12 && l < 0.85;
}

const BLANCO = [255, 255, 255];
const NEGRO = [0, 0, 0];

// Cómo pasar la paleta de una demo (base: su color principal) a la marca de un negocio. Devuelve una función que recibe
// un color [r, g, b] y da el nuevo, o null si ese color no cambia. Cambian el principal y sus tonos parecidos (más claros
// o más oscuros, del mismo matiz); los grises, el blanco, el negro y los otros colores de la plantilla quedan igual.
// El principal nuevo mantiene el contraste que tenía con el texto que lleva encima (blanco u oscuro).
export function paleta(base, marca) {
  const rgbBase = hexARgb(base);
  const rgbMarca = hexARgb(marca);
  if (!rgbBase || !rgbMarca) return null;
  const B = rgbAHsl(rgbBase);
  const M = rgbAHsl(rgbMarca);
  if (M.s < 0.1 && M.l > 0.85) return null; // el blanco no es un color de marca
  const blanco = contraste(rgbBase, BLANCO);
  const negro = contraste(rgbBase, NEGRO);
  const sobreOscuro = blanco >= negro;
  const minimo = Math.min(4.5, Math.max(blanco, negro));
  const nueva = { ...M };
  for (let i = 0; i < 60 && contraste(hslARgb(nueva), sobreOscuro ? BLANCO : NEGRO) < minimo; i++) {
    nueva.l = limitar(nueva.l + (sobreOscuro ? -0.015 : 0.015), 0, 1);
  }
  const saturacion = B.s ? limitar(nueva.s / B.s, 0.2, 1.8) : 1;
  return (rgb) => {
    const c = rgbAHsl(rgb);
    if (distanciaTono(c.h, B.h) < 3 && Math.abs(c.s - B.s) < 0.04 && Math.abs(c.l - B.l) < 0.03) return hslARgb(nueva);
    if (B.s < 0.12 || c.s < 0.12 || c.l < 0.04 || c.l > 0.97 || distanciaTono(c.h, B.h) > 30) return null;
    const peso = Math.max(0, 1 - Math.abs(c.l - B.l) * 1.6);
    return hslARgb({
      h: (c.h + nueva.h - B.h + 360) % 360,
      s: limitar(c.s * saturacion, 0, 1),
      l: limitar(c.l + (nueva.l - B.l) * peso, 0.02, 0.98),
    });
  };
}

export function cambiarColor(hex, base, marca) {
  const cambio = paleta(base, marca);
  const rgb = hexARgb(hex);
  const nuevo = cambio && rgb && cambio(rgb);
  return nuevo ? rgbAHex(nuevo) : hex;
}

// Colores escritos en el código (CSS, atributos o scripts). No toma links a anclas (#abc), entidades (&#123;) ni url(#id).
export const RE_HEX = /(?<!&|\w|url\(\s*|(?:href|for|xlink:href|aria-controls|data-target|data-bs-target)\s*=\s*["']?)#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi;
export const RE_RGB = /\b(rgba?)\(\s*(\d{1,3})(\s*,\s*|\s+)(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})(\s*[,/][^)]*)?\)/gi;

// Cambia todos los colores de un código según la paleta (base → marca).
export function recolorear(texto, base, marca) {
  const cambio = paleta(base, marca);
  if (!cambio) return texto;
  return texto
    .replace(RE_HEX, (todo, hex) => {
      const rgb = hexARgb(hex);
      const nuevo = rgb && cambio(rgb);
      if (!nuevo) return todo;
      const alfa = hex.length === 8 ? hex.slice(6) : hex.length === 4 ? hex[3] + hex[3] : '';
      return rgbAHex(nuevo) + alfa;
    })
    .replace(RE_RGB, (todo, fn, r, sep, g, b, alfa = '') => {
      const nuevo = cambio([r, g, b].map(Number));
      if (!nuevo) return todo;
      const [x, y, z] = nuevo.map(Math.round);
      const s = sep.includes(',') ? ', ' : ' ';
      return `${fn}(${x}${s}${y}${s}${z}${alfa})`;
    });
}

// Los colores con tono de un código, de más a menos usado (para sugerir el principal de una plantilla).
export function coloresDe(texto) {
  const cuentas = new Map();
  const sumar = (rgb, peso = 1) => {
    const hex = rgbAHex(rgb);
    if (conTono(hex)) cuentas.set(hex, (cuentas.get(hex) || 0) + peso);
  };
  for (const m of texto.matchAll(RE_HEX)) { const rgb = hexARgb(m[1]); if (rgb) sumar(rgb); }
  for (const m of texto.matchAll(RE_RGB)) sumar([m[2], m[4], m[5]].map(Number));
  // Una variable con nombre de color principal pesa más que cualquier otro uso.
  const variable = /--[\w-]*(?:primar|marca|brand|accent|acento|principal)[\w-]*\s*:\s*(#[0-9a-f]{3,8}\b)/i.exec(texto);
  if (variable) { const rgb = hexARgb(variable[1]); if (rgb) sumar(rgb, 1000); }
  return [...cuentas].sort((a, b) => b[1] - a[1]).map(([hex]) => hex);
}
