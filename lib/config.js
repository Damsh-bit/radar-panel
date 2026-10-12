// Países, zonas y rubros. Lo usan el servidor (búsquedas y análisis) y el panel, que lo importa tal cual.

// idiomas: el primero es el de siempre; con más de uno, el buscador ofrece el país en cada idioma.
// largo: dígitos del número nacional, para sumarle el prefijo cuando la web trae el WhatsApp sin código de país.
// whatsapp: si el negocio típico lo usa. Donde no (EE. UU., Canadá), la demo ofrece llamar.
// moneda: en la que se cotizan obras, propiedades y servicios caros (las plantillas la usan en cotizadores y precios).
export const PAISES = {
  AR: { nombre: 'Argentina', en: 'Argentina', corto: 'Argentina', idiomas: ['es'], prefijo: '54', largo: 10, whatsapp: true, moneda: 'USD' },
  ES: { nombre: 'España', en: 'Spain', corto: 'España', idiomas: ['es'], prefijo: '34', largo: 9, whatsapp: true, moneda: 'EUR',
    nota: 'En España la LSSI pide consentimiento previo para mandar publicidad por email o WhatsApp: lo más prudente es que el primer contacto sea una llamada.' },
  MX: { nombre: 'México', en: 'Mexico', corto: 'México', idiomas: ['es'], prefijo: '52', largo: 10, whatsapp: true, moneda: 'MXN' },
  US: { nombre: 'Estados Unidos', en: 'USA', corto: 'EE. UU.', idiomas: ['en', 'es'], prefijo: '1', largo: 10, whatsapp: false, moneda: 'USD',
    nota: 'En Estados Unidos WhatsApp se usa poco (salvo entre hispanos): conviene email o llamada. Los emails comerciales tienen que llevar una dirección postal y una forma de darse de baja (ley CAN-SPAM).',
    nota_es: 'Las búsquedas en español traen sobre todo negocios que atienden en español, pero no todos: mirá cada uno antes de escribirle.' },
  CA: { nombre: 'Canadá', en: 'Canada', corto: 'Canadá', idiomas: ['en'], prefijo: '1', largo: 10, whatsapp: false, moneda: 'CAD',
    nota: 'En Canadá la ley CASL permite escribir a un email publicado por el negocio solo si el mensaje tiene que ver con su actividad, y pide identificarse y ofrecer la baja. En Quebec conviene escribir en francés.' },
};

// especial: zona que solo se usa con "Todas las zonas" en los rubros que la piden (para no repetir ciudades).
export const ZONAS = {
  caba: { pais: 'AR', nombre: 'CABA', localidades: ['Palermo, CABA', 'Belgrano, CABA', 'Recoleta, CABA', 'Núñez, CABA', 'Caballito, CABA', 'Villa Urquiza, CABA', 'Puerto Madero, CABA', 'Microcentro, CABA'] },
  gba_norte: { pais: 'AR', nombre: 'GBA Norte', localidades: ['San Isidro, Buenos Aires', 'Vicente López, Buenos Aires', 'Tigre, Buenos Aires', 'Nordelta, Buenos Aires', 'Pilar, Buenos Aires', 'Escobar, Buenos Aires'] },
  gba_oeste: { pais: 'AR', nombre: 'GBA Oeste', localidades: ['Morón, Buenos Aires', 'Castelar, Buenos Aires', 'Ituzaingó, Buenos Aires', 'Haedo, Buenos Aires', 'Hurlingham, Buenos Aires', 'San Justo, Buenos Aires'] },
  gba_sur: { pais: 'AR', nombre: 'GBA Sur', localidades: ['Lomas de Zamora, Buenos Aires', 'Banfield, Buenos Aires', 'Adrogué, Buenos Aires', 'Lanús, Buenos Aires', 'Quilmes, Buenos Aires', 'Canning, Buenos Aires'] },
  la_plata: { pais: 'AR', nombre: 'La Plata y Costa Atlántica', localidades: ['La Plata, Buenos Aires', 'City Bell, Buenos Aires', 'Mar del Plata, Buenos Aires', 'Pinamar, Buenos Aires'] },
  cordoba: { pais: 'AR', nombre: 'Córdoba', localidades: ['Córdoba, Córdoba', 'Villa Carlos Paz, Córdoba', 'Río Cuarto, Córdoba', 'Villa María, Córdoba'] },
  santa_fe: { pais: 'AR', nombre: 'Rosario y Santa Fe', localidades: ['Rosario, Santa Fe', 'Funes, Santa Fe', 'Santa Fe, Santa Fe', 'Rafaela, Santa Fe'] },
  neuquen: { pais: 'AR', nombre: 'Neuquén y Alto Valle', localidades: ['Neuquén, Neuquén', 'Añelo, Neuquén', 'Plottier, Neuquén', 'Centenario, Neuquén', 'Rincón de los Sauces, Neuquén', 'Cipolletti, Río Negro'] },
  mendoza: { pais: 'AR', nombre: 'Mendoza', localidades: ['Mendoza, Mendoza', 'Luján de Cuyo, Mendoza', 'Godoy Cruz, Mendoza'] },
  san_juan: { pais: 'AR', nombre: 'San Juan', localidades: ['San Juan, San Juan'] },
  noa: { pais: 'AR', nombre: 'Tucumán y Salta', localidades: ['San Miguel de Tucumán, Tucumán', 'Yerba Buena, Tucumán', 'Salta, Salta', 'San Salvador de Jujuy, Jujuy'] },

  'es-madrid': { pais: 'ES', nombre: 'Madrid', localidades: ['Centro, Madrid', 'Salamanca, Madrid', 'Chamberí, Madrid', 'Chamartín, Madrid', 'Pozuelo de Alarcón, Madrid', 'Alcobendas, Madrid', 'Las Rozas de Madrid, Madrid', 'Getafe, Madrid'] },
  'es-barcelona': { pais: 'ES', nombre: 'Barcelona', localidades: ['Eixample, Barcelona', 'Gràcia, Barcelona', 'Sant Gervasi, Barcelona', "L'Hospitalet de Llobregat, Barcelona", 'Badalona, Barcelona', 'Sabadell, Barcelona', 'Terrassa, Barcelona', 'Sant Cugat del Vallès, Barcelona'] },
  'es-valencia': { pais: 'ES', nombre: 'Comunidad Valenciana', localidades: ['Valencia, Valencia', 'Alicante, Alicante', 'Elche, Alicante', 'Benidorm, Alicante', 'Castellón de la Plana, Castellón'] },
  'es-andalucia': { pais: 'ES', nombre: 'Andalucía', localidades: ['Sevilla, Sevilla', 'Málaga, Málaga', 'Marbella, Málaga', 'Granada, Granada', 'Córdoba, Córdoba', 'Cádiz, Cádiz'] },
  'es-norte': { pais: 'ES', nombre: 'País Vasco, Cantabria y Asturias', localidades: ['Bilbao, Vizcaya', 'San Sebastián, Guipúzcoa', 'Vitoria-Gasteiz, Álava', 'Santander, Cantabria', 'Oviedo, Asturias', 'Gijón, Asturias'] },
  'es-otras': { pais: 'ES', nombre: 'Otras ciudades de España', localidades: ['Zaragoza, Zaragoza', 'Murcia, Murcia', 'Valladolid, Valladolid', 'Palma, Islas Baleares', 'Las Palmas de Gran Canaria, Las Palmas', 'A Coruña, A Coruña'] },

  'mx-cdmx': { pais: 'MX', nombre: 'Ciudad de México y área metropolitana', localidades: ['Polanco, Ciudad de México', 'Condesa, Ciudad de México', 'Roma Norte, Ciudad de México', 'Del Valle, Ciudad de México', 'Coyoacán, Ciudad de México', 'Santa Fe, Ciudad de México', 'Ciudad Satélite, Estado de México', 'Interlomas, Estado de México'] },
  'mx-guadalajara': { pais: 'MX', nombre: 'Guadalajara', localidades: ['Guadalajara, Jalisco', 'Zapopan, Jalisco', 'Tlaquepaque, Jalisco', 'Puerto Vallarta, Jalisco'] },
  'mx-monterrey': { pais: 'MX', nombre: 'Monterrey', localidades: ['Monterrey, Nuevo León', 'San Pedro Garza García, Nuevo León', 'San Nicolás de los Garza, Nuevo León', 'Apodaca, Nuevo León', 'Santa Catarina, Nuevo León'] },
  'mx-bajio': { pais: 'MX', nombre: 'Bajío y centro', localidades: ['Querétaro, Querétaro', 'León, Guanajuato', 'San Luis Potosí, San Luis Potosí', 'Aguascalientes, Aguascalientes', 'Puebla, Puebla', 'Toluca, Estado de México'] },
  'mx-sureste': { pais: 'MX', nombre: 'Sureste', localidades: ['Mérida, Yucatán', 'Cancún, Quintana Roo', 'Playa del Carmen, Quintana Roo', 'Oaxaca, Oaxaca'] },
  'mx-norte': { pais: 'MX', nombre: 'Norte', localidades: ['Tijuana, Baja California', 'Chihuahua, Chihuahua', 'Ciudad Juárez, Chihuahua', 'Hermosillo, Sonora', 'Saltillo, Coahuila'] },
  'mx-golfo': { pais: 'MX', nombre: 'Golfo (petróleo)', localidades: ['Villahermosa, Tabasco', 'Ciudad del Carmen, Campeche', 'Tampico, Tamaulipas', 'Coatzacoalcos, Veracruz', 'Veracruz, Veracruz', 'Reynosa, Tamaulipas'] },

  'us-florida': { pais: 'US', nombre: 'Florida', localidades: ['Miami, FL', 'Hialeah, FL', 'Doral, FL', 'Fort Lauderdale, FL', 'Orlando, FL', 'Tampa, FL'] },
  'us-texas': { pais: 'US', nombre: 'Texas', localidades: ['Houston, TX', 'Dallas, TX', 'San Antonio, TX', 'Austin, TX', 'El Paso, TX', 'Fort Worth, TX'] },
  'us-california': { pais: 'US', nombre: 'California', localidades: ['Los Angeles, CA', 'San Diego, CA', 'San Jose, CA', 'Riverside, CA', 'Fresno, CA', 'Sacramento, CA'] },
  'us-nueva-york': { pais: 'US', nombre: 'Nueva York y Nueva Jersey', localidades: ['Manhattan, NY', 'Brooklyn, NY', 'Queens, NY', 'Bronx, NY', 'Newark, NJ', 'Jersey City, NJ'] },
  'us-chicago': { pais: 'US', nombre: 'Chicago', localidades: ['Chicago, IL', 'Aurora, IL', 'Naperville, IL', 'Joliet, IL'] },
  'us-suroeste': { pais: 'US', nombre: 'Suroeste', localidades: ['Phoenix, AZ', 'Tucson, AZ', 'Las Vegas, NV', 'Albuquerque, NM', 'Denver, CO'] },
  'us-sureste': { pais: 'US', nombre: 'Sureste', localidades: ['Atlanta, GA', 'Charlotte, NC', 'Raleigh, NC', 'Nashville, TN'] },
  'us-petroleo': { pais: 'US', nombre: 'Zonas petroleras', especial: true, localidades: ['Houston, TX', 'Midland, TX', 'Odessa, TX', 'Oklahoma City, OK', 'Bakersfield, CA', 'Williston, ND'] },

  'ca-toronto': { pais: 'CA', nombre: 'Toronto y alrededores', localidades: ['Toronto, ON', 'Mississauga, ON', 'Brampton, ON', 'Markham, ON', 'Vaughan, ON', 'Oakville, ON'] },
  'ca-ontario': { pais: 'CA', nombre: 'Otras ciudades de Ontario', localidades: ['Ottawa, ON', 'Hamilton, ON', 'London, ON', 'Kitchener, ON'] },
  'ca-vancouver': { pais: 'CA', nombre: 'Vancouver y Columbia Británica', localidades: ['Vancouver, BC', 'Surrey, BC', 'Burnaby, BC', 'Richmond, BC', 'Victoria, BC'] },
  'ca-alberta': { pais: 'CA', nombre: 'Alberta', localidades: ['Calgary, AB', 'Edmonton, AB', 'Red Deer, AB', 'Fort McMurray, AB'] },
  'ca-otras': { pais: 'CA', nombre: 'Praderas y Atlántico', localidades: ['Winnipeg, MB', 'Saskatoon, SK', 'Regina, SK', 'Halifax, NS'] },
};

