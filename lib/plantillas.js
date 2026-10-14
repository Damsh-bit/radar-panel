// Mensajes sugeridos para contactar a un negocio, en la voz de cada país, con o sin el link de la demo que le armamos,
// y los textos base de las demos de antes. Los usa el panel (app.js): en la ficha se editan antes de mandarlos.
import { temaDe, vozDe, idiomaDe } from './config.js';
import { contenidoBase } from './temas.js';

// Frases cortas para el mensaje, en orden de impacto comercial: [comienzo del motivo, español, inglés].
// {cel} y {cels}: celular en Argentina y Latinoamérica, móvil en España.
const FRASES = [
  ['No está adaptada', 'no se adapta bien a {cels}', "it doesn't display well on phones"],
  ['En celular el contenido', 'en el {cel} el contenido se corre hacia los costados', 'on phones the content spills off the sides of the screen'],
  ['La web no carga', 'la web no está cargando', "the site isn't loading"],
  ['No tiene botón de WhatsApp', 'no tiene un botón de WhatsApp ni un formulario para recibir consultas', "there's no contact form or quick way to message you"],
  ['No usa HTTPS', "el navegador la muestra como 'sitio no seguro'", 'browsers flag it as "Not secure"'],
  ['El certificado', 'el certificado de seguridad está vencido y el navegador lo advierte', 'its security certificate has expired, so browsers show a warning'],
  ['Tiene textos de relleno', "tiene secciones 'en construcción' o textos de relleno", 'it still has placeholder text or "under construction" sections'],
  ['El pie de página dice', 'el pie de página tiene un año viejo y da sensación de abandonada', 'the footer shows an old year, so it looks abandoned'],
  ['Carga lenta', 'tarda mucho en cargar en el {cel}', 'it loads slowly on phones'],
  ['Tarda', 'tarda en cargar', 'it takes a while to load'],
  ['Hecha con tecnología', 'está hecha con tecnología desactualizada', "it's built on outdated technology"],
  ['Sin descripción', 'no tiene descripción para aparecer bien en Google', "it's missing the description Google shows in search results"],
];

export function frasesMensaje(motivos, cantidad = 2, voz = 'ar') {
  const movil = voz === 'esp';
  return FRASES.filter(([prefijo]) => motivos.some((m) => m.startsWith(prefijo)))
    .map(([, es, en]) => (voz === 'en' ? en : es.replace('{cels}', movil ? 'móviles' : 'celulares').replace('{cel}', movil ? 'móvil' : 'celular')))
    .slice(0, cantidad);
}

// 10839 → 10.839 (o 10,839 en inglés).
const miles = (n, sep = '.') => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep);

