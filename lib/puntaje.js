// Prioridad de cada lead: qué tan mala es su web (oportunidad) y si tiene clientes (valor).
const ANIO = new Date().getFullYear();
const PLATAFORMAS_VIEJAS = new Set(['Blogger', 'Google Sites', 'Weebly', 'Jimdo', 'Joomla', 'Flash']);

export function oportunidad(a) {
  if (a.estado_web === 'sin_web') return [95, ['No tiene web propia']];
  if (a.estado_web === 'red_social') return [90, ['Usa una red social o un link en lugar de una web propia']];
  if (a.estado_web === 'caida') return [90, ['La web no carga o devuelve error']];

  let puntos = 0;
  const motivos = [];
  if (!a.https) { puntos += 20; motivos.push('No usa HTTPS: el navegador la marca como sitio no seguro'); }
  else if (a.ssl_ok === 0) { puntos += 20; motivos.push('El certificado de seguridad está vencido o es inválido'); }

  if (!a.viewport) { puntos += 25; motivos.push('No está adaptada a celulares'); }

  if (a.psi_movil != null && a.psi_movil < 50) { puntos += 15; motivos.push(`Carga lenta en celular (PageSpeed ${a.psi_movil}/100)`); }
  else if ((a.tiempo_carga || 0) > 4) { puntos += 10; motivos.push(`Tarda ${a.tiempo_carga.toFixed(1)} s en responder`); }

  if (a.copyright_anio && a.copyright_anio <= ANIO - 3) { puntos += 10; motivos.push(`El pie de página dice ${a.copyright_anio}: parece abandonada`); }
  if (PLATAFORMAS_VIEJAS.has(a.plataforma) || a.tecnologia_vieja) { puntos += 10; motivos.push('Hecha con tecnología o plataforma desactualizada'); }
  if (a.placeholder) { puntos += 15; motivos.push("Tiene textos de relleno o secciones 'en construcción'"); }
  if (!a.whatsapp_web && !a.tiene_form) { puntos += 10; motivos.push('No tiene botón de WhatsApp ni formulario de contacto'); }
  if (!a.meta_desc) { puntos += 5; motivos.push('Sin descripción para Google (se ve mal en los resultados)'); }
  return [Math.min(puntos, 100), motivos];
}

export function valor(rating, resenas) {
  const n = resenas || 0;
  let puntos = 25 * Math.log10(n + 1);
  if (rating && rating >= 4.5 && n >= 10) puntos += 10;
  return Math.round(Math.max(0, Math.min(100, puntos)));
}

export const prioridad = (op, val) => Math.round(0.65 * op + 0.35 * val);