export const CATEGORIAS = {
  construccion: 'Construcción e inmuebles',
  salud: 'Salud',
  profesionales: 'Legales y profesionales',
  industria: 'Industria y empresas',
  hogar: 'Hogar y oficios',
  gastronomia: 'Gastronomía y turismo',
  eventos: 'Eventos',
  belleza: 'Belleza y deporte',
  autos: 'Autos',
  educacion: 'Educación',
  comercios: 'Comercios',
};

// Rubros. tema: diseño y textos base de la demo (lib/temas.js). Búsquedas en Google Maps: es (español), en (inglés) y
// AR, ES o MX cuando el nombre cambia en ese país; las dos primeras son las del modo muestra.
// zonas: dónde se busca con "Todas las zonas" (si no hay ninguna de ese país, en todas). ia: contexto para Claude.
// enfoques: los tipos de negocio que hay dentro del rubro, para darle a cada uno la plantilla de demo que mejor le queda
// (enfoqueDe). claves: palabras que lo delatan en su nombre o en su web.
export const NICHOS = {
  // Construcción e inmuebles
  construccion: {
    nombre: 'Constructoras y desarrolladoras', cat: 'construccion', tema: 'construccion',
    zonas: ['caba', 'gba_norte', 'gba_oeste', 'gba_sur', 'neuquen'],
    es: ['constructora', 'empresa de construcción', 'desarrolladora inmobiliaria', 'estudio de arquitectura y construcción'],
    AR: ['constructora', 'desarrolladora inmobiliaria', 'empresa de construcción', 'estudio de arquitectura y construcción', 'construcción steel frame'],
    ES: ['constructora', 'empresa de construcción', 'promotora inmobiliaria', 'estudio de arquitectura'],
    en: ['general contractor', 'home builder', 'construction company', 'design build firm'],
    oferta: { paquete: 'Web institucional con obras + landing por emprendimiento', precio_usd: '900–1.800 la web / 400–800 cada landing de emprendimiento', plan_mensual_usd: '40–80' },
    ia: 'Constructoras, desarrolladoras y estudios que proyectan y construyen. Venden obras o unidades de alto valor (decenas o cientos de miles de dólares). Lo que les importa: mostrar obras terminadas y en curso, transmitir solidez y trayectoria, y recibir consultas. Cada emprendimiento nuevo necesita su propia landing.',
    enfoques: {
      desarrollos: {
        nombre: 'Desarrolladora: vende unidades, lotes o emprendimientos',
        ia: 'Desarrolla y vende sus propios emprendimientos (departamentos, casas en barrio, lotes o locales). Su cliente compra para vivir o para invertir: le importan la ubicación, las unidades disponibles, la financiación, el avance de obra y la seriedad de quien construye.',
        claves: /desarroll|emprendimiento|fideicomiso|\bpozo\b|promotora|promoci[oó]n|inmobiliari|propiedades|lote(?:o|s)\b|barrio|\btorres?\b|residencias|condominio|developer|real estate/i,
      },
      viviendas: {
        nombre: 'Viviendas y obra a medida para familias (llave en mano, steel frame, ampliaciones)',
        ia: 'Construye casas y obras a medida para particulares: llave en mano, en sistema tradicional, steel frame o en seco, ampliaciones y reformas. Su cliente es una familia que invierte los ahorros de su vida: necesita saber cuánto cuesta, cuánto tarda, cómo se paga y poder seguir la obra.',
        claves: /vivienda|\bcasas?\b|llave en mano|steel ?frame|construcci[oó]n en seco|en seco\b|modular|prefabricad|wood ?frame|reforma|remodela|refacci|ampliaci|alba[ñn]il|home ?builder|custom home|homes?\b|\bhouses?\b/i,
      },
      empresas: {
        nombre: 'Constructora de obras para empresas, industria y obra pública',
        ia: 'Hace obras para empresas, industrias, comercios u organismos: naves y plantas, locales, oficinas, obra civil e infraestructura. Su cliente es un gerente o un comprador que pide cotización: le importan la capacidad, los plazos, la seguridad en obra, la documentación y las obras hechas.',
        claves: /industrial|\bnaves?\b|galp[oó]n|obra p[uú]blica|ingenier[ií]a|obras? civil|montaje|licitaci|infraestructura|portuari|petrol|vaca muerta|\boil\b|miner[ií]a|\bvial\b|hidr[aá]ulic|corporativ|comercial|general contractor|commercial/i,
      },
    },
  },
  reformas: {
    nombre: 'Reformas y remodelaciones', cat: 'construccion', tema: 'construccion',
    es: ['empresa de remodelaciones', 'reformas de casas', 'remodelación de cocinas y baños'],
    ES: ['empresa de reformas', 'reformas integrales', 'reforma de cocinas y baños'],
    en: ['remodeling contractor', 'kitchen and bath remodeling', 'home renovation company'],
    ia: 'Empresas que reforman casas, cocinas y baños. El cliente es un particular que pide varios presupuestos y elige por fotos de trabajos anteriores, reseñas y rapidez para responder.',
  },
  arquitectura: {
    nombre: 'Arquitectura e interiorismo', cat: 'construccion', tema: 'construccion',
    es: ['estudio de arquitectura', 'arquitecto', 'diseño de interiores'],
    ES: ['estudio de arquitectura', 'arquitecto', 'interiorismo'],
    MX: ['despacho de arquitectura', 'arquitecto', 'diseño de interiores'],
    en: ['architecture firm', 'residential architect', 'interior designer'],
    oferta: { paquete: 'Web portfolio con proyectos, modelo 3D y presupuestador', precio_usd: '900–1.800', plan_mensual_usd: '40–80' },
    ia: 'Arquitectos y diseñadores de interiores. Venden con el portfolio: necesitan mostrar proyectos con buenas fotos, explicar cómo trabajan y recibir consultas de proyectos nuevos.',
    // En empate gana el primero: lo corporativo y el interiorismo se nombran solos; "estudio de arquitectura" es lo general.
    enfoques: {
      corporativo: {
        nombre: 'Arquitectura corporativa y comercial (oficinas, locales, gastronomía, hotelería)',
        ia: 'Estudio que proyecta y dirige obras para empresas: oficinas, locales, restaurantes, hoteles, consultorios o naves. Su cliente es un gerente o un dueño de negocio que compara estudios por casos con resultados, plazos cumplidos, presupuesto controlado y que le resuelvan la habilitación.',
        claves: /corporativ|oficinas?\b|arquitectura comercial|espacios? comercial|\bcomercial(?:es)?\b|retail|\blocal(?:es)?\b|gastron[oó]mic|restaurant|\bhotel|hoteler|franquicia|\bstands?\b|workplace|industrial|\bnaves?\b|office|commercial|hospitality|workspace/i,
      },
      interiorismo: {
        nombre: 'Interiorismo y reformas (diseño de interiores, cocinas, baños, reformas integrales)',
        ia: 'Estudio de interiorismo o de reformas: diseño de interiores, cocinas, baños, muebles a medida y reformas de casas y departamentos. Su cliente es una familia que quiere ver antes y después, entender el estilo, cuánto cuesta reformar y cuánto tarda la obra.',
        claves: /interiorismo|interiores|interior design|decoraci[oó]n|reformas?\b|remodela|refacci|renovaci|cocinas?\b|ba[ñn]os?\b|ambientaci|home staging|amoblamiento|muebles a medida|remodel|renovation/i,
      },
      residencial: {
        nombre: 'Estudio residencial y de autor (casas, obra nueva, ampliaciones)',
        ia: 'Estudio de arquitectura que proyecta casas y ampliaciones y dirige la obra. Su cliente es una familia o un inversor con un terreno o una casa: quiere ver obra construida, entender cómo trabaja el estudio, cuánto cuestan la obra y los honorarios, y empezar con una primera reunión.',
        claves: /vivienda|\bcasas\b|residencial|unifamiliar|obra nueva|ampliaci|steel ?fram|\bcountry\b|barrio cerrado|\bquintas?\b|chalet|direcci[oó]n de obra|construcci[oó]n|\bhouses?\b|residential|custom home/i,
      },
    },
  },
  piscinas: {
    nombre: 'Piscinas', cat: 'construccion', tema: 'construccion',
    es: ['construcción de piscinas', 'mantenimiento de piscinas'],
    AR: ['construcción de piletas', 'piletas de natación'],
    MX: ['construcción de albercas', 'mantenimiento de albercas'],
    en: ['pool builder', 'pool service'],
    ia: 'Empresas que construyen y mantienen piscinas. Ticket alto y estacional: el cliente mira fotos de obras terminadas, plazos y formas de pago.',
  },
  inmobiliarias: {
    nombre: 'Inmobiliarias', cat: 'construccion', tema: 'inmobiliaria',
    es: ['inmobiliaria', 'bienes raíces'],
    AR: ['inmobiliaria', 'venta de propiedades'],
    ES: ['inmobiliaria', 'agencia inmobiliaria'],
    en: ['real estate agency', 'realtor', 'real estate broker'],
    ia: 'Inmobiliarias y agentes. Captan propietarios que quieren vender o alquilar y compradores que buscan propiedades. La web tiene que mostrar propiedades, generar confianza en la zona y recibir pedidos de tasación.',
  },
  administracion: {
    nombre: 'Administración de propiedades', cat: 'construccion', tema: 'inmobiliaria',
    es: ['administración de condominios', 'administración de inmuebles'],
    AR: ['administración de consorcios', 'administrador de consorcios'],
    ES: ['administrador de fincas', 'gestión de alquileres'],
    en: ['property management company', 'HOA management company'],
    ia: 'Administradores de edificios, consorcios, fincas o propiedades en alquiler. Contratos recurrentes de varios años: los eligen por transparencia, respuesta rápida y referencias.',
  },

  // Salud
  salud: {
    nombre: 'Salud privada de alto ticket', cat: 'salud', tema: 'salud',
    zonas: ['caba', 'gba_norte', 'gba_oeste', 'gba_sur', 'neuquen'],
    es: ['implantes dentales', 'clínica odontológica', 'cirujano plástico', 'medicina estética', 'ortodoncia invisible'],
    ES: ['implantes dentales', 'clínica dental', 'cirujano plástico', 'medicina estética', 'ortodoncia invisible'],
    MX: ['implantes dentales', 'clínica dental', 'cirujano plástico', 'medicina estética', 'ortodoncia invisible'],
    en: ['dental implants', 'cosmetic dentist', 'plastic surgeon', 'med spa', 'invisalign provider'],
    oferta: { paquete: 'Web con tratamientos + turnos por WhatsApp', precio_usd: '700–1.400', plan_mensual_usd: '30–60' },
    ia: 'Odontología de implantes y ortodoncia, cirugía plástica y medicina estética. El paciente paga de su bolsillo, compara opciones online y mira reseñas antes de pedir turno. La publicidad en salud tiene restricciones: nunca prometer resultados, no inventar testimonios ni usar fotos de antes y después sin consentimiento.',
    // En empate gana el primero: cirugía y medicina estética antes que los tipos de clínica dental.
    enfoques: {
      cirugia: {
        nombre: 'Cirugía plástica',
        ia: 'Cirujano o clínica de cirugía plástica y estética. Su paciente investiga mucho antes de una cirugía: quiere conocer al cirujano, entender el procedimiento, la recuperación y el costo, y sentirse seguro.',
        claves: /cirug[ií]a pl[aá]stica|cirujan[oa] pl[aá]stic|pl[aá]stica|lipo|rinoplast|mamoplast|mamari|abdominoplast|blefaroplast|lifting|plastic surg|breast|tummy|rhinoplast/i,
      },
      estetica: {
        nombre: 'Medicina estética (tratamientos sin cirugía)',
        ia: 'Centro de medicina estética: toxina botulínica, rellenos, láser, tratamientos faciales y corporales sin cirugía. Su paciente compara tratamientos, precios y profesionales, y reserva por mensaje.',
        claves: /medicina est[eé]tica|m[eé]dic[oa] est[eé]tic|botox|toxina botul|hialur[oó]nico|rellenos|mesoterapia|peeling|hilos tensores|depilaci[oó]n|rejuvenec|med ?spa|aesthetic medicine|injectables|filler/i,
      },
      implantes: {
        nombre: 'Clínica dental de implantes y rehabilitación oral',
        ia: 'Clínica dental enfocada en implantes, carga inmediata, prótesis fijas e injertos. Su paciente suele ser un adulto que perdió dientes o usa dentadura: le importan el costo y las cuotas, cuánto tarda, si duele y la seriedad del equipo.',
        claves: /implant|carga inmediata|all[- ]?on|rehabilitaci[oó]n oral|pr[oó]tesis|dentaduras?|maxilofacial|cirug[ií]a (?:oral|bucal|maxilo)|injerto|elevaci[oó]n de seno|periodonc|dientes fijos|tomograf|denture|oral surg/i,
      },
      sonrisa: {
        nombre: 'Estética dental y ortodoncia (carillas, blanqueamiento, alineadores)',
        ia: 'Consultorio de estética dental y ortodoncia: diseño de sonrisa, carillas, blanqueamiento, alineadores invisibles y brackets estéticos. Su paciente es joven o adulto, mira fotos y redes, compara precios y quiere un resultado natural, a veces para una fecha.',
        claves: /est[eé]tica|dise[ñn]o de sonrisa|sonrisa|sonr[ií]|smil|carillas|blanqueamiento|ortodonc|alineador|invisalign|invisible|brackets|veneer|whitening|orthodont|cosmetic/i,
      },
      integral: {
        nombre: 'Centro odontológico integral (familias, coberturas, guardia, sedes)',
        ia: 'Centro odontológico con todas las especialidades, a veces con varias sedes: controles, chicos, ortodoncia, implantes y urgencias. Su paciente es una familia que busca turno rápido, cerca, con su cobertura y atención de urgencias.',
        claves: /integral|guardia|urgencia|24 ?h|\bsedes?\b|sucursal|obras? sociales?|prepaga|cobertura|odontopediatr|ni[ñn]os|familia|general|policl|centro odontol[oó]gico|family|pediatric|emergency|walk-?in/i,
      },
    },
  },
  odontologia: {
    nombre: 'Odontología general', cat: 'salud', tema: 'salud',
    es: ['dentista', 'consultorio dental'],
    AR: ['odontólogo', 'consultorio odontológico'],
    ES: ['dentista', 'clínica dental'],
    en: ['dentist', 'family dentist', 'pediatric dentist'],
    ia: 'Dentistas y consultorios de odontología general. Pacientes que buscan cerca de casa o del trabajo y eligen por reseñas, coberturas o seguros que aceptan y facilidad para pedir turno. Nunca prometer resultados.',
  },
  centros_medicos: {
    nombre: 'Clínicas y consultorios médicos', cat: 'salud', tema: 'salud',
    es: ['centro médico', 'clínica privada', 'consultorio médico'],
    ES: ['centro médico', 'clínica privada', 'policlínica'],
    MX: ['clínica', 'consultorio médico', 'hospital privado'],
    en: ['medical clinic', 'urgent care', 'primary care physician'],
    ia: 'Centros médicos y consultorios privados, a veces con varias especialidades. Pacientes que buscan especialista y turno rápido: importan las especialidades, las coberturas y cómo pedir turno. Nunca prometer resultados.',
  },
  kinesiologia: {
    nombre: 'Kinesiología y fisioterapia', cat: 'salud', tema: 'salud',
    es: ['fisioterapia', 'centro de rehabilitación'],
    AR: ['kinesiología', 'kinesiólogo'],
    ES: ['fisioterapia', 'fisioterapeuta'],
    en: ['physical therapy', 'physiotherapy clinic', 'chiropractor'],
    ia: 'Kinesiólogos, fisioterapeutas, quiroprácticos y centros de rehabilitación. Pacientes con dolor o lesiones que buscan cerca y rápido; valoran la especialidad (deportiva, traumatológica), las coberturas y los turnos.',
  },
  psicologia: {
    nombre: 'Psicología y salud mental', cat: 'salud', tema: 'salud',
    es: ['psicólogo', 'centro de psicología'],
    MX: ['psicólogo', 'terapia psicológica'],
    en: ['therapist', 'counseling center', 'psychologist'],
    ia: 'Psicólogos y centros de terapia. Tema sensible: tono cálido y discreto, sin prometer resultados. La gente elige por especialidad, modalidad (online o presencial) y facilidad para el primer contacto.',
  },
  oftalmologia: {
    nombre: 'Oftalmología', cat: 'salud', tema: 'salud',
    es: ['oftalmólogo', 'clínica oftalmológica'],
    en: ['ophthalmologist', 'eye doctor', 'lasik surgeon'],
    ia: 'Oftalmólogos y clínicas de la vista: controles, cirugía refractiva y de cataratas. Pacientes que comparan profesionales y tecnología; nunca prometer resultados.',
  },
  veterinarias: {
    nombre: 'Veterinarias', cat: 'salud', tema: 'salud',
    es: ['veterinaria', 'clínica veterinaria'],
    en: ['veterinarian', 'animal hospital'],
    ia: 'Veterinarias y clínicas para mascotas. Los dueños eligen por cercanía, reseñas, guardia o urgencias y servicios (vacunas, cirugías, peluquería). Tono cálido.',
  },

  // Legales y profesionales
  legal: {
    nombre: 'Estudios jurídicos por especialidad', cat: 'profesionales', tema: 'legal',
    zonas: ['caba', 'gba_norte', 'gba_oeste', 'gba_sur', 'neuquen'],
    es: ['despacho de abogados', 'abogado laboral', 'abogado de familia', 'abogado penalista', 'abogado de herencias'],
    AR: ['estudio jurídico sucesiones', 'abogado laboral', 'abogado accidentes de tránsito', 'estudio jurídico empresarial', 'abogado de familia'],
    ES: ['abogado laboralista', 'abogado de familia', 'abogado de herencias', 'abogado de accidentes de tráfico', 'despacho de abogados'],
    MX: ['despacho de abogados', 'abogado laboral', 'abogado familiar', 'abogado penalista', 'abogado corporativo'],
    en: ['personal injury lawyer', 'family law attorney', 'estate planning attorney', 'employment lawyer', 'business attorney'],
    oferta: { paquete: 'Web por especialidad con consulta inicial por WhatsApp', precio_usd: '600–1.200', plan_mensual_usd: '30–60' },
    ia: 'Estudios jurídicos y abogados en especialidades donde un caso vale mucho (sucesiones o herencias, laboral, accidentes, empresarial, familia). La gente busca por especialidad y zona y elige por claridad y confianza. Las normas de ética profesional prohíben garantizar resultados y la captación agresiva: el tono tiene que ser sobrio.',
  },
  inmigracion: {
    nombre: 'Abogados de inmigración', cat: 'profesionales', tema: 'legal',
    es: ['abogado de inmigración', 'trámites migratorios'],
    ES: ['abogado de extranjería', 'extranjería'],
    en: ['immigration lawyer', 'immigration attorney'],
    ia: 'Abogados de inmigración y extranjería: visas, residencias, ciudadanía. Clientes con urgencia y miedo que necesitan claridad y confianza; muchas veces buscan en su propio idioma. Nunca prometer resultados.',
  },
  notarias: {
    nombre: 'Escribanías y notarías', cat: 'profesionales', tema: 'legal',
    es: ['notaría', 'notario'],
    AR: ['escribanía', 'escribano'],
    en: ['notary public', 'mobile notary'],
    ia: 'Escribanías y notarías: escrituras, poderes, sucesiones, sociedades. Clientes que necesitan un trámite seguro; eligen por cercanía, rapidez y claridad sobre aranceles y requisitos.',
  },
  contadores: {
    nombre: 'Contadores y asesorías', cat: 'profesionales', tema: 'profesional',
    es: ['despacho contable', 'contador público'],
    AR: ['estudio contable', 'contador público'],
    ES: ['asesoría fiscal', 'gestoría', 'asesoría contable'],
    en: ['accountant', 'CPA firm', 'bookkeeping service', 'tax preparation'],
    ia: 'Contadores, asesorías fiscales y gestorías. Venden un servicio mensual de varios años a pymes, autónomos y particulares. Importan la confianza, la especialización (impuestos, sueldos, sociedades) y una forma fácil de pedir una reunión.',
  },
  seguros: {
    nombre: 'Seguros', cat: 'profesionales', tema: 'profesional',
    es: ['agente de seguros', 'agencia de seguros'],
    AR: ['productor de seguros', 'broker de seguros'],
    ES: ['correduría de seguros', 'agente de seguros'],
    en: ['insurance agency', 'insurance broker'],
    ia: 'Productores, agentes y corredores de seguros. Venden pólizas que se renuevan cada año: la web tiene que generar confianza, explicar qué seguros ofrecen y pedir cotizaciones rápido.',
  },
  comercio_exterior: {
    nombre: 'Comercio exterior y aduanas', cat: 'profesionales', tema: 'profesional',
    es: ['agente aduanal', 'comercio exterior'],
    AR: ['despachante de aduana', 'comercio exterior'],
    ES: ['agente de aduanas', 'transitario'],
    en: ['customs broker', 'freight forwarder'],
    ia: 'Despachantes, agentes de aduana y transitarios. Sus clientes son empresas que importan o exportan: buscan experiencia, rapidez y claridad en los costos.',
  },

  // Industria y empresas
  energia: {
    nombre: 'Proveedores de energía y minería (B2B)', cat: 'industria', tema: 'energia',
    zonas: ['neuquen', 'mendoza', 'san_juan', 'mx-golfo', 'us-petroleo', 'ca-alberta'],
    es: ['servicios petroleros', 'proveedor minero', 'metalúrgica industrial', 'ingeniería industrial'],
    AR: ['servicios petroleros', 'empresa de servicios oil and gas', 'metalúrgica industrial', 'transporte de cargas pesadas', 'proveedor minero', 'ingeniería industrial'],
    MX: ['servicios petroleros', 'proveedor minero', 'metalmecánica industrial', 'ingeniería industrial'],
    en: ['oilfield services', 'oil and gas services company', 'industrial fabrication', 'heavy haul trucking', 'mining supplier'],
    oferta: { paquete: 'Web institucional B2B bilingüe', precio_usd: '1.500–3.000', plan_mensual_usd: '60–120' },
    ia: 'Pymes proveedoras de operadoras de petróleo, gas y minería. Venden contratos grandes a empresas. Su web la miran compradores, áreas de compras y socios extranjeros: necesitan mostrar capacidades, equipos, certificaciones (ISO, habilitaciones), seguridad y clientes, idealmente en dos idiomas.',
  },
  industria: {
    nombre: 'Fábricas y talleres industriales', cat: 'industria', tema: 'energia',
    es: ['metalmecánica', 'taller de mecanizado', 'fábrica'],
    AR: ['metalúrgica', 'taller de mecanizado', 'fábrica'],
    ES: ['taller de mecanizado', 'empresa metalúrgica', 'calderería'],
    MX: ['maquinados industriales', 'metalmecánica', 'fábrica'],
    en: ['machine shop', 'metal fabrication', 'manufacturer'],
    ia: 'Fábricas, metalúrgicas y talleres industriales que venden a otras empresas. Su web la mira el área de compras: capacidades, maquinaria, certificaciones, clientes y un pedido de cotización simple.',
  },
  logistica: {
    nombre: 'Logística y transporte', cat: 'industria', tema: 'energia',
    es: ['empresa de transporte de carga', 'empresa de logística'],
    AR: ['transporte de cargas', 'empresa de logística', 'depósito logístico'],
    ES: ['empresa de transporte de mercancías', 'empresa de logística'],
    MX: ['transporte de carga', 'empresa de logística', 'fletes'],
    en: ['trucking company', 'logistics company', 'freight carrier'],
    ia: 'Empresas de transporte de cargas y logística que venden a otras empresas. Importan la cobertura, la flota, la seguridad, el seguimiento de envíos y la cotización rápida.',
  },
  agro: {
    nombre: 'Agro y maquinaria agrícola', cat: 'industria', tema: 'energia',
    es: ['maquinaria agrícola', 'insumos agrícolas'],
    AR: ['maquinaria agrícola', 'agronomía', 'acopio de granos'],
    ES: ['maquinaria agrícola', 'suministros agrícolas'],
    en: ['farm equipment dealer', 'agricultural supply store'],
    ia: 'Concesionarios de maquinaria agrícola, agronomías y proveedores de insumos para el campo. Clientes productores que comparan equipos, financiación y servicio técnico.',
  },

  // Hogar y oficios
  plomeria: {
    nombre: 'Plomería', cat: 'hogar', tema: 'hogar',
    es: ['plomero', 'plomería'],
    ES: ['fontanero', 'fontanería'],
    en: ['plumber', 'plumbing company'],
    ia: 'Plomeros y empresas de plomería. Mucho trabajo urgente: el cliente llama al primero que le genera confianza. Importan el teléfono a la vista, la zona que cubren, las urgencias y las reseñas.',
  },
  electricistas: {
    nombre: 'Electricistas', cat: 'hogar', tema: 'hogar',
    es: ['electricista', 'instalaciones eléctricas'],
    en: ['electrician', 'electrical contractor'],
    ia: 'Electricistas y empresas de instalaciones eléctricas para casas, comercios y obras. Importan las urgencias, la seguridad, las habilitaciones que tengan y el presupuesto claro.',
  },
  climatizacion: {
    nombre: 'Aire acondicionado y calefacción', cat: 'hogar', tema: 'hogar',
    es: ['aire acondicionado', 'climatización', 'calefacción'],
    AR: ['instalación de aire acondicionado', 'service de aire acondicionado', 'calefacción'],
    ES: ['climatización', 'instalación de aire acondicionado', 'calefacción'],
    MX: ['instalación de minisplit', 'aire acondicionado', 'refrigeración'],
    en: ['HVAC contractor', 'air conditioning repair', 'furnace repair'],
    ia: 'Instaladores y técnicos de aire acondicionado y calefacción. Trabajo estacional con picos de urgencia y contratos de mantenimiento con empresas. Importan la rapidez, las marcas con las que trabajan y el presupuesto.',
  },
  cerrajeria: {
    nombre: 'Cerrajerías', cat: 'hogar', tema: 'hogar',
    es: ['cerrajero', 'cerrajería'],
    en: ['locksmith', 'emergency locksmith'],
    ia: 'Cerrajeros. Casi todo es urgente y se decide por teléfono en minutos: importan el número bien visible, la zona que cubren, el horario y la confianza.',
  },
  techos: {
    nombre: 'Techos e impermeabilización', cat: 'hogar', tema: 'hogar',
    es: ['impermeabilización', 'reparación de techos'],
    AR: ['impermeabilización de techos', 'techista'],
    ES: ['impermeabilización', 'reparación de tejados'],
    en: ['roofing contractor', 'roof repair'],
    ia: 'Techistas y empresas de impermeabilización. Trabajos de ticket medio y alto, muchas veces después de una filtración: importan las fotos de trabajos, la garantía que ofrezcan y la rapidez para presupuestar.',
  },
  pintura: {
    nombre: 'Pintores', cat: 'hogar', tema: 'hogar',
    es: ['pintor de casas', 'empresa de pintura'],
    AR: ['pintor de obra', 'empresa de pintura'],
    ES: ['pintor', 'empresa de pintura'],
    en: ['house painter', 'painting contractor'],
    ia: 'Pintores y empresas de pintura para casas, edificios y comercios. El cliente compara presupuestos y fotos de trabajos; valora la prolijidad y el cumplimiento de plazos.',
  },
  jardineria: {
    nombre: 'Jardinería y paisajismo', cat: 'hogar', tema: 'hogar',
    es: ['jardinería', 'paisajismo'],
    AR: ['paisajismo', 'mantenimiento de jardines'],
    en: ['landscaping company', 'lawn care service'],
    ia: 'Jardineros y paisajistas: diseño de jardines y mantenimiento periódico. Abono mensual con clientes que repiten: importan las fotos de trabajos, la zona que cubren y la confianza.',
  },
  limpieza: {
    nombre: 'Limpieza', cat: 'hogar', tema: 'hogar',
    es: ['empresa de limpieza', 'servicio de limpieza'],
    en: ['cleaning service', 'house cleaning service', 'commercial cleaning company'],
    ia: 'Empresas de limpieza para casas, oficinas y edificios. Contratos recurrentes: importan la confianza en el personal, los servicios, la zona y pedir presupuesto fácil.',
  },
  plagas: {
    nombre: 'Control de plagas', cat: 'hogar', tema: 'hogar',
    es: ['control de plagas', 'fumigación'],
    AR: ['fumigación', 'control de plagas'],
    ES: ['control de plagas', 'desinsectación'],
    en: ['pest control', 'exterminator'],
    ia: 'Empresas de control de plagas y fumigación para casas, comercios y empresas. Urgencia y discreción; los comercios necesitan certificados para habilitaciones.',
  },
  mudanzas: {
    nombre: 'Mudanzas y fletes', cat: 'hogar', tema: 'hogar',
    es: ['empresa de mudanzas', 'mudanzas'],
    AR: ['mudanzas', 'fletes y mudanzas'],
    MX: ['mudanzas', 'fletes y mudanzas'],
    en: ['moving company', 'movers'],
    ia: 'Empresas de mudanzas y fletes. El cliente pide varios presupuestos y elige por confianza (que no se rompa nada), precio claro y reseñas.',
  },
  solar: {
    nombre: 'Energía solar', cat: 'hogar', tema: 'hogar',
    es: ['paneles solares', 'instalación de paneles solares'],
    ES: ['placas solares', 'instalación de placas solares'],
    en: ['solar installer', 'solar panel company'],
    ia: 'Instaladores de paneles solares para casas y empresas. Ticket alto y decisión pensada: el cliente quiere entender ahorro, financiación y garantía; la web tiene que pedir datos para un estudio a medida. No inventar cifras de ahorro.',
  },
  aberturas: {
    nombre: 'Aberturas, vidrios y cerramientos', cat: 'hogar', tema: 'hogar',
    es: ['ventanas de aluminio', 'vidriería'],
    AR: ['aberturas de aluminio', 'vidriería', 'cerramientos'],
    ES: ['carpintería de aluminio', 'cristalería', 'cerramientos'],
    MX: ['cancelería de aluminio', 'vidriería'],
    en: ['window installation company', 'glass company'],
    ia: 'Fabricantes e instaladores de ventanas, puertas, vidrios y cerramientos. Ticket medio y alto: importan las fotos de trabajos, los materiales y el presupuesto.',
  },
  carpinteria: {
    nombre: 'Carpintería y muebles a medida', cat: 'hogar', tema: 'hogar',
    es: ['carpintería', 'muebles a medida'],
    MX: ['carpintería', 'muebles sobre diseño'],
    en: ['custom cabinets', 'custom furniture maker'],
    ia: 'Carpinterías y fabricantes de muebles a medida (cocinas, placares o armarios, vestidores). Venden con fotos de trabajos terminados y presupuesto personalizado.',
  },
  seguridad: {
    nombre: 'Seguridad y alarmas', cat: 'hogar', tema: 'hogar',
    es: ['empresa de seguridad', 'cámaras de seguridad'],
    AR: ['empresa de seguridad privada', 'alarmas y monitoreo'],
    ES: ['empresa de seguridad', 'instalación de alarmas'],
    MX: ['empresa de seguridad privada', 'cámaras de seguridad'],
    en: ['security company', 'alarm system installer', 'security camera installation'],
    ia: 'Empresas de seguridad, alarmas y cámaras para casas, comercios y empresas, con abono mensual. La confianza, el tiempo de respuesta y el monitoreo son clave.',
  },

  // Gastronomía y turismo
  restaurantes: {
    nombre: 'Restaurantes', cat: 'gastronomia', tema: 'gastronomia',
    es: ['restaurante', 'restaurante familiar'],
    AR: ['restaurante', 'parrilla', 'bodegón'],
    ES: ['restaurante', 'asador'],
    MX: ['restaurante', 'restaurante de mariscos'],
    en: ['restaurant', 'family restaurant', 'steakhouse'],
    ia: 'Restaurantes. Mucha gente los encuentra en Google Maps e Instagram: la web tiene que mostrar carta, fotos, horarios, ubicación y cómo reservar o pedir.',
  },
  cafeterias: {
    nombre: 'Cafeterías y panaderías', cat: 'gastronomia', tema: 'gastronomia',
    es: ['cafetería', 'panadería', 'pastelería'],
    en: ['coffee shop', 'bakery', 'cake shop'],
    ia: 'Cafeterías, panaderías y pastelerías. Además del local, venden tortas por encargo y catering para empresas: la web tiene que mostrar productos, horarios y cómo encargar.',
  },
  hoteles: {
    nombre: 'Hoteles y alojamientos', cat: 'gastronomia', tema: 'turismo',
    es: ['hotel boutique', 'hotel', 'cabañas'],
    AR: ['hotel boutique', 'cabañas', 'apart hotel'],
    ES: ['hotel boutique', 'casa rural', 'hostal'],
    en: ['boutique hotel', 'inn', 'bed and breakfast'],
    ia: 'Hoteles chicos, cabañas y alojamientos. Dependen de Booking y Airbnb y les pagan comisión: una web con reserva directa les ahorra plata. Importan las fotos, la ubicación, las tarifas y la disponibilidad.',
  },
  agencias_viajes: {
    nombre: 'Agencias de viajes y excursiones', cat: 'gastronomia', tema: 'turismo',
    es: ['agencia de viajes', 'excursiones'],
    MX: ['agencia de viajes', 'tours'],
    en: ['travel agency', 'tour operator'],
    ia: 'Agencias de viajes y operadores de excursiones. Compiten con las plataformas grandes: su ventaja es la atención personal y los paquetes armados. Importan los destinos, la confianza y la consulta rápida.',
  },

  // Eventos
  salones: {
    nombre: 'Salones de eventos', cat: 'eventos', tema: 'eventos',
    es: ['salón de eventos', 'salón de fiestas'],
    ES: ['salón de celebraciones', 'finca para bodas'],
    MX: ['salón de eventos', 'jardín de eventos'],
    en: ['event venue', 'banquet hall', 'wedding venue'],
    ia: 'Salones y quintas para fiestas, bodas y eventos de empresa. Ticket alto, decisión con meses de anticipación: importan las fotos, la capacidad, los paquetes y consultar fechas libres.',
  },
  catering: {
    nombre: 'Catering', cat: 'eventos', tema: 'eventos',
    es: ['catering', 'servicio de catering'],
    MX: ['banquetes', 'catering'],
    en: ['catering company', 'caterer'],
    ia: 'Empresas de catering para eventos sociales y corporativos. Venden con fotos, menús y paquetes por cantidad de invitados.',
  },
  fotografia: {
    nombre: 'Fotografía y video', cat: 'eventos', tema: 'eventos',
    es: ['fotógrafo de bodas', 'estudio fotográfico'],
    AR: ['fotógrafo de casamientos', 'estudio fotográfico'],
    en: ['wedding photographer', 'photography studio'],
    ia: 'Fotógrafos y videógrafos de bodas, eventos y empresas. Venden con el portfolio: necesitan galerías que carguen rápido, paquetes claros y consultar fechas.',
  },
  organizacion_eventos: {
    nombre: 'Organización de bodas y eventos', cat: 'eventos', tema: 'eventos',
    es: ['organizador de eventos', 'wedding planner'],
    ES: ['organización de eventos', 'wedding planner'],
    en: ['event planner', 'wedding planner'],
    ia: 'Organizadores de bodas y eventos. Venden confianza y estilo: importan las fotos de eventos hechos, cómo trabajan y una consulta fácil.',
  },

  // Belleza y deporte
  peluquerias: {
    nombre: 'Peluquerías y salones de belleza', cat: 'belleza', tema: 'belleza',
    es: ['peluquería', 'salón de belleza'],
    MX: ['estética', 'salón de belleza'],
    en: ['hair salon', 'beauty salon'],
    ia: 'Peluquerías y salones de belleza. Clientes del barrio que eligen por fotos, reseñas y lo fácil que es reservar. Importan los servicios, los precios orientativos y la reserva por mensaje.',
  },
  barberias: {
    nombre: 'Barberías', cat: 'belleza', tema: 'general',
    es: ['barbería'],
    en: ['barbershop', 'barber'],
    ia: 'Barberías. Clientes que vuelven cada pocas semanas: importan la estética del lugar, los servicios y la reserva rápida.',
  },
  estetica: {
    nombre: 'Centros de estética y spa', cat: 'belleza', tema: 'belleza',
    es: ['centro de estética', 'spa', 'depilación láser'],
    MX: ['spa', 'clínica de belleza', 'depilación láser'],
    en: ['day spa', 'esthetician', 'laser hair removal'],
    ia: 'Centros de estética, spas y depilación. Clientes que comparan tratamientos y precios y reservan por mensaje. No prometer resultados ni usar fotos de antes y después.',
  },
  unas: {
    nombre: 'Uñas y pestañas', cat: 'belleza', tema: 'belleza',
    es: ['uñas acrílicas', 'salón de uñas', 'extensión de pestañas'],
    AR: ['manicuría', 'uñas esculpidas', 'extensión de pestañas'],
    ES: ['manicura', 'uñas de gel', 'extensión de pestañas'],
    en: ['nail salon', 'lash studio'],
    ia: 'Salones de uñas y pestañas. Negocios chicos que viven de Instagram: la web les sirve para mostrar trabajos, precios y reservar sin tantos mensajes.',
  },
  tatuajes: {
    nombre: 'Estudios de tatuajes', cat: 'belleza', tema: 'general',
    es: ['estudio de tatuajes', 'tatuajes'],
    en: ['tattoo shop', 'tattoo studio'],
    ia: 'Estudios de tatuajes. Se elige por el estilo de cada tatuador: portfolio, artistas, cuidados y cómo pedir turno.',
  },
  gimnasios: {
    nombre: 'Gimnasios', cat: 'belleza', tema: 'deporte',
    es: ['gimnasio', 'crossfit'],
    ES: ['gimnasio', 'centro de entrenamiento'],
    en: ['gym', 'fitness center', 'crossfit gym'],
    ia: 'Gimnasios y boxes de crossfit. Cuota mensual: importan los horarios, las actividades, los planes y la primera clase de prueba.',
  },
  pilates_yoga: {
    nombre: 'Pilates y yoga', cat: 'belleza', tema: 'deporte',
    es: ['estudio de pilates', 'clases de yoga'],
    en: ['pilates studio', 'yoga studio'],
    ia: 'Estudios de pilates y yoga. Grupos chicos y cuota mensual: importan los horarios, los profesores, el ambiente y reservar la primera clase.',
  },
  artes_marciales: {
    nombre: 'Artes marciales y boxeo', cat: 'belleza', tema: 'deporte',
    es: ['escuela de artes marciales', 'academia de boxeo'],
    AR: ['escuela de artes marciales', 'gimnasio de boxeo'],
    en: ['martial arts school', 'boxing gym', 'jiu jitsu academy'],
    ia: 'Escuelas de artes marciales y gimnasios de boxeo, para chicos y adultos. Importan los horarios por edad y nivel, los profesores y la clase de prueba.',
  },

  // Autos
  talleres: {
    nombre: 'Talleres mecánicos', cat: 'autos', tema: 'automotor',
    es: ['taller mecánico', 'mecánica automotriz'],
    ES: ['taller mecánico', 'taller de coches'],
    en: ['auto repair shop', 'mechanic'],
    ia: 'Talleres mecánicos. El cliente desconfía de antemano: importan la transparencia (presupuesto antes de tocar el auto), la especialidad, las marcas que atienden y pedir turno fácil.',
  },
  chapa_pintura: {
    nombre: 'Chapa y pintura', cat: 'autos', tema: 'automotor',
    es: ['taller de chapa y pintura', 'carrocería'],
    AR: ['chapa y pintura', 'taller de chapa y pintura'],
    MX: ['hojalatería y pintura', 'taller de hojalatería'],
    en: ['auto body shop', 'collision repair'],
    ia: 'Talleres de chapa y pintura. Trabajan con particulares y con aseguradoras: importan las fotos de trabajos, las aseguradoras con las que trabajan y el presupuesto rápido.',
  },
  concesionarias: {
    nombre: 'Concesionarias y autos usados', cat: 'autos', tema: 'automotor',
    es: ['venta de autos usados', 'agencia de autos'],
    AR: ['concesionaria', 'agencia de autos usados'],
    ES: ['concesionario', 'coches de segunda mano'],
    MX: ['agencia de autos', 'autos seminuevos'],
    en: ['used car dealer', 'car dealership'],
    ia: 'Concesionarias y agencias de autos usados. Venden con el stock: la web tiene que mostrar los vehículos con fotos y datos, la financiación y el contacto rápido.',
  },
  neumaticos: {
    nombre: 'Neumáticos y lubricentros', cat: 'autos', tema: 'automotor',
    es: ['venta de neumáticos', 'cambio de aceite'],
    AR: ['gomería', 'lubricentro', 'neumáticos'],
    ES: ['neumáticos', 'taller de neumáticos'],
    MX: ['llantera', 'venta de llantas', 'cambio de aceite'],
    en: ['tire shop', 'oil change'],
    ia: 'Gomerías, casas de neumáticos y lubricentros. Clientes de la zona que buscan precio y rapidez: importan las marcas, los turnos y los horarios.',
  },
  lavaderos: {
    nombre: 'Lavaderos y detailing', cat: 'autos', tema: 'automotor',
    es: ['lavado de autos', 'detailing automotriz'],
    AR: ['lavadero de autos', 'detailing'],
    ES: ['lavado de coches', 'detailing'],
    MX: ['autolavado', 'detallado automotriz'],
    en: ['car wash', 'auto detailing'],
    ia: 'Lavaderos y estudios de detailing (tratamientos cerámicos, pulido). El detailing es de ticket alto: importan las fotos de antes y después del auto, los paquetes y la reserva.',
  },
  gruas: {
    nombre: 'Grúas y auxilio', cat: 'autos', tema: 'automotor',
    es: ['servicio de grúas', 'auxilio mecánico'],
    AR: ['auxilio mecánico', 'grúas'],
    ES: ['grúas', 'asistencia en carretera'],
    en: ['towing service', 'roadside assistance'],
    ia: 'Servicios de grúa y auxilio mecánico. Todo es urgente: teléfono a la vista, zona de cobertura, disponibilidad las 24 horas si la tienen y convenios con aseguradoras.',
  },

  // Educación
  idiomas: {
    nombre: 'Institutos de idiomas', cat: 'educacion', tema: 'educacion',
    es: ['escuela de idiomas', 'escuela de inglés'],
    AR: ['instituto de inglés', 'escuela de idiomas'],
    ES: ['academia de inglés', 'escuela de idiomas'],
    en: ['language school', 'ESL classes', 'spanish classes'],
    ia: 'Institutos y escuelas de idiomas. Alumnos y familias que comparan métodos, horarios, modalidad y certificaciones internacionales. Importan la prueba de nivel y la inscripción fácil.',
  },
  apoyo_escolar: {
    nombre: 'Apoyo escolar y academias', cat: 'educacion', tema: 'educacion',
    es: ['clases particulares', 'apoyo escolar'],
    AR: ['apoyo escolar', 'profesor particular'],
    ES: ['academia de repaso', 'clases particulares'],
    MX: ['regularización escolar', 'clases particulares'],
    en: ['tutoring center', 'test prep center'],
    ia: 'Centros de apoyo escolar, academias y profesores particulares. Los que deciden son los padres: importan la confianza, las materias, los horarios y los resultados (sin prometerlos).',
  },
  autoescuelas: {
    nombre: 'Autoescuelas', cat: 'educacion', tema: 'educacion',
    es: ['escuela de manejo', 'autoescuela'],
    AR: ['escuela de manejo'],
    ES: ['autoescuela'],
    MX: ['escuela de manejo'],
    en: ['driving school'],
    ia: 'Escuelas de manejo. Clientes que comparan precio por paquete de clases, autos (manual o automático) y horarios.',
  },
  jardines: {
    nombre: 'Jardines maternales y guarderías', cat: 'educacion', tema: 'educacion',
    es: ['guardería', 'jardín de niños'],
    AR: ['jardín maternal', 'jardín de infantes'],
    ES: ['escuela infantil', 'guardería'],
    MX: ['guardería', 'kínder'],
    en: ['daycare center', 'preschool'],
    ia: 'Jardines maternales, guarderías y preescolares. Los padres deciden por confianza y seguridad: fotos de las salas, propuesta, horarios y visitas. Tono cálido.',
  },
  musica_arte: {
    nombre: 'Escuelas de música, danza y arte', cat: 'educacion', tema: 'educacion',
    es: ['escuela de música', 'academia de baile', 'clases de canto'],
    en: ['music school', 'dance studio', 'art classes'],
    ia: 'Escuelas de música, danza y arte para chicos y adultos. Importan las disciplinas, los profesores, los horarios y la clase de prueba.',
  },
  formacion: {
    nombre: 'Institutos de formación y oficios', cat: 'educacion', tema: 'educacion',
    es: ['instituto de capacitación', 'cursos de oficios'],
    AR: ['instituto de formación profesional', 'cursos de oficios'],
    ES: ['centro de formación', 'cursos de formación profesional'],
    en: ['trade school', 'vocational training center'],
    ia: 'Institutos de formación profesional y cursos de oficios. Alumnos adultos que buscan salida laboral: importan la duración, la certificación, los horarios y la inscripción.',
  },

  // Comercios
  mueblerias: {
    nombre: 'Mueblerías y decoración', cat: 'comercios', tema: 'comercio',
    es: ['mueblería', 'tienda de decoración'],
    ES: ['tienda de muebles', 'tienda de decoración'],
    en: ['furniture store', 'home decor store'],
    ia: 'Mueblerías y tiendas de decoración. El cliente mira mucho antes de comprar: importan el catálogo con fotos, las medidas, los envíos y la financiación.',
  },
  opticas: {
    nombre: 'Ópticas', cat: 'comercios', tema: 'comercio',
    es: ['óptica'],
    en: ['optical store', 'optometrist'],
    ia: 'Ópticas. Clientes de la zona que necesitan anteojos o lentes de contacto: importan las marcas, las coberturas, los tiempos de entrega y el examen de la vista si lo hacen.',
  },
  joyerias: {
    nombre: 'Joyerías', cat: 'comercios', tema: 'comercio',
    es: ['joyería', 'relojería'],
    en: ['jewelry store', 'jeweler'],
    ia: 'Joyerías y relojerías. Ticket alto y compras con carga emocional (anillos de compromiso, regalos): importan las fotos, la confianza y los trabajos a medida.',
  },
  florerias: {
    nombre: 'Florerías', cat: 'comercios', tema: 'comercio',
    es: ['florería'],
    ES: ['floristería'],
    en: ['florist'],
    ia: 'Florerías. Pedidos con fecha (cumpleaños, aniversarios, eventos): importan las fotos de arreglos, los envíos y encargar fácil.',
  },
  ferreterias: {
    nombre: 'Ferreterías y materiales', cat: 'comercios', tema: 'comercio',
    es: ['ferretería', 'materiales para construcción'],
    AR: ['ferretería', 'corralón de materiales'],
    ES: ['ferretería', 'almacén de materiales de construcción'],
    en: ['hardware store', 'building supply store'],
    ia: 'Ferreterías y corralones de materiales. Venden a particulares y a constructores: importan el stock, los envíos a obra y la cotización rápida.',
  },
  viveros: {
    nombre: 'Viveros', cat: 'comercios', tema: 'comercio',
    es: ['vivero'],
    en: ['plant nursery', 'garden center'],
    ia: 'Viveros y centros de jardinería. Clientes que buscan plantas y asesoramiento: importan las fotos, la temporada, los envíos y el diseño de jardines si lo hacen.',
  },
  mascotas: {
    nombre: 'Tiendas de mascotas y peluquería canina', cat: 'comercios', tema: 'comercio',
    es: ['tienda de mascotas', 'peluquería canina'],
    AR: ['pet shop', 'peluquería canina'],
    ES: ['tienda de animales', 'peluquería canina'],
    MX: ['tienda de mascotas', 'estética canina'],
    en: ['pet store', 'dog grooming'],
    ia: 'Tiendas de mascotas y peluquerías caninas. Clientes del barrio que compran seguido: importan los envíos, los turnos de peluquería y la atención cálida.',
  },
  bicicleterias: {
    nombre: 'Bicicleterías', cat: 'comercios', tema: 'comercio',
    es: ['tienda de bicicletas', 'taller de bicicletas'],
    AR: ['bicicletería'],
    en: ['bike shop'],
    ia: 'Bicicleterías: venta, taller y accesorios. Importan las marcas, el servicio técnico y los turnos de taller.',
  },
};

