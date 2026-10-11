// Análisis con Claude vía API: salida corta, tool use forzado (sin reintentos), batch y costo por lead.
import { NICHOS, PAISES, contextoRubro, enfoqueDe, nombreRubro, paisDe, vozDe } from './config.js';
import { contenidoDemo, plantilla, textosVoz } from './plantillas.js';

const API = process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com/v1';
const MAX_TEXTO_WEB = 1500;
const MAX_TOKENS = 2500;

// USD por millón de tokens (entrada, salida). Verificalos en la página oficial de precios de Anthropic.
export const PRECIOS = {
  'claude-sonnet-5': [2, 10],
  'claude-haiku-4-5-20251001': [1, 5],
  'claude-opus-5-5': [4, 20],
  'claude-opus-5': [5, 25],
  'claude-fable-5-1': [10, 50],
};

export const modeloPrincipal = () => process.env.CLAUDE_MODEL || 'claude-sonnet-5';
export const modeloEconomico = () => process.env.CLAUDE_MODEL_ECONOMICO || '';

export function elegirModelo(lead, forzado) {
  if (forzado && PRECIOS[forzado]) return forzado;
  const economico = modeloEconomico();
  const umbral = Number(process.env.PRIORIDAD_MODELO_PRINCIPAL || 75);
  const nichosPrincipal = (process.env.NICHOS_MODELO_PRINCIPAL || 'energia').split(',').map((s) => s.trim());
  if (economico && (lead.auditoria?.prioridad || 0) < umbral && !nichosPrincipal.includes(lead.nicho)) return economico;
  return modeloPrincipal();
}

const tieneEmail = (lead) => Boolean(lead.auditoria?.email_web || lead.email);

// Idioma y tono según el país del negocio (y el idioma elegido en la búsqueda): ver vozDe en lib/config.js.
const ESTILOS = {
  ar: 'Español rioplatense con voseo, profesional y cercano. Sin exageraciones ni emojis.',
  esp: 'Español de España, tuteando, profesional y cercano. Sin exageraciones ni emojis. Nada de voseo ni palabras latinoamericanas: móvil (no celular), coche (no auto).',
  latam: 'Español latinoamericano neutro, tratando de usted, profesional y cordial. Sin exageraciones ni emojis. Nada de voseo ni modismos argentinos.',
  en: 'Todo en inglés (mensaje, email y textos de la demo), natural y profesional, como lo escribiría alguien del país del negocio. Sin exageraciones ni emojis.',
};
const BAJA = {
  ar: "Si no te interesa, respondeme 'no' y no te vuelvo a escribir.",
  esp: "Si no te interesa, respóndeme 'no' y no te vuelvo a escribir.",
  latam: "Si no le interesa, respóndame 'no' y no le vuelvo a escribir.",
  en: "If you're not interested, just reply 'no' and I won't reach out again.",
};
const NEGOCIO = { AR: 'un negocio de Argentina', ES: 'un negocio de España', MX: 'un negocio de México', CA: 'un negocio de Canadá' };

function sistema({ firma = 'Leandro', marca, firma_web = '' } = {}, lead = {}) {
  const voz = vozDe(lead);
  const pais = paisDe(lead);
  const negocio = pais === 'US' ? `un negocio ${voz === 'en' ? '' : 'hispano '}de Estados Unidos` : NEGOCIO[pais];
  marca ||= textosVoz(voz).marca;
  return `Sos consultor web y redactor comercial de ${marca}. Con la auditoría de la web de ${negocio} escribís el
primer contacto y los textos que personalizan su demo: un sitio completo de su rubro que ya le armamos con su nombre,
su contacto y su ciudad. Respondés solo con la herramienta.

El objetivo es que el dueño abra la demo, se reconozca y quiera tenerla: los textos tienen que sonar a este negocio, no
a cualquiera del rubro. Usá lo que dice su web (servicios, zona, sistema constructivo, especialidad, a quién atiende).

Tono:
- ${ESTILOS[voz]}
- El mensaje y el email los escribe ${firma}, de ${marca}, que revisó su web. Nunca finjas ser cliente ni digas que
  buscabas sus servicios.
- Los textos de la demo hablan como el negocio a sus clientes, en primera persona del plural.

Mensaje de WhatsApp (máximo 70 palabras):
- Empezá por algo concreto de su web o de la captura (o por no tener web), sin halagos de compromiso.
- Nombrá 1 o 2 problemas de la auditoría o visibles en la captura y lo que le cuestan: consultas que se pierden,
  confianza, aparecer en Google. No inventes cifras.
- Contá que le armamos una demo con su nombre y escribí {DEMO_URL} donde va el link.
- Terminá con una pregunta de sí o no, fácil de responder.

Email (si te lo pido): máximo 110 palabras, asunto de menos de 50 caracteres, firma "${firma}"${firma_web ? ` y ${firma_web}` : ''},
y como última línea: "${BAJA[voz]}"

Textos de la demo:
- titulo_hero: la promesa del negocio con lo que hace de verdad y, si suma, dónde. Prohibido: "bienvenidos",
  "calidad y compromiso", "soluciones integrales", "excelencia", "líderes", "los mejores".
- bajada_hero: cómo lo hace y qué gana el cliente, con algo específico de su web.
- servicios: los que ofrece según su web, con sus nombres. Si su web no los dice, los típicos de su tipo de negocio.
- diferenciales: razones para elegirlo apoyadas en su web o en lo que la web nueva le resuelve al cliente (respuesta
  rápida, presupuesto claro, seguimiento). Nada inventado.
- preguntas: dudas que frenan a un cliente de este rubro antes de consultar, con respuestas útiles. Si falta el dato
  (precios, plazos, zonas, financiación), la respuesta invita a consultarlo por WhatsApp.
- sobre: quiénes son con lo que dice su web; si no hay datos, qué hacen y cómo trabajan.
- No inventes años, cantidades de obras o clientes, premios, testimonios, certificaciones, precios, plazos ni matrículas.
- Los problemas (campo problemas) van siempre en español: son para nuestro equipo.`;
}

