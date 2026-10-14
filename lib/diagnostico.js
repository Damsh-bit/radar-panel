// Diagnóstico de la web de un negocio, para venderle una nueva: qué le falla (con qué gravedad y por qué le importa al
// dueño), qué tiene bien y qué conviene ofrecerle (web desde cero, rediseño o rebranding). Sale de la auditoría
// (lib/auditar.js) y lo usa el panel. Las auditorías viejas no traen todos los datos: lo que no se midió no se marca.

const ANIO = new Date().getFullYear();
const PLATAFORMAS_VIEJAS = new Set(['Blogger', 'Google Sites', 'Weebly', 'Jimdo', 'Joomla', 'Flash']);
const TITULO_GENERICO = /^(home|inicio|index|untitled|sin t[ií]tulo|mi sitio|my site|welcome|bienvenid[oa]s?|p[aá]gina principal|default|just another)\b/i;
const coma = (n) => String(n).replace('.', ',');

export const GRAVEDAD = { alta: 'Grave', media: 'Importante', baja: 'Menor' };

export const NIVELES = {
  sin_web: { t: 'Sin web útil', x: 'No tiene web propia o la que tiene no funciona.' },
  grave: { t: 'Problemas graves', x: 'Tiene web, pero con fallas que le hacen perder consultas.' },
  mejorable: { t: 'Mejorable', x: 'Funciona, pero se ve descuidada o le cuesta aparecer en Google.' },
  bien: { t: 'En buen estado', x: 'Técnicamente está bien: la oportunidad está en el diseño y la marca.' },
};

// Qué trabajo le ofrecemos.
export const OFERTAS = {
  cero: { t: 'Web desde cero', x: 'No tiene web propia o la que tiene no sirve: hay que hacerla nueva.' },
  rediseno: { t: 'Rediseño', x: 'Tiene web, pero con fallas de base: conviene rehacerla.' },
  rebranding: { t: 'Rebranding', x: 'La web funciona: la propuesta es renovar su imagen (marca, diseño y textos).' },
};

// Lo que se ve mirando la web y que la revisión automática no detecta: se marca a mano en la ficha del negocio.
export const OBSERVACIONES = {
  diseno_viejo: 'Diseño anticuado',
  marca_debil: 'Logo o marca poco profesional',
  fotos: 'Fotos pobres, pocas o de banco',
  textos: 'Textos pobres, con errores o que no explican qué hace',
  sin_trabajos: 'No muestra trabajos, obras ni casos',
  sin_precios: 'No muestra precios ni cómo pedir presupuesto',
  sin_reservas: 'No tiene turnos ni reservas online',
  redes_mejor: 'Sus redes se ven mejor que su web',
  competencia: 'La competencia tiene una web mucho mejor',
  idiomas: 'Le serviría tenerla en otro idioma',
};

const ORDEN = { alta: 0, media: 1, baja: 2 };