// Cada voz: cómo se arma el gancho, el WhatsApp, el email y los seguimientos, con la demo o sin ella todavía.
const VOCES = {
  ar: {
    marca: 'un estudio de diseño web',
    sinWeb: (n, r) => (r >= 5 ? `vi que ${n} tiene ${miles(r)} reseñas en Google pero no tiene web propia, ` : `vi que ${n} no tiene web propia, `)
      + 'así que quien te busca no encuentra dónde ver tus servicios ni cómo consultarte.',
    problemas: (n, f) => `revisé la web de ${n} y encontré ${f.length === 2 ? 'dos cosas que te pueden' : 'algo que te puede'} estar costando consultas: ${f.join(' y ')}.`,
    margen: (n) => `revisé la web de ${n} y vi margen para que te genere más consultas.`,
    whatsapp: (firma, marca, g) => `Hola, soy ${firma}, de ${marca}. ${g} Te armé una propuesta de cómo podría verse: {DEMO_URL} ¿Te interesa que la charlemos?`,
    whatsappSinDemo: (firma, marca, g) => `Hola, soy ${firma}, de ${marca}. ${g} ¿Te interesa que te muestre cómo podría quedar?`,
    asunto: (n) => `Una propuesta para la web de ${n}`,
    email: (firma, marca, g, fw) => `Hola, ¿cómo estás?\n\nSoy ${firma}, de ${marca}. ${g}\n\nPara que no quede en abstracto, preparé una versión de muestra: {DEMO_URL}\n\nSi te sirve, lo vemos en una llamada de 15 minutos.\n\nSaludos,\n${firma}${fw}\n\nSi no te interesa, respondeme 'no' y no te vuelvo a escribir.`,
    emailSinDemo: (firma, marca, g, fw) => `Hola, ¿cómo estás?\n\nSoy ${firma}, de ${marca}. ${g}\n\nSi te interesa, te preparo una propuesta de cómo podría quedar y la vemos en una llamada de 15 minutos.\n\nSaludos,\n${firma}${fw}\n\nSi no te interesa, respondeme 'no' y no te vuelvo a escribir.`,
    seguimiento: [
      (n, d) => `Hola, te escribí hace unos días con una propuesta para la web de ${n}: ${d} ¿Llegaste a verla? Si te sirve, lo charlamos 15 minutos esta semana.`,
      (n, d, f) => `Te escribo por última vez sobre esto: la demo de ${n} queda en ${d} por si en algún momento querés retomarlo. Si preferís que no te escriba más, avisame y listo. Saludos, ${f}.`,
    ],
    seguimientoSinDemo: [
      (n) => `Hola, te escribí hace unos días por la web de ${n}. ¿Llegaste a verlo? Si te sirve, lo charlamos 15 minutos esta semana.`,
      (n, d, f) => `Te escribo por última vez sobre esto: si en algún momento querés renovar la web de ${n}, avisame. Si preferís que no te escriba más, decime y listo. Saludos, ${f}.`,
    ],
  },
  esp: {
    marca: 'un estudio de diseño web',
    sinWeb: (n, r) => (r >= 5 ? `he visto que ${n} tiene ${miles(r)} reseñas en Google pero no tiene web propia, ` : `he visto que ${n} no tiene web propia, `)
      + 'así que quien te busca no encuentra dónde ver tus servicios ni cómo contactarte.',
    problemas: (n, f) => `he revisado la web de ${n} y he visto ${f.length === 2 ? 'dos cosas que te pueden' : 'algo que te puede'} estar costando clientes: ${f.join(' y ')}.`,
    margen: (n) => `he revisado la web de ${n} y creo que podría traerte bastantes más clientes.`,
    whatsapp: (firma, marca, g) => `Hola, soy ${firma}, de ${marca}. ${g} Te he preparado una propuesta de cómo podría quedar: {DEMO_URL} ¿Te interesa que lo hablemos?`,
    whatsappSinDemo: (firma, marca, g) => `Hola, soy ${firma}, de ${marca}. ${g} ¿Te interesa que te enseñe cómo podría quedar?`,
    asunto: (n) => `Una propuesta para la web de ${n}`,
    email: (firma, marca, g, fw) => `Hola:\n\nSoy ${firma}, de ${marca}. ${g}\n\nPara que no se quede en algo abstracto, he preparado una versión de muestra: {DEMO_URL}\n\nSi te encaja, lo vemos en una llamada de 15 minutos.\n\nUn saludo,\n${firma}${fw}\n\nSi no te interesa, respóndeme 'no' y no te vuelvo a escribir.`,
    emailSinDemo: (firma, marca, g, fw) => `Hola:\n\nSoy ${firma}, de ${marca}. ${g}\n\nSi te interesa, te preparo una propuesta de cómo podría quedar y lo vemos en una llamada de 15 minutos.\n\nUn saludo,\n${firma}${fw}\n\nSi no te interesa, respóndeme 'no' y no te vuelvo a escribir.`,
    seguimiento: [
      (n, d) => `Hola, te escribí hace unos días con una propuesta para la web de ${n}: ${d} ¿Has podido verla? Si te encaja, lo hablamos 15 minutos esta semana.`,
      (n, d, f) => `Te escribo por última vez sobre esto: la demo de ${n} sigue en ${d} por si en algún momento quieres retomarlo. Si prefieres que no te escriba más, dímelo y listo. Un saludo, ${f}.`,
    ],
    seguimientoSinDemo: [
      (n) => `Hola, te escribí hace unos días por la web de ${n}. ¿Has podido verlo? Si te encaja, lo hablamos 15 minutos esta semana.`,
      (n, d, f) => `Te escribo por última vez sobre esto: si en algún momento quieres renovar la web de ${n}, avísame. Si prefieres que no te escriba más, dímelo y listo. Un saludo, ${f}.`,
    ],
  },
  latam: {
    marca: 'un estudio de diseño web',
    sinWeb: (n, r) => (r >= 5 ? `vi que ${n} tiene ${miles(r)} reseñas en Google pero no tiene sitio web propio, ` : `vi que ${n} no tiene sitio web propio, `)
      + 'así que quien busca su negocio no encuentra dónde ver sus servicios ni cómo contactarlo.',
    problemas: (n, f) => `revisé el sitio web de ${n} y encontré ${f.length === 2 ? 'dos detalles que le pueden' : 'un detalle que le puede'} estar costando clientes: ${f.join(' y ')}.`,
    margen: (n) => `revisé el sitio web de ${n} y vi oportunidades para que le genere más clientes.`,
    whatsapp: (firma, marca, g) => `Hola, soy ${firma}, de ${marca}. ${g} Le preparé una propuesta de cómo podría verse: {DEMO_URL} ¿Le interesaría que lo conversemos?`,
    whatsappSinDemo: (firma, marca, g) => `Hola, soy ${firma}, de ${marca}. ${g} ¿Le interesaría que le muestre cómo podría quedar?`,
    asunto: (n) => `Una propuesta para el sitio web de ${n}`,
    email: (firma, marca, g, fw) => `Hola, buen día:\n\nSoy ${firma}, de ${marca}. ${g}\n\nPara que no quede en lo abstracto, preparé una versión de muestra: {DEMO_URL}\n\nSi le sirve, lo vemos en una llamada de 15 minutos.\n\nSaludos cordiales,\n${firma}${fw}\n\nSi no le interesa, respóndame 'no' y no le vuelvo a escribir.`,
    emailSinDemo: (firma, marca, g, fw) => `Hola, buen día:\n\nSoy ${firma}, de ${marca}. ${g}\n\nSi le interesa, le preparo una propuesta de cómo podría quedar y la vemos en una llamada de 15 minutos.\n\nSaludos cordiales,\n${firma}${fw}\n\nSi no le interesa, respóndame 'no' y no le vuelvo a escribir.`,
    seguimiento: [
      (n, d) => `Hola, le escribí hace unos días con una propuesta para el sitio web de ${n}: ${d} ¿Alcanzó a verla? Si le sirve, lo vemos en 15 minutos esta semana.`,
      (n, d, f) => `Le escribo por última vez sobre esto: la demo de ${n} queda en ${d} por si más adelante quiere retomarlo. Si prefiere que no le escriba más, avíseme y listo. Saludos, ${f}.`,
    ],
    seguimientoSinDemo: [
      (n) => `Hola, le escribí hace unos días por el sitio web de ${n}. ¿Alcanzó a verlo? Si le sirve, lo vemos en 15 minutos esta semana.`,
      (n, d, f) => `Le escribo por última vez sobre esto: si más adelante quiere renovar el sitio web de ${n}, avíseme. Si prefiere que no le escriba más, dígamelo y listo. Saludos, ${f}.`,
    ],
  },
  en: {
    marca: 'a small web design studio',
    sinWeb: (n, r) => (r >= 5 ? `I noticed ${n} has ${miles(r, ",")} Google reviews but no website of its own, ` : `I noticed ${n} doesn't have a website of its own, `)
      + "so people looking you up can't find your services or an easy way to reach you.",
    problemas: (n, f) => `I took a look at ${n}'s website and noticed ${f.length === 2 ? 'two things that may be' : 'something that may be'} costing you customers: ${f.join(' and ')}.`,
    margen: (n) => `I took a look at ${n}'s website and saw room for it to bring you more customers.`,
    whatsapp: (firma, marca, g) => `Hi, I'm ${firma} from ${marca}. ${g} I put together a quick mockup of how it could look: {DEMO_URL} Would you be open to a quick chat about it?`,
    whatsappSinDemo: (firma, marca, g) => `Hi, I'm ${firma} from ${marca}. ${g} Would you like me to show you how it could look?`,
    asunto: (n) => `A quick idea for ${n}'s website`,
    email: (firma, marca, g, fw) => `Hi there,\n\nI'm ${firma} from ${marca}. ${g}\n\nTo make it concrete, I put together a sample version: {DEMO_URL}\n\nIf it's useful, I'm happy to walk you through it in a 15-minute call.\n\nBest,\n${firma}${fw}\n\nIf you're not interested, just reply 'no' and I won't reach out again.`,
    emailSinDemo: (firma, marca, g, fw) => `Hi there,\n\nI'm ${firma} from ${marca}. ${g}\n\nIf you're interested, I can put together a sample of how it could look and walk you through it in a 15-minute call.\n\nBest,\n${firma}${fw}\n\nIf you're not interested, just reply 'no' and I won't reach out again.`,
    seguimiento: [
      (n, d) => `Hi, I reached out a few days ago with an idea for ${n}'s website: ${d} Did you get a chance to look? Happy to go over it in 15 minutes this week.`,
      (n, d, f) => `Last note from me on this: ${n}'s demo stays up at ${d} in case you want to revisit it later. If you'd rather I not reach out again, just let me know. Best, ${f}.`,
    ],
    seguimientoSinDemo: [
      (n) => `Hi, I reached out a few days ago about ${n}'s website. Did you get a chance to read it? Happy to go over it in 15 minutes this week.`,
      (n, d, f) => `Last note from me on this: if you ever want to refresh ${n}'s website, just let me know. If you'd rather I not reach out again, no problem. Best, ${f}.`,
    ],
  },
};
export const textosVoz = (voz) => VOCES[voz] || VOCES.ar;

