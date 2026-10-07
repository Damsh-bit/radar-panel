// Textos base por rubro y mensajes sin IA. También completan lo que la IA no genera.

export const CONTENIDO_BASE = {"construccion":{"titulo_hero":"Construimos obras que se entregan en tiempo y forma","bajada_hero":"Proyecto, dirección y ejecución de obra con seguimiento en cada etapa.","servicios":[{"titulo":"Obra nueva","texto":"Viviendas y edificios desde el proyecto hasta la entrega llave en mano."},{"titulo":"Dirección de obra","texto":"Control de avance, costos y calidad en cada etapa."},{"titulo":"Reformas y ampliaciones","texto":"Intervenciones planificadas para que la obra no se eternice."}],"diferenciales":[{"titulo":"Presupuesto claro","texto":"Sabés qué incluye cada etapa antes de empezar."},{"titulo":"Seguimiento","texto":"Reportes de avance con fotos durante toda la obra."},{"titulo":"Equipo propio","texto":"Coordinamos cada gremio para evitar demoras."}],"preguntas":[{"pregunta":"¿Cómo se arma el presupuesto?","respuesta":"Visitamos el terreno o la propiedad, revisamos el proyecto y te entregamos un presupuesto por etapas."},{"pregunta":"¿Trabajan con proyecto propio o de otro estudio?","respuesta":"Con ambos. Podemos proyectar o ejecutar un proyecto existente."},{"pregunta":"¿En qué zonas trabajan?","respuesta":"Consultanos por WhatsApp y te confirmamos la cobertura para tu obra."}],"cta":"Pedir presupuesto"},"salud":{"titulo_hero":"Atención personalizada, de la primera consulta al alta","bajada_hero":"Evaluamos tu caso y te explicamos las opciones de tratamiento con claridad.","servicios":[{"titulo":"Consulta y diagnóstico","texto":"Una evaluación completa para definir el tratamiento adecuado."},{"titulo":"Tratamientos","texto":"Opciones explicadas paso a paso, con tiempos y cuidados."},{"titulo":"Seguimiento","texto":"Controles posteriores para acompañarte durante todo el proceso."}],"diferenciales":[{"titulo":"Turnos por WhatsApp","texto":"Coordinás tu consulta sin llamadas ni esperas."},{"titulo":"Explicaciones claras","texto":"Entendés cada paso antes de decidir."},{"titulo":"Acompañamiento","texto":"Respondemos tus dudas antes y después del tratamiento."}],"preguntas":[{"pregunta":"¿Cómo saco turno?","respuesta":"Escribinos por WhatsApp y te ofrecemos los horarios disponibles."},{"pregunta":"¿La primera consulta tiene costo?","respuesta":"Consultanos por WhatsApp y te informamos las condiciones vigentes."},{"pregunta":"¿Qué tengo que llevar?","respuesta":"Estudios previos si los tenés y tu documento."}],"cta":"Pedir turno"},"legal":{"titulo_hero":"Asesoramiento legal claro para decidir con tranquilidad","bajada_hero":"Analizamos tu caso y te explicamos opciones, plazos y costos desde la primera consulta.","servicios":[{"titulo":"Consulta inicial","texto":"Revisamos tu situación y te decimos qué caminos tenés."},{"titulo":"Gestión del caso","texto":"Nos ocupamos de trámites, presentaciones y plazos."},{"titulo":"Seguimiento","texto":"Te mantenemos al tanto de cada avance del expediente."}],"diferenciales":[{"titulo":"Respuesta rápida","texto":"Coordinás tu consulta por WhatsApp."},{"titulo":"Lenguaje claro","texto":"Te explicamos todo sin tecnicismos innecesarios."},{"titulo":"Honorarios transparentes","texto":"Sabés desde el principio cómo se calculan."}],"preguntas":[{"pregunta":"¿Cómo es la primera consulta?","respuesta":"Puede ser presencial o virtual. Coordinala por WhatsApp."},{"pregunta":"¿Qué documentación necesito?","respuesta":"Depende del caso. Te lo indicamos al coordinar la consulta."},{"pregunta":"¿Atienden en otras zonas?","respuesta":"Consultanos y te confirmamos si podemos tomar tu caso."}],"cta":"Consultar mi caso"},"energia":{"titulo_hero":"Servicios industriales para operaciones que no pueden parar","bajada_hero":"Equipos, personal calificado y procesos de seguridad para operadoras y contratistas.","servicios":[{"titulo":"Servicios en campo","texto":"Equipos y personal disponibles para operaciones en yacimiento."},{"titulo":"Ingeniería y mantenimiento","texto":"Planificación y ejecución de trabajos con foco en seguridad."},{"titulo":"Logística","texto":"Coordinación de traslados y equipos hacia cada locación."}],"diferenciales":[{"titulo":"Seguridad","texto":"Procedimientos documentados en cada trabajo."},{"titulo":"Respuesta","texto":"Base operativa cerca de las locaciones."},{"titulo":"Documentación","texto":"Legajos y habilitaciones disponibles para compras."}],"preguntas":[{"pregunta":"¿Cómo solicito una cotización?","respuesta":"Envianos el alcance del trabajo y te respondemos con una propuesta."},{"pregunta":"¿Trabajan con contratistas?","respuesta":"Sí, con operadoras y con empresas contratistas."},{"pregunta":"¿Tienen documentación para alta de proveedor?","respuesta":"Sí. Pedila por correo y la enviamos."}],"cta":"Pedir cotización"}};