/* ---------- helpers que usan el servidor y el panel ---------- */
export const OTRO = 'otro:'; // prefijo de los rubros escritos a mano en el buscador ("otro:estudio de tatuajes")
export const paisDe = (l) => (PAISES[l?.pais] ? l.pais : 'AR');
export const idiomaDe = (l) => (PAISES[paisDe(l)].idiomas.includes(l?.idioma) ? l.idioma : PAISES[paisDe(l)].idiomas[0]);
// Cómo se le habla al negocio: voseo (Argentina), tuteo de España, usted (México e hispanos de EE. UU.) o inglés.
export function vozDe(l) {
  if (idiomaDe(l) === 'en') return 'en';
  return { AR: 'ar', ES: 'esp' }[paisDe(l)] || 'latam';
}

export function nombreRubro(k) {
  if (String(k || '').startsWith(OTRO)) { const t = k.slice(OTRO.length); return t.charAt(0).toUpperCase() + t.slice(1); }
  return NICHOS[k]?.nombre || k || '';
}
export const temaDe = (k) => NICHOS[k]?.tema || 'general';
export const monedaDe = (l) => PAISES[paisDe(l)].moneda;
// Qué tipo de negocio es dentro de su rubro (los enfoques del rubro), por las palabras de su nombre (valen el triple) y
// de su web. '' si el rubro no distingue enfoques o no hay pistas: le sirve cualquier plantilla del rubro.
export function enfoqueDe(l) {
  const enfoques = NICHOS[l?.nicho]?.enfoques;
  if (!enfoques) return '';
  const a = l.auditoria || {};
  const web = [a.titulo, a.h1, a.encabezados, a.texto].filter(Boolean).join(' ');
  let mejor = '';
  let max = 0;
  for (const [k, e] of Object.entries(enfoques)) {
    const veces = (t) => (String(t || '').match(new RegExp(e.claves.source, 'gi')) || []).length;
    const n = veces(l.nombre) * 3 + veces(web);
    if (n > max) { max = n; mejor = k; }
  }
  return mejor;
}
export const nombreEnfoque = (nicho, k) => NICHOS[nicho]?.enfoques?.[k]?.nombre || '';
export function contextoRubro(k) {
  if (String(k || '').startsWith(OTRO)) return `Negocio que aparece en Google Maps al buscar "${k.slice(OTRO.length)}".`;
  return NICHOS[k]?.ia || '';
}
export function busquedasDe(k, pais, idioma) {
  const n = NICHOS[k];
  if (!n) return [];
  return idioma === 'en' ? n.en : n[pais] || n.es;
}
export const textoBusqueda = (busqueda, localidad, pais, idioma) =>
  idioma === 'en' ? `${busqueda} in ${localidad}, ${PAISES[pais].en}` : `${busqueda} en ${localidad}, ${PAISES[pais].nombre}`;
// Zonas para "Todas las zonas": las que pide el rubro en ese país o, si no pide ninguna, todas las comunes del país.
export function zonasDelRubro(k, pais) {
  const pedidas = (NICHOS[k]?.zonas || []).filter((z) => ZONAS[z]?.pais === pais);
  return pedidas.length ? pedidas : Object.keys(ZONAS).filter((z) => ZONAS[z].pais === pais && !ZONAS[z].especial);
}