export const asuntoEmail = (lead) => textosVoz(vozDe(lead)).asunto(lead.nombre).slice(0, 60);
export const contenidoDemo = (lead) => contenidoBase(temaDe(lead.nicho), idiomaDe(lead));

// Primer mensaje: lo que vimos en su web (de la auditoría) y, si ya está, el link de la demo que le armamos.
export function mensajeInicial(lead, ajustes = {}, demo = '') {
  const voz = vozDe(lead);
  const v = textosVoz(voz);
  const firma = ajustes.firma || 'Leandro';
  const marca = ajustes.marca || v.marca;
  const firmaWeb = ajustes.firma_web ? `\n${ajustes.firma_web}` : '';
  const a = lead.auditoria || {};
  const nombre = lead.nombre;
  let gancho;
  if (a.estado_web === 'sin_web' || a.estado_web === 'red_social') gancho = v.sinWeb(nombre, lead.resenas || 0);
  else {
    const elegidas = frasesMensaje(a.motivos || [], 2, voz);
    gancho = elegidas.length ? v.problemas(nombre, elegidas) : v.margen(nombre);
  }
  gancho = gancho[0].toUpperCase() + gancho.slice(1);
  const conLink = (t) => t.replaceAll('{DEMO_URL}', demo);
  return {
    whatsapp: conLink((demo ? v.whatsapp : v.whatsappSinDemo)(firma, marca, gancho)),
    asunto: asuntoEmail(lead),
    email: conLink((demo ? v.email : v.emailSinDemo)(firma, marca, gancho, firmaWeb)),
  };
}

// Seguimientos: intento 1 (unos días después) y 2 (el último).
export function seguimiento(lead, intento, demo, firma) {
  const v = textosVoz(vozDe(lead));
  const lista = demo ? v.seguimiento : v.seguimientoSinDemo;
  return (lista[intento - 1] || lista.at(-1))(lead.nombre, demo, firma);
}