// Frases cortas para el mensaje, en orden de impacto comercial.
const FRASES = [["No está adaptada","no se adapta bien a celulares"],["En celular el contenido","en el celular el contenido se corre hacia los costados"],["La web no carga","la web no está cargando"],["No tiene botón de WhatsApp","no tiene un botón de WhatsApp para que te consulten"],["No usa HTTPS","el navegador la muestra como 'sitio no seguro'"],["El certificado","el certificado de seguridad está vencido y el navegador lo advierte"],["Tiene textos de relleno","tiene secciones 'en construcción' o textos de relleno"],["El pie de página dice","el pie de página tiene un año viejo y da sensación de abandonada"],["Carga lenta","tarda mucho en cargar en el celular"],["Tarda","tarda en cargar"],["Hecha con tecnología","está hecha con tecnología desactualizada"],["Sin descripción","no tiene descripción para aparecer bien en Google"]];

export function frasesMensaje(motivos, cantidad = 2) {
  return FRASES.filter(([prefijo]) => motivos.some((m) => m.startsWith(prefijo))).map(([, f]) => f).slice(0, cantidad);
}

export function plantilla(lead, ajustes = {}) {
  const firma = ajustes.firma || 'Leandro';
  const marca = ajustes.marca || 'nuestro estudio';
  const firmaWeb = ajustes.firma_web || '';
  const a = lead.auditoria || {};
  const motivos = a.motivos || [];
  const nombre = lead.nombre;
  let gancho;
  if (a.estado_web === 'sin_web' || a.estado_web === 'red_social') {
    const resenas = lead.resenas || 0;
    gancho = resenas >= 5
      ? `vi que ${nombre} tiene ${resenas} reseñas en Google pero no tiene web propia, `
      : `vi que ${nombre} no tiene web propia, `;
    gancho += 'así que quien te busca no encuentra dónde ver tus servicios ni cómo consultarte.';
  } else {
    const elegidas = frasesMensaje(motivos);
    if (elegidas.length) {
      const cuantas = elegidas.length === 2 ? 'dos cosas que te pueden' : 'algo que te puede';
      gancho = `revisé la web de ${nombre} y encontré ${cuantas} estar costando consultas: ${elegidas.join(' y ')}.`;
    } else {
      gancho = `revisé la web de ${nombre} y vi margen para que te genere más consultas.`;
    }
  }
  gancho = gancho[0].toUpperCase() + gancho.slice(1);
  const tieneEmail = Boolean(a.email_web || lead.email);
  return {
    problemas: motivos.slice(0, 3),
    mensaje_whatsapp: `Hola, soy ${firma} de ${marca}. ${gancho} Te armé una propuesta de cómo podría verse: {DEMO_URL} ¿Te interesa que la charlemos?`,
    email_asunto: tieneEmail ? `Una propuesta para la web de ${nombre}`.slice(0, 60) : '',
    email_cuerpo: tieneEmail
      ? `Hola, ¿cómo estás?\n\nSoy ${firma}, de ${marca}. ${gancho}\n\nPara que no quede en abstracto, preparé una versión de muestra: {DEMO_URL}\n\nSi te sirve, lo vemos en una llamada de 15 minutos.\n\nSaludos,\n${firma}${firmaWeb ? '\n' + firmaWeb : ''}\n\nSi no te interesa, respondeme 'no' y no te vuelvo a escribir.`
      : '',
    contenido_demo: CONTENIDO_BASE[lead.nicho] || CONTENIDO_BASE.construccion,
    modelo: 'plantilla',
  };
}