export function diagnostico(a) {
  if (!a) return null;
  const problemas = [];
  const p = (id, g, t, x) => problemas.push({ id, g, t, x });
  if (a.estado_web === 'sin_web') {
    p('sin_web', 'alta', 'No tiene web propia', 'Quien lo busca en Google no encuentra dónde ver sus servicios ni cómo consultarle: esas consultas se las lleva la competencia.');
  } else if (a.estado_web === 'red_social') {
    p('red_social', 'alta', 'Usa una red social en lugar de una web', 'Depende de Instagram o Facebook: no aparece bien en Google, no puede ordenar sus servicios y transmite menos seriedad que una web propia.');
  } else if (a.estado_web === 'caida') {
    p('caida', 'alta', `La web no carga${a.status_code ? ` (error ${a.status_code})` : ''}`, 'Cada visita que llega se va sin ver nada: es como tener el local cerrado.');
  } else {
    if (!a.https) p('https', 'alta', 'No es segura (sin HTTPS)', 'Chrome la marca como "No seguro": mucha gente se va antes de leer nada y Google la muestra más abajo.');
    else if (a.ssl_ok === 0) p('ssl', 'alta', 'Certificado de seguridad vencido o inválido', 'El navegador muestra una advertencia antes de entrar: casi nadie sigue.');
    if (!a.viewport) p('celular', 'alta', 'No se adapta al celular', 'La mayoría entra desde el celular: tiene que hacer zoom para leer y se va.');
    if (a.placeholder) p('relleno', 'alta', 'Tiene textos de relleno o secciones "en construcción"', 'Se nota sin terminar y le resta confianza al negocio.');
    if (!a.whatsapp_web && !a.tiene_form) {
      p('contacto', a.tiene_tel ? 'media' : 'alta', 'Sin WhatsApp ni formulario de contacto', 'El que quiere consultar tiene que buscar el teléfono y llamar: muchos no lo hacen.');
    }
    if (a.psi_movil != null && a.psi_movil < 50) {
      p('lenta', a.psi_movil < 30 ? 'alta' : 'media', `Carga lenta en el celular (PageSpeed ${a.psi_movil}/100${a.lcp_seg ? `, ${coma(a.lcp_seg)} s` : ''})`, 'Cuanto más tarda, más gente se va antes de verla. Google también la baja en los resultados.');
    } else if ((a.tiempo_carga || 0) > 4) {
      p('lenta', 'media', `Tarda ${coma(a.tiempo_carga.toFixed(1))} s en responder`, 'Una web lenta pierde visitas antes de mostrarse.');
    }
    if (a.copyright_anio && a.copyright_anio <= ANIO - 3) p('abandonada', 'media', `Parece abandonada (el pie dice ${a.copyright_anio})`, 'Da la sensación de que el negocio no está activo o no cuida los detalles.');
    if (PLATAFORMAS_VIEJAS.has(a.plataforma) || a.tecnologia_vieja) {
      p('vieja', 'media', `Hecha con tecnología vieja${PLATAFORMAS_VIEJAS.has(a.plataforma) ? ` (${a.plataforma})` : ''}`, 'Se ve anticuada, es difícil de mantener y puede tener fallas de seguridad.');
    }
    if (a.contenido_mixto) p('mixto', 'media', 'Carga partes sin seguridad', 'Tiene imágenes o scripts por http: el navegador los bloquea o muestra el candado roto.');
    if (a.palabras != null && a.palabras < 150) p('poco_texto', 'media', `Muy poco contenido (${a.palabras} palabras)`, 'No explica bien qué hace ni le da a Google de qué agarrarse para mostrarla.');
    if (!a.meta_desc) p('descripcion', 'baja', 'Sin descripción para Google', 'En los resultados aparece un texto cualquiera en vez de lo que ofrece el negocio.');
    if ('titulo' in a && (!a.titulo || TITULO_GENERICO.test(a.titulo))) {
      p('titulo', 'baja', a.titulo ? `Título de página genérico ("${a.titulo.slice(0, 40)}")` : 'Sin título de página', 'En Google y en la pestaña del navegador no se lee el nombre ni el rubro.');
    }
    if ('h1' in a && !a.h1) p('h1', 'baja', 'Sin título principal en la página', 'A Google le cuesta entender de qué se trata la página.');
    if ('og_image' in a && !a.og_image) p('compartir', 'baja', 'Al compartirla no muestra imagen', 'Por WhatsApp o en redes sale un link sin foto ni título atractivo.');
    if (a.analytics === 0) p('medicion', 'baja', 'No mide sus visitas', 'Sin Google Analytics ni Meta Pixel no sabe cuánta gente entra ni si la web le trae clientes.');
  }
  problemas.sort((x, y) => ORDEN[x.g] - ORDEN[y.g]);

  const bien = [];
  if (a.estado_web === 'ok') {
    if (a.https && a.ssl_ok !== 0) bien.push('Es segura (HTTPS)');
    if (a.viewport) bien.push('Se adapta al celular');
    if (a.whatsapp_web) bien.push('Tiene WhatsApp');
    if (a.tiene_form) bien.push('Tiene formulario de contacto');
    if (a.psi_movil >= 80) bien.push(`Carga rápido (PageSpeed ${a.psi_movil})`);
    if (a.copyright_anio && a.copyright_anio >= ANIO - 1) bien.push('Está actualizada');
    if (a.meta_desc) bien.push('Tiene descripción para Google');
    if (a.analytics) bien.push('Mide sus visitas');
  }

  const graves = problemas.filter((x) => x.g === 'alta').length;
  const medias = problemas.filter((x) => x.g === 'media').length;
  const nivel = a.estado_web !== 'ok' ? 'sin_web' : graves ? 'grave' : medias || problemas.length > 1 ? 'mejorable' : 'bien';
  const oferta = nivel === 'sin_web' ? 'cero' : graves || medias ? 'rediseno' : 'rebranding';
  return { nivel, problemas, bien, oferta };
}
