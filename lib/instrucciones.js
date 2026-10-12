// Instrucciones para armar una plantilla de demo con una IA (Claude, ChatGPT, Lovable), por rubro y tipo de negocio.
// Las muestra la pantalla Plantillas para copiarlas. El objetivo: un sitio completo del rubro, no una landing, que el dueño
// abra en el celular y quiera tener, y que Radar pueda adaptar a cada negocio (lib/demo.js).
import { CATEGORIAS, NICHOS, nombreRubro } from './config.js';

// Qué páginas y funciones tiene el sitio. Por rubro y enfoque (lib/config.js); si no hay, por categoría; si no, general.
// cliente: quién lo usa y qué necesita para escribir. paginas y funciones: lo que tiene que tener, en ese orden.
const GUIONES = {
  'construccion:desarrollos': {
    cliente: 'Compra una unidad para vivir o para invertir. Compara ubicación, precio, financiación y la seriedad de quien construye; su miedo es que la obra se atrase o no se termine.',
    paginas: [
      'Inicio: el emprendimiento destacado con su estado (en pozo, en construcción, entrega inmediata), un buscador rápido por barrio, ambientes y estado, y accesos a "Quiero vivir" y "Quiero invertir".',
      'Emprendimientos: fichas con foto, barrio, estado, entrega estimada, ambientes y precio desde; filtros por estado, barrio y ambientes que funcionen.',
      'Ficha de cada emprendimiento: galería, tipologías con plano y m², tabla de unidades por piso con su estado (disponible, reservada, vendida) y un botón "Consultar esta unidad" que abre WhatsApp con la unidad elegida, amenities, ubicación con mapa y avance de obra con fotos por mes y porcentaje.',
      'Financiación: simulador de anticipo y cuotas (precio, anticipo en %, cantidad de cuotas, índice de ajuste explicado en simple) y los pasos de la compra: reserva, boleto, cuotas, posesión y escritura.',
      'Invertir: calculadora de renta (precio, alquiler mensual estimado, gastos) que muestra la renta anual en % y los años de recupero, y la diferencia de precio entre comprar en pozo y terminado.',
      'La desarrolladora: cómo trabajan, cómo se protege el dinero del comprador (fideicomiso u otra estructura, como ejemplo) y obras entregadas.',
      'Contacto: agendar una visita al showroom o a la obra eligiendo día y horario, que termina en WhatsApp.',
    ],
    funciones: ['filtros de emprendimientos', 'disponibilidad de unidades interactiva', 'simulador de cuotas', 'calculadora de renta', 'avance de obra', 'agenda de visitas', 'pedido del brochure por WhatsApp'],
  },
  'construccion:viviendas': {
    cliente: 'Una familia que va a invertir los ahorros de su vida en su casa. Quiere saber cuánto cuesta, cuánto tarda y cómo se paga, y poder confiar; su miedo son los sobrecostos y las obras que no terminan.',
    paginas: [
      'Inicio: la promesa (casa llave en mano, con precio cerrado por etapas), accesos para "Tengo terreno", "Busco terreno" y "Quiero ampliar", y los modelos más pedidos.',
      'Modelos: catálogo de casas con m², dormitorios, baños, plantas y sistema constructivo; filtros que funcionen y una ficha por modelo con plano, qué incluye y precio de referencia.',
      'Cotizador: m², sistema (tradicional, steel frame, mixto), nivel de terminación, plantas y extras (pileta, quincho, cochera) que dan un rango estimado al instante y un botón para pedir el presupuesto formal por WhatsApp con todo lo elegido.',
      'Cómo trabajamos: etapas del proyecto a la entrega con sus plazos, pagos atados al avance, qué incluye y qué no el precio, y las garantías.',
      'Seguimiento de obra: una muestra del portal del cliente con el porcentaje de avance, las etapas, fotos semanales y los próximos pagos.',
      'Obras: galería con filtro por tipo y un comparador antes y después.',
      'Sistemas constructivos: comparación clara entre tradicional y steel frame (plazos, aislación, terminaciones, mantenimiento).',
      'Preguntas frecuentes y contacto.',
    ],
    funciones: ['cotizador por m²', 'catálogo filtrable de modelos', 'comparador de sistemas', 'muestra del portal de seguimiento', 'antes y después', 'asistente "tengo terreno / busco terreno"'],
  },
  'construccion:empresas': {
    cliente: 'Un gerente de planta, de compras o de mantenimiento, o un estudio que licita. Necesita ver capacidad, plazos cumplidos, seguridad en obra y documentación en regla, y que le respondan rápido.',
    paginas: [
      'Inicio: qué tipo de obras hacen y para qué sectores, capacidades principales, obras destacadas y un acceso directo a "Pedir cotización".',
      'Servicios: obra civil, industrial, comercial, montajes y mantenimiento, cada uno con alcance y entregables.',
      'Proyectos: portfolio filtrable por sector con fichas de alcance, m², plazo, desafío y solución.',
      'Cómo trabajamos: planificación, gestión de obra, control de calidad, reportes para el cliente y documentación que recibe la empresa.',
      'Seguridad e higiene: plan de seguridad por obra, capacitación y seguros (como ejemplo, sin inventar certificaciones).',
      'Pedido de cotización por pasos: tipo de obra, superficie, ubicación, plazo y documentación disponible, que termina en WhatsApp o email.',
      'Proveedores y trabajo: alta de proveedores y búsquedas, y contacto.',
    ],
    funciones: ['portfolio filtrable por sector', 'fichas de proyecto', 'cotización por pasos', 'pedido de la presentación corporativa', 'mapa de obras'],
  },
  construccion: {
    cliente: 'Particulares que construyen o reforman y empresas que encargan obras. Quieren ver obras terminadas, entender cuánto cuesta y cuánto tarda, y confiar en quien construye.',
    paginas: [
      'Inicio: la promesa, accesos por tipo de cliente (construir, reformar, comprar, empresas) y obras destacadas.',
      'Obras: galería filtrable con fichas de cada obra (tipo, m², plazo, estado y avance).',
      'Servicios: cada uno con alcance y entregables.',
      'Cotizador: tipo de obra, m² y terminación, que da un rango estimado y termina en WhatsApp.',
      'Cómo trabajamos: etapas, pagos por avance y reportes de obra.',
      'Preguntas frecuentes, la empresa y contacto.',
    ],
    funciones: ['filtros de obras', 'cotizador por m²', 'ejemplo de reporte de avance', 'contacto guiado por tipo de proyecto'],
  },
  'arquitectura:residencial': {
    cliente: 'Una familia o un inversor con un terreno o una casa. Quiere ver obra construida, entender cómo trabaja el estudio y cuánto cuestan la obra y los honorarios; su miedo es que el proyecto se vaya de presupuesto o que nadie controle la obra.',
    paginas: [
      'Inicio: la idea del estudio en una frase grande, una obra destacada, proyectos seleccionados (en horizontal en la compu), "del plano a la obra" contado en cuatro pasos (boceto, planta, volumen en 3D y foto), servicios, cómo trabajan, el modelo 3D, las etapas, un mini cálculo de obra y las preguntas frecuentes.',
      'Proyectos: filtros por tipo (casas, ampliaciones, reformas, edificios) y estado (construido, en obra, en proyecto), vista en grilla o en lista y contador.',
      'Ficha de cada proyecto: foto grande, datos (ubicación, m², año, estado, tipología, equipo), texto, planta interactiva con los metros de cada ambiente, comparador del dibujo a la obra, galería con visor y "Quiero un proyecto así".',
      'Modelo 3D: una casa que se gira, con el sol según la hora y la estación (y el hemisferio del país), corte horizontal para ver adentro, plantas separadas y maqueta blanca o materiales.',
      'Estudio: quiénes son, responsable y matrícula a completar, servicios con lo que incluye cada uno y el proceso en etapas con plazos, entregables y qué se paga en cada una.',
      'Cuánto cuesta: tipo de proyecto, m², plantas, terminaciones y servicios dan el costo de obra, los honorarios por etapa y un cronograma de proyecto, permisos y obra.',
      'Contacto: un brief en cinco pasos (qué proyecto, dónde, programa, presupuesto y plazos, referencias en imágenes) y la primera reunión con modalidad, día y horario.',
    ],
    funciones: ['filtros de proyectos con grilla y lista', 'planta interactiva por ambiente', 'comparador del dibujo a la obra', 'modelo 3D con asoleamiento y corte', 'estimador de obra y honorarios por etapa', 'brief con referencias que termina en WhatsApp', 'agenda de la primera reunión'],
  },
  'arquitectura:interiorismo': {
    cliente: 'Una familia que quiere renovar su casa o un ambiente. Mira fotos y redes, quiere ver antes y después, entender qué estilo le va, cuánto cuesta reformar y cuánto tarda; su miedo es vivir meses en obra y que el presupuesto crezca.',
    paginas: [
      'Inicio: la promesa con un collage de fotos, materiales en una cinta, servicios (diseño, reformas, cocinas, baños, muebles a medida, locales), proyectos destacados donde el fondo toma el color de cada uno, un antes y después, accesos al test de estilo, al ambiente en 3D y al presupuesto, el proceso en cinco pasos y preguntas frecuentes.',
      'Proyectos: filtros por ambiente (casa completa, cocina, baño, living, dormitorio, local) y ficha con paleta, puntos sobre la foto que muestran cada material, antes y después y galería.',
      'Antes y después: varias transformaciones con un comparador deslizable.',
      'Test de estilo: seis elecciones entre dos fotos que dan el estilo con su paleta y materiales, y un moodboard para armar con hasta ocho materiales y colores.',
      'Ambiente en 3D: un living que se gira con paredes, piso, sofá y luz del día a elección.',
      'Servicios y precios: asesoría por ambiente, proyecto de interiorismo por m² y llave en mano, con lo que incluye cada uno, el proceso y las garantías.',
      'Presupuesto de reforma y contacto: ambientes con m², terminación y trabajos (demolición, electricidad, cañerías, pisos, muebles, pintura) dan el costo y un cronograma por gremio; la visita se agenda en un calendario.',
    ],
    funciones: ['antes y después deslizable', 'puntos de materiales sobre la foto', 'test de estilo con paleta', 'moodboard de materiales', 'ambiente en 3D con combinaciones', 'calculadora de reforma con cronograma', 'calendario de visitas que termina en WhatsApp'],
  },
  'arquitectura:corporativo': {
    cliente: 'Un gerente, un dueño de negocio o un responsable de compras que necesita una oficina, un local o un restaurante. Compara estudios por casos con resultados, plazos, control del presupuesto y que le resuelvan la habilitación.',
    paginas: [
      'Inicio: un edificio en 3D que se arma y se despieza con el scroll (estructura, fachada, instalaciones), sectores (oficinas, retail, gastronomía, hotelería, salud, industria) con foto, servicios, casos con números, el proceso en cinco fases, una mini calculadora de oficina y preguntas frecuentes.',
      'Proyectos: filtros por sector y vista en grilla o en un mapa con los casos ubicados.',
      'Ficha de cada caso: números grandes (m², puestos, semanas), desafío, solución y resultado, la planta por usos con zonas que se prenden y apagan, y galería.',
      'Explorador 3D: el edificio por capas (estructura, losas, núcleo, fachada, instalaciones, mobiliario), un piso a elección con su uso, puestos y mapa de ocupación, corte vertical y pisos separados.',
      'Calculadora de oficina: personas, presencialidad, crecimiento, forma de trabajar y terminación dan los m², puestos, salas, cabinas, una planta orientativa y el costo de obra.',
      'Estudio: quiénes son, el proceso con lo que recibe la empresa en cada fase y los servicios por etapa o completos.',
      'Pedido de propuesta en cuatro pasos (espacio, superficie, plazos y servicios, datos de la empresa) que termina en WhatsApp o email.',
    ],
    funciones: ['edificio 3D que se despieza con el scroll', 'casos con números y mapa', 'planta por usos', 'explorador 3D por capas y pisos', 'calculadora de oficina con planta', 'pedido de propuesta por pasos'],
  },
  arquitectura: {
    cliente: 'Familias, inversores y empresas que buscan un estudio. Quieren ver obra construida, entender cómo trabaja el estudio, cuánto cuesta y cómo empezar.',
    paginas: [
      'Inicio: la idea del estudio, proyectos destacados, servicios, el proceso y un acceso a cuánto cuesta.',
      'Proyectos con filtros y ficha (datos, planta, galería).',
      'Un modelo 3D o un recorrido del proyecto.',
      'Estudio: equipo, servicios y etapas con entregables.',
      'Cuánto cuesta: estimador de obra y honorarios.',
      'Contacto: brief guiado y primera reunión.',
    ],
    funciones: ['filtros de proyectos', 'ficha con planta', 'modelo 3D', 'estimador de obra y honorarios', 'brief que termina en WhatsApp'],
  },
  'salud:implantes': {
    cliente: 'Un adulto que perdió dientes o usa dentadura. Quiere volver a comer y sonreír, pero le dan miedo el dolor, el costo y que el tratamiento no termine; compara presupuestos y busca seriedad.',
    paginas: [
      'Inicio: la promesa (dientes fijos con un plan claro), accesos por situación ("me falta un diente", "me faltan varios", "uso dentadura", "me dijeron que no tengo hueso") con la solución que suele indicarse, qué es un implante en tres piezas y la comparación implante, puente o dentadura.',
      'Soluciones: implante unitario, extracción e implante en el día, puente sobre implantes, arcada fija sobre 4 o 6 implantes, dentadura que se engancha a implantes e injertos; filtros por caso y una ficha con para quién es, pasos, tiempos, qué incluye y precio desde.',
      'Test de un minuto: un dibujo de la boca para tocar los dientes que faltan y cuatro preguntas (qué usa hoy, hueso y encías, qué le importa más, para cuándo y desde dónde) que dan una orientación con tiempos y costo de referencia, para mandar por WhatsApp.',
      'Costos y cuotas: presupuestador por solución, cantidad y extras (injerto, elevación de seno, sedación, provisorio) con desglose por etapa, anticipo y cuotas; qué incluye el presupuesto y qué se avisa antes.',
      'El proceso: cronograma con carga inmediata y convencional (evaluación, plan, cirugía, osteointegración, definitivos, controles), qué hacer en cada etapa, guía de recuperación y seguridad (bioseguridad, consentimiento, tarjeta del implante).',
      'La clínica: equipo con especialidad y registro a completar, tecnología (tomografía 3D, escáner, cirugía guiada, sedación), cuántos viajes hacen falta para pacientes de otras ciudades y ubicación.',
      'Turnos: motivo, modalidad (en la clínica o videollamada), día y horario libres, datos, y qué llevar a la primera consulta.',
    ],
    funciones: ['dibujo de la boca para marcar dientes', 'test con orientación y costo de referencia', 'presupuestador con cuotas', 'cronograma con carga inmediata o convencional', 'planificador de viajes', 'agenda de turnos que termina en WhatsApp'],
  },
  'salud:sonrisa': {
    cliente: 'Alguien joven o adulto que quiere mejorar su sonrisa (color, forma o posición), mira fotos y redes y compara precios; a veces tiene una fecha (un casamiento, fotos) y quiere un resultado natural.',
    paginas: [
      'Inicio: la promesa (la sonrisa diseñada antes de empezar), "¿qué te gustaría cambiar?" por color, forma, posición y encía, un simulador de blanqueamiento con comparador antes y después (ilustrativo), los pasos del diseño digital y los tratamientos.',
      'Tratamientos: blanqueamiento, carillas de resina y de porcelana, diseño de sonrisa, alineadores, brackets estéticos, contorneado de encía y limpieza; filtros por objetivo y ficha con sesiones, duración del resultado, cuidados y precio desde. Comparación resina o porcelana.',
      'Alineadores: cómo funcionan, un día con alineadores (22 horas, se sacan para comer), alineadores o brackets, y calculadora de duración y cuota mensual según el caso.',
      'Test de sonrisa: qué se quiere cambiar, cómo están los dientes, ortodoncia previa, para cuándo y qué importa más; da un plan ordenado con tiempos y precios, y cómo mandar tres fotos para una pre-evaluación.',
      'Para un evento: fecha y tratamientos elegidos dan el calendario hacia atrás, semana por semana, y avisan si no se llega.',
      'Precios: tabla de precios desde (total o en cuotas) y paquetes.',
      'Reservar: tipo de consulta, profesional, calendario del mes con días libres y horarios, datos; el equipo y el contacto.',
    ],
    funciones: ['simulador de blanqueamiento con comparador', 'test de sonrisa con plan sugerido', 'planificador para un evento', 'calculadora de alineadores con cuotas', 'precios en total o en cuotas', 'reserva con calendario que termina en WhatsApp'],
  },
  'salud:integral': {
    cliente: 'Una familia que busca un consultorio cerca, que atienda su cobertura, con turnos rápidos para varias especialidades y alguien que la reciba en una urgencia.',
    paginas: [
      'Inicio: la promesa (toda la familia, turnos online y guardia), una reserva rápida (especialidad y sede), el estado de la guardia ("abierta ahora"), accesos a turnos, guardia, coberturas y chicos, y un buscador "¿qué te pasa?" que orienta a la especialidad y dice cuán urgente es.',
      'Especialidades: odontología general, odontopediatría, ortodoncia, endodoncia, periodoncia, implantes, prótesis, estética, bruxismo y radiografías, con buscador, cuándo consultar, días de atención y pedido de turno directo; el equipo.',
      'Turnos online en cuatro pasos: especialidad, sede y profesional, día y hora en una agenda semanal, y datos con cobertura; resumen y confirmación por WhatsApp.',
      'Guardia y urgencias: si está abierta ahora, qué pasó (dolor, diente roto, diente que se salió, corona caída, hinchazón, sangrado, aparato roto) con qué hacer ahora y cuándo venir, cuándo ir a una guardia médica y los horarios.',
      'Coberturas y precios: buscador de obras sociales o seguros (de ejemplo), precios particulares y un plan familiar de prevención con calculadora.',
      'Chicos: qué controlar a cada edad, la primera visita y prevención (selladores, flúor, protector bucal).',
      'Sedes y contacto: cada sede con su horario y si está abierta, mapa y formulario que termina en WhatsApp.',
    ],
    funciones: ['buscador de síntomas', 'turnos en cuatro pasos con agenda semanal', 'estado de la guardia en vivo', 'guía de urgencias', 'buscador de coberturas', 'plan familiar con calculadora', 'guía por edad para chicos'],
  },
  'salud:cirugia': {
    cliente: 'Alguien que piensa en una cirugía estética y lo investiga durante meses: quiere conocer al cirujano, entender el procedimiento, la recuperación y el costo, y sentirse seguro.',
    paginas: [
      'Inicio: el cirujano o el equipo, los procedimientos principales por zona (rostro, mamas, cuerpo) y la primera consulta.',
      'Procedimientos: una ficha por procedimiento con en qué consiste, para quién es, anestesia, internación, recuperación semana a semana y precio desde (de ejemplo).',
      'El cirujano: formación y registro profesional a completar, sociedades a las que pertenece (sin inventar) y cómo trabaja.',
      'La cirugía paso a paso: consulta, estudios, día de la cirugía, recuperación y controles; seguridad (quirófano, anestesia, consentimiento).',
      'Pacientes de otras ciudades: consulta virtual previa, días de estadía y controles a distancia.',
      'Financiación, preguntas frecuentes y reserva de la consulta.',
    ],
    funciones: ['fichas de procedimiento con recuperación', 'consulta virtual previa', 'calculadora de días de estadía', 'reserva de consulta que termina en WhatsApp', 'sin antes y después ni testimonios inventados'],
  },
  'salud:estetica': {
    cliente: 'Alguien que quiere verse mejor sin cirugía: compara tratamientos, precios y profesionales, mira resultados y reserva por mensaje.',
    paginas: [
      'Inicio: los tratamientos por zona y objetivo, la primera evaluación y la reserva.',
      'Tratamientos: toxina botulínica, rellenos, láser, faciales y corporales, con sesiones, duración, cuidados y precio desde (de ejemplo).',
      'Diagnóstico: un test de piel u objetivos que sugiere tratamientos.',
      'Planes y paquetes por sesiones, con cuotas.',
      'Equipo con registro a completar, seguridad y productos aprobados (sin inventar marcas).',
      'Reservas por tratamiento, preguntas frecuentes y contacto.',
    ],
    funciones: ['filtros por zona y objetivo', 'test que sugiere tratamientos', 'paquetes con cuotas', 'reserva por tratamiento que termina en WhatsApp', 'avisos legales de salud'],
  },
  salud: {
    cliente: 'Un paciente que compara antes de una consulta cara o de un tratamiento que le da miedo. Necesita confianza en el profesional, saber qué le van a hacer, cuánto cuesta y cómo se paga.',
    paginas: [
      'Inicio: la especialidad, el profesional o el equipo, y un acceso a reservar la primera consulta.',
      'Tratamientos: una página por tratamiento con en qué consiste, para quién es, cuántas sesiones, recuperación y preguntas.',
      'La primera consulta: qué pasa, cuánto dura, qué llevar.',
      'Equipo: profesionales con especialidad y matrícula (campo a completar, sin inventar).',
      'Presupuesto y pagos: cómo se arma el presupuesto, medios de pago y financiación (como ejemplo).',
      'Pacientes de otras ciudades, preguntas frecuentes y contacto.',
    ],
    funciones: ['reserva guiada por tratamiento que termina en WhatsApp', 'filtros de tratamientos', 'avisos legales de salud', 'sin promesas de resultados'],
  },
  profesionales: {
    cliente: 'Alguien con un problema que no sabe resolver (legal, contable, de seguros). Busca que lo entiendan, saber cuánto le va a costar y si tiene chances.',
    paginas: [
      'Inicio: los problemas que resuelven, en palabras del cliente, y la primera consulta.',
      'Áreas de práctica: una página por área con casos típicos y cómo es el proceso.',
      'Cómo trabajamos: la primera consulta, honorarios explicados y plazos.',
      'Equipo, preguntas frecuentes y contacto.',
    ],
    funciones: ['asistente "¿cuál es tu caso?" que termina en WhatsApp', 'preguntas frecuentes por área', 'agenda de primera consulta'],
  },
  gastronomia: {
    cliente: 'Alguien que decide dónde comer o pedir en minutos, mirando fotos, precios y opiniones en el celular.',
    paginas: ['Inicio con lo que los hace únicos', 'Carta con categorías y filtros (sin TACC, vegetariano)', 'Reservas con día, horario y personas', 'Eventos y grupos', 'Cómo llegar y horarios'],
    funciones: ['carta filtrable', 'reserva que termina en WhatsApp', 'pedido para retirar armado en WhatsApp', 'horario "abierto ahora"'],
  },
  belleza: {
    cliente: 'Alguien que elige por fotos de trabajos, precios y facilidad para sacar turno.',
    paginas: ['Inicio', 'Servicios con duración y precio desde', 'Trabajos (galería por servicio)', 'Turnos', 'Equipo', 'Preguntas y contacto'],
    funciones: ['turnos guiados por servicio que terminan en WhatsApp', 'galería filtrable', 'precios de ejemplo'],
  },
};
const GENERAL = {
  cliente: 'Un cliente que compara varias opciones en el celular y elige a quien le da confianza y le responde rápido.',
  paginas: [
    'Inicio: la promesa del negocio, para quién es y el contacto a mano.',
    'Servicios: una página o un bloque por servicio, con qué incluye y para quién es.',
    'Trabajos o casos: galería filtrable con fichas.',
    'Cómo trabajamos: los pasos, los plazos y cómo se paga.',
    'Precios o planes de ejemplo, si el rubro los publica.',
    'Preguntas frecuentes, quiénes somos y contacto con mapa y horarios.',
  ],
  funciones: ['presupuesto o turno guiado que termina en WhatsApp', 'filtros', 'calculadora si el rubro cobra por unidad'],
};

