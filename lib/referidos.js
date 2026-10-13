// Referidos de Maná: lo que se pregunta en el formulario "Hablemos" del sitio del estudio (Damsh-bit/mana,
// assets/js/hablemos.js). El servidor (api/referidos.js) solo guarda estas claves y el panel (app.js) muestra estos textos.
// Si el formulario suma una opción, va acá también: una clave desconocida se descarta al guardar.

export const PROYECTOS = {
  cero: 'Web desde cero',
  rediseno: 'Mejorar la web que tiene',
  landing: 'Landing page',
  tienda: 'Tienda online',
  plataforma: 'Plataforma a medida',
  nose: 'Todavía no sabe',
};

export const OBJETIVOS = {
  consultas: 'Que le escriban más clientes',
  vender: 'Vender online',
  imagen: 'Verse más profesional',
  automatizar: 'Ahorrar tiempo (turnos, pedidos, cotizaciones)',
  google: 'Aparecer en Google',
};

export const FUNCIONES = {
  whatsapp: 'Consultas por WhatsApp',
  turnos: 'Turnos o reservas',
  cotizador: 'Cotizador o calculadora',
  catalogo: 'Catálogo de productos o servicios',
  pagos: 'Pagos online',
  blog: 'Blog o novedades',
  idiomas: 'Varios idiomas',
  editar: 'Poder editarla él mismo',
  integraciones: 'Conectarla con otros sistemas',
};

export const CONTENIDOS = {
  logo: 'Logo',
  textos: 'Textos',
  fotos: 'Fotos',
  dominio: 'Dominio propio',
  nada: 'Nada todavía',
};

export const PRESUPUESTOS = {
  hasta500: 'Hasta USD 500',
  '500a1500': 'USD 500 a 1.500',
  '1500a3000': 'USD 1.500 a 3.000',
  '3000a6000': 'USD 3.000 a 6.000',
  mas6000: 'Más de USD 6.000',
  charlar: 'Prefiere charlarlo',
};

export const PLAZOS = {
  ya: 'Lo antes posible',
  mes: 'En un mes',
  trimestre: 'En 2 o 3 meses',
  sinapuro: 'Sin apuro',
};

export const PREFERENCIAS = {
  whatsapp: 'WhatsApp',
  email: 'Email',
  llamada: 'Llamada',
  video: 'Videollamada',
};

export const FUENTE = 'mana';
export const esReferido = (l) => l?.fuente === FUENTE;
