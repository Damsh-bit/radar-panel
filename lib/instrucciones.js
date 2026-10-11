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