const item = (titulo, texto) => ({ type: 'object', required: [titulo, texto], properties: { [titulo]: { type: 'string' }, [texto]: { type: 'string' } } });

function herramienta(conEmail) {
  const propiedades = {
    problemas: { type: 'array', minItems: 1, maxItems: 3, items: { type: 'string' }, description: 'Problemas concretos de su web, máx. 10 palabras cada uno' },
    mensaje_whatsapp: { type: 'string' },
    demo: {
      type: 'object',
      properties: {
        titulo_hero: { type: 'string', description: 'máx. 10 palabras' },
        bajada_hero: { type: 'string', description: 'máx. 25 palabras' },
        servicios: { type: 'array', minItems: 3, maxItems: 6, items: item('titulo', 'texto'), description: 'título de 2 a 5 palabras; texto de máx. 20 palabras' },
        diferenciales: { type: 'array', minItems: 3, maxItems: 4, items: item('titulo', 'texto'), description: 'título de máx. 4 palabras; texto de máx. 18 palabras' },
        preguntas: { type: 'array', minItems: 4, maxItems: 5, items: item('pregunta', 'respuesta'), description: 'respuesta de máx. 35 palabras' },
        sobre: { type: 'string', description: 'máx. 50 palabras' },
        cta: { type: 'string', description: 'texto del botón principal: verbo y objeto, máx. 4 palabras' },
        color_marca: { type: 'string', description: 'color principal de su marca en hex (#RRGGBB), solo si se ve en la captura; si no, vacío' },
      },
      required: ['titulo_hero', 'bajada_hero', 'servicios', 'diferenciales', 'preguntas', 'sobre', 'cta'],
    },
  };
  const requeridos = ['problemas', 'mensaje_whatsapp', 'demo'];
  if (conEmail) {
    propiedades.email_asunto = { type: 'string' };
    propiedades.email_cuerpo = { type: 'string' };
    requeridos.push('email_asunto', 'email_cuerpo');
  }
  return {
    name: 'guardar_analisis',
    description: 'Guarda los problemas detectados, el mensaje de contacto y los textos de la demo.',
    input_schema: { type: 'object', properties: propiedades, required: requeridos },
  };
}

function contenidoWeb(a) {
  if (a.estado_web !== 'ok') return '(no tiene web propia o no carga)';
  const partes = [`Título: ${a.titulo || '-'}`, `H1: ${a.h1 || '-'}`];
  if (a.encabezados) partes.push(`Secciones: ${a.encabezados}`);
  partes.push(`Texto: ${(a.texto || '').slice(0, MAX_TEXTO_WEB)}`);
  return partes.join('\n');
}

export function pedido(lead, ajustes, modelo) {
  const a = lead.auditoria || {};
  const datos = {
    negocio: lead.nombre, localidad: lead.localidad, pais: PAISES[paisDe(lead)].nombre, google: [lead.rating, lead.resenas],
    estado_web: a.estado_web, problemas: a.motivos || [], plataforma: a.plataforma, pagespeed_movil: a.psi_movil,
  };
  let texto = `Rubro: ${nombreRubro(lead.nicho)}. ${contextoRubro(lead.nicho)}`;
  const enfoque = NICHOS[lead.nicho]?.enfoques?.[enfoqueDe(lead)];
  if (enfoque) texto += `\nTipo de negocio, por su nombre y su web: ${enfoque.nombre}. ${enfoque.ia}`;
  // La plantilla de su demo, si tiene (la elige el panel): los textos se escriben para ese sitio.
  if (lead.plantilla) texto += `\nSu demo usa nuestra plantilla "${String(lead.plantilla).slice(0, 120)}": escribí los textos para ese sitio.`;
  texto += `\nAuditoría: ${JSON.stringify(datos)}\nSu web:\n${contenidoWeb(a)}`;
  if (tieneEmail(lead)) texto += '\nTiene email: escribí también el email.';

  const contenido = [];
  const captura = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(a.captura || '');
  if (a.estado_web === 'ok' && captura) {
    contenido.push({ type: 'image', source: { type: 'base64', media_type: captura[1], data: captura[2] } });
  }
  contenido.push({ type: 'text', text: texto });
  return {
    model: modelo,
    max_tokens: MAX_TOKENS,
    system: sistema(ajustes, lead),
    tools: [herramienta(tieneEmail(lead))],
    tool_choice: { type: 'tool', name: 'guardar_analisis' },
    messages: [{ role: 'user', content: contenido }],
  };
}