export function guionDe(nicho, enfoque) {
  return GUIONES[`${nicho}:${enfoque}`] || GUIONES[nicho] || GUIONES[NICHOS[nicho]?.cat] || GENERAL;
}

export function instruccionesPlantilla({ nicho = '', enfoque = '' } = {}) {
  const g = guionDe(nicho, enfoque);
  const rubro = nicho ? nombreRubro(nicho) : '[RUBRO]';
  const tipo = NICHOS[nicho]?.enfoques?.[enfoque]?.nombre;
  const categoria = CATEGORIAS[NICHOS[nicho]?.cat];
  return `Armá un sitio web completo para ${rubro.toLowerCase()}${tipo ? ` (${tipo.toLowerCase()})` : ''}${categoria ? `, del rubro ${categoria.toLowerCase()}` : ''}. No una landing de una sola pantalla: un sitio con varias páginas navegables y las funciones que tienen las mejores webs del rubro, para que el dueño lo abra en el celular y piense "esto es lo que necesito".

Referencias: [PEGÁ 3 A 6 LINKS DE LAS MEJORES WEBS DEL RUBRO]. Tomá de ellas qué páginas tienen, qué piden y qué muestran. Textos e imágenes, propios.

QUIÉN LA USA
${g.cliente}

PÁGINAS (todas en un solo archivo, con un menú que cambia de página sin recargar)
${g.paginas.map((p, i) => `${i + 1}. ${p}`).join('\n')}

FUNCIONES QUE TIENEN QUE ANDAR DE VERDAD (no imágenes de funciones)
${g.funciones.map((f) => `- ${f.charAt(0).toUpperCase()}${f.slice(1)}.`).join('\n')}

LO QUE HACE QUE EL CLIENTE ESCRIBA
- El contacto siempre a mano: un botón principal en la cabecera y, en el celular, una barra fija abajo con WhatsApp y Llamar.
- Cada calculadora, simulador, filtro o formulario termina en un mensaje de WhatsApp ya escrito con lo que eligió la persona.
- Responder las dudas antes de que aparezcan: precio, plazos, cómo se paga, garantías, qué pasa si algo sale mal.
- Confianza sin inventar: la calificación de Google, fotos, el proceso explicado paso a paso, un responsable a cargo.
- Que cada página termine con un próximo paso claro.

DISEÑO
- Que no parezca una plantilla: tipografías de Google Fonts con carácter, fotos grandes, aire, jerarquía clara y un solo color de marca.
- Perfecto en el celular (390 px de ancho): menú desplegable, tablas que se desplazan de costado, botones de 44 px o más.
- Animaciones suaves al aparecer que respeten prefers-reduced-motion.
- Accesible: contraste AA, textos alternativos, foco visible y todo usable con el teclado.

REGLAS TÉCNICAS (para que nuestro panel la adapte a cada negocio del rubro)
- Un solo archivo HTML con el CSS y el JavaScript adentro. Sin React ni frameworks, sin archivos aparte. Imágenes por link (por ejemplo, https://images.unsplash.com/photo-...?auto=format&fit=crop&w=1200&q=70), solo de fotos que existan.
- Navegación: cada página es un <section data-pagina="nombre"> y los links del menú son <a href="#nombre" data-ir="nombre">. Tu JavaScript atrapa esos clics (con preventDefault), muestra esa página y vuelve arriba. No navegues con location.hash ni con history: el sitio se muestra dentro de un iframe.
- Sin localStorage, cookies ni pedidos a otros servidores.
- Los formularios no se envían: arman el texto y abren el WhatsApp del botón principal (<a id="whatsapp-principal" href="https://wa.me/5491100000000">) con ?text= y el mensaje.
- Datos del negocio como campos entre llaves dobles: {{nombre}} (también en el <title> y en el pie), {{ciudad}}, {{direccion}}, {{telefono}}. El título principal es {{titulo|tu título}}, la bajada {{bajada|tu bajada}}, el botón principal {{boton|tu texto}} y el párrafo de quiénes somos {{sobre|tu texto}}. Lo que va después de la barra queda si el negocio no tiene uno propio.
- Servicios: {{servicio1|nombre}} y {{servicio1_texto|descripción}}, hasta el 6. Por qué elegirlos: {{diferencial1|título}} y {{diferencial1_texto|texto}}, hasta el 4. Preguntas frecuentes: {{pregunta1|pregunta}} y {{respuesta1|respuesta}}, hasta la 5. Escribí en cada uno un texto propio después de la barra.
- Lo que sobra si el negocio no tiene un dato lleva data-radar-si="campo" (por ejemplo, <article data-radar-si="servicio5">): se saca entero.
- País y moneda: <html lang="es" data-pais="{{pais|AR}}" data-moneda="{{moneda|USD}}">. Precios y cotizadores en esa moneda, formateados con Intl.NumberFormat, y con valores de referencia distintos por país (AR, ES, MX, US), marcados como "Valores de ejemplo".
- WhatsApp: links a https://wa.me/5491100000000 (con ?text= y un mensaje). Llamar: tel:+5491100000000.
- Lo que solo sirve con WhatsApp lleva data-solo-whatsapp y su alternativa para llamar, data-sin-whatsapp hidden. Si el botón principal no es de WhatsApp (el negocio no tiene), tu JavaScript saca lo primero y muestra lo segundo.
- Color: un solo color principal en la variable CSS --color-marca, con sus tonos (--marca-oscuro, --marca-claro, --marca-tenue) usados en botones, links y detalles.
- Logo: <span data-radar="logo">{{nombre}}</span>. Calificación de Google: <p data-radar-si="puntaje">{{puntaje}} ★ en Google, {{resenas}} reseñas</p>.
- Pie: © {{año}} {{nombre}} y <span data-radar-si="marca">Sitio diseñado por {{marca}}</span>.

HONESTIDAD (la ve el dueño: si algo suena falso, se pierde la venta)
- Nada de testimonios, años de trayectoria, cantidad de clientes u obras, premios, certificaciones ni matrículas inventados. Proyectos, fichas, unidades y precios, de ejemplo y marcados como ejemplo.
- Textos en español neutro: primera persona del plural e infinitivos, sin vos ni tú, para que sirva en Argentina, España y México.

Entregá el archivo completo, sin resumir partes ni dejar "...".`;
}