export function costo(modelo, uso, batch = false) {
  const precios = PRECIOS[modelo];
  if (!precios || !uso) return null;
  const [entrada, salida] = precios;
  const total = ((uso.input_tokens || 0) * entrada
    + (uso.cache_creation_input_tokens || 0) * entrada * 1.25
    + (uso.cache_read_input_tokens || 0) * entrada * 0.1
    + (uso.output_tokens || 0) * salida) / 1e6;
  return Math.round(total * (batch ? 0.5 : 1) * 1e6) / 1e6;
}

// Convierte la respuesta en un análisis; lo que falte se completa con la plantilla.
export function procesarRespuesta(lead, mensaje, ajustes, batch = false) {
  const respaldo = plantilla(lead, ajustes);
  const entrada = (mensaje.content || []).find((b) => b.type === 'tool_use')?.input || {};
  const demo = entrada.demo && typeof entrada.demo === 'object' ? entrada.demo : {};
  const problemas = (entrada.problemas || []).filter((p) => typeof p === 'string');
  const limpio = Object.fromEntries(Object.entries(demo).filter(([, v]) => v && (!Array.isArray(v) || v.length)));
  // Con textos de Claude deja de ser el contenido genérico del rubro (lo que falte se completa con él).
  const { generico, ...base } = contenidoDemo(lead);
  return {
    problemas: problemas.length ? problemas : respaldo.problemas,
    mensaje_whatsapp: entrada.mensaje_whatsapp || respaldo.mensaje_whatsapp,
    email_asunto: entrada.email_asunto || respaldo.email_asunto,
    email_cuerpo: entrada.email_cuerpo || respaldo.email_cuerpo,
    contenido_demo: Object.keys(limpio).length ? { ...base, ...limpio } : { ...base, generico },
    modelo: Object.keys(entrada).length ? mensaje.model : `${mensaje.model}+plantilla`,
    tokens_entrada: mensaje.usage?.input_tokens ?? null,
    tokens_salida: mensaje.usage?.output_tokens ?? null,
    costo_usd: costo(mensaje.model, mensaje.usage, batch),
    via_batch: batch,
    cortado: mensaje.stop_reason === 'max_tokens',
  };
}

async function llamar(ruta, opciones = {}) {
  const clave = process.env.ANTHROPIC_API_KEY;
  const r = await fetch(ruta.startsWith('http') ? ruta : `${API}${ruta}`, {
    ...opciones,
    headers: { 'x-api-key': clave, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', ...(opciones.headers || {}) },
    signal: AbortSignal.timeout(55000),
  });
  if (!r.ok) throw new Error(`Claude respondió ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r;
}

export async function analizarDirecto(lead, ajustes, forzado) {
  const modelo = elegirModelo(lead, forzado);
  const r = await llamar('/messages', { method: 'POST', body: JSON.stringify(pedido(lead, ajustes, modelo)) });
  return procesarRespuesta(lead, await r.json(), ajustes);
}

export async function enviarBatch(leads, ajustes, forzado) {
  const mapa = {};
  const requests = leads.map((lead, i) => {
    const customId = `l${i}`;
    mapa[customId] = lead.id;
    return { custom_id: customId, params: pedido(lead, ajustes, elegirModelo(lead, forzado)) };
  });
  const r = await llamar('/messages/batches', { method: 'POST', body: JSON.stringify({ requests }) });
  const lote = await r.json();
  return { id: lote.id, estado: lote.processing_status, mapa };
}

export async function estadoBatch(id) {
  const lote = await (await llamar(`/messages/batches/${encodeURIComponent(id)}`)).json();
  return { estado: lote.processing_status, conteo: lote.request_counts, results_url: lote.results_url };
}

// leadsPorCustomId: { l0: lead, l1: lead, ... } tal como los guarda el panel.
export async function resultadosBatch(id, leadsPorCustomId, ajustes) {
  const { estado, results_url: url } = await estadoBatch(id);
  if (estado !== 'ended' || !url) return { estado, resultados: {} };
  const texto = await (await llamar(url)).text();
  const resultados = {};
  for (const linea of texto.split('\n')) {
    if (!linea.trim()) continue;
    const item = JSON.parse(linea);
    const lead = leadsPorCustomId[item.custom_id];
    if (!lead) continue;
    resultados[lead.id] = item.result?.type === 'succeeded'
      ? procesarRespuesta(lead, item.result.message, ajustes, true)
      : { ...plantilla(lead, ajustes), error: item.result?.type || 'error' };
  }
  return { estado, resultados };
}
