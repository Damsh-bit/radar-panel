// Temas de las demos: diseño y textos base por familia de rubros. La demo (d/index.html) y las plantillas los leen de acá.
// Los textos en español evitan el voseo y el tuteo (primera del plural, infinitivos y "te", que comparten tú y vos)
// para que sirvan igual en Argentina, España y México. Claude reemplaza el título, la bajada, los servicios y el botón.
// es / en: th título, bh bajada, s servicios, d diferenciales, p preguntas, cta botón, ts td tc títulos de las secciones.

export const TEMAS = {
  construccion: {
    fuentes: 'family=Barlow+Condensed:wght@600;700&family=Barlow:wght@400;600', display: "'Barlow Condensed', 'Arial Narrow', sans-serif", texto: "'Barlow', system-ui, sans-serif",
    peso_display: '700', tracking: '-0.01em', radio: '2px', base: '#E7E8E4', tinta: '#1F2428', acento: '#F2B600', sobre_acento: '#1F2428', suave: '#D9DBD6', linea: '#B9BDB8', firma: 'cota',
    es: {
      th: 'Construimos obras que se entregan en tiempo y forma', bh: 'Proyecto, dirección y ejecución de obra con seguimiento en cada etapa.',
      s: [['Obra nueva', 'Viviendas y edificios desde el proyecto hasta la entrega llave en mano.'], ['Dirección de obra', 'Control de avance, costos y calidad en cada etapa.'], ['Reformas y ampliaciones', 'Intervenciones planificadas para que la obra no se eternice.']],
      d: [['Presupuesto claro', 'Cada etapa detallada por escrito antes de empezar.'], ['Seguimiento', 'Reportes de avance con fotos durante toda la obra.'], ['Equipo propio', 'Coordinamos cada especialidad para evitar demoras.']],
      p: [['¿Cómo se arma el presupuesto?', 'Visitamos el terreno o la propiedad, revisamos el proyecto y entregamos un presupuesto por etapas.'], ['¿Trabajan con proyecto propio o de otro estudio?', 'Con ambos: podemos proyectar desde cero o ejecutar un proyecto existente.'], ['¿En qué zonas trabajan?', 'Con un mensaje te confirmamos la cobertura para tu obra.']],
      cta: 'Pedir presupuesto', ts: 'Qué hacemos', td: 'Cómo trabajamos', tc: 'Hablemos de tu obra',
    },
    en: {
      th: 'Projects delivered on time and on budget', bh: 'Design, project management and construction, with clear updates at every stage.',
      s: [['New construction', 'Homes and buildings from plans to move-in day.'], ['Project management', 'Schedule, cost and quality control at every stage.'], ['Remodels and additions', "Well-planned work that doesn't drag on."]],
      d: [['Clear estimates', 'Every stage itemized in writing before we start.'], ['Progress updates', 'Photo reports throughout the build.'], ['Our own crew', 'We coordinate every trade to avoid delays.']],
      p: [['How do you put together an estimate?', 'We visit the site, review the plans and send a detailed estimate by stage.'], ['Do you work with outside architects?', 'Yes. We can design from scratch or build an existing set of plans.'], ['What areas do you serve?', "Send us a message and we'll confirm coverage for your project."]],
      cta: 'Get a quote', ts: 'What we do', td: 'How we work', tc: "Let's talk about your project",
    },
  },
  inmobiliaria: {
    fuentes: 'family=Lora:wght@500;600&family=Work+Sans:wght@400;600', display: "'Lora', Georgia, serif", texto: "'Work Sans', system-ui, sans-serif",
    peso_display: '600', tracking: '-0.01em', radio: '4px', base: '#F7F6F2', tinta: '#1F2A30', acento: '#2E5E4E', sobre_acento: '#FFFFFF', suave: '#E7ECE6', linea: '#C9D1CA', firma: 'cota',
    es: {
      th: 'Comprar, vender o alquilar con alguien que conoce la zona', bh: 'Tasaciones, ventas y alquileres con acompañamiento de principio a fin.',
      s: [['Venta', 'Tasación, difusión y acompañamiento hasta la escritura.'], ['Alquiler', 'Inquilinos evaluados y contratos claros.'], ['Administración', 'Gestión de cobros, mantenimiento y vencimientos.']],
      d: [['Conocimiento de la zona', 'Valores reales del mercado local.'], ['Difusión', 'Cada propiedad publicada donde la buscan.'], ['Acompañamiento', 'Un asesor a cargo de cada operación.']],
      p: [['¿Cuánto vale mi propiedad?', 'Coordinamos una visita y entregamos una tasación por escrito.'], ['¿Qué hace falta para alquilar?', 'Depende de la propiedad: te enviamos los requisitos por mensaje.'], ['¿Cuáles son los honorarios?', 'Los informamos antes de empezar, según la operación.']],
      cta: 'Consultar', ts: 'Servicios', td: 'Cómo trabajamos', tc: 'Hablemos de tu propiedad',
    },
    en: {
      th: 'Buy, sell or rent with someone who knows the neighborhood', bh: 'Valuations, sales and rentals with support from start to finish.',
      s: [['Selling', 'Pricing, marketing and support all the way to closing.'], ['Renting', 'Screened tenants and clear lease agreements.'], ['Property management', 'Rent collection, maintenance and renewals handled.']],
      d: [['Local knowledge', 'Real market values for your area.'], ['Marketing', 'Your listing where buyers are looking.'], ['One agent', 'A dedicated agent for every transaction.']],
      p: [["What's my home worth?", "We'll visit and give you a written market analysis."], ['What do I need to rent?', "It depends on the property. We'll send you the requirements."], ['What are your fees?', 'We explain them before we start, based on the transaction.']],
      cta: 'Contact an agent', ts: 'Services', td: 'How we work', tc: "Let's talk about your property",
    },
  },
  salud: {
    fuentes: 'family=Newsreader:opsz,wght@6..72,500&family=Figtree:wght@400;600', display: "'Newsreader', Georgia, serif", texto: "'Figtree', system-ui, sans-serif",
    peso_display: '500', tracking: '-0.015em', radio: '999px', base: '#F3F7F6', tinta: '#173A34', acento: '#2F7F70', sobre_acento: '#FFFFFF', suave: '#DCEBE6', linea: '#BFD6CF', firma: 'halo',
    es: {
      th: 'Atención personalizada, de la primera consulta al alta', bh: 'Evaluamos cada caso y explicamos las opciones de tratamiento con claridad.',
      s: [['Consulta y diagnóstico', 'Una evaluación completa para definir el tratamiento adecuado.'], ['Tratamientos', 'Opciones explicadas paso a paso, con tiempos y cuidados.'], ['Seguimiento', 'Controles posteriores para acompañar todo el proceso.']],
      d: [['Reservas por WhatsApp', 'Consultas coordinadas sin llamadas ni esperas.'], ['Explicaciones claras', 'Cada paso explicado antes de decidir.'], ['Acompañamiento', 'Respondemos dudas antes y después del tratamiento.']],
      p: [['¿Cómo pido una consulta?', 'Por WhatsApp: te respondemos con los horarios disponibles.'], ['¿La primera consulta tiene costo?', 'Por WhatsApp te informamos las condiciones vigentes.'], ['¿Qué hace falta llevar?', 'Estudios previos, si los hay, y un documento de identidad.']],
      cta: 'Pedir una consulta', ts: 'Tratamientos', td: 'Por qué elegirnos', tc: 'Tu consulta, a un mensaje',
    },
    en: {
      th: 'Personal care, from your first visit to your last check-up', bh: 'We assess every case and explain your treatment options clearly.',
      s: [['Consultation and diagnosis', 'A thorough assessment to find the right treatment.'], ['Treatments', 'Options explained step by step, with timelines and aftercare.'], ['Follow-up', 'Check-ups to support you through the whole process.']],
      d: [['Easy booking', 'Schedule by phone or message, no hold music.'], ['Clear explanations', 'Every step explained before you decide.'], ['Ongoing support', 'Questions answered before and after treatment.']],
      p: [['How do I book?', "Send us a message and we'll reply with available times."], ['Do you take my insurance?', "Send us your plan details and we'll confirm coverage."], ['What should I bring?', 'Any previous records or test results, and a photo ID.']],
      cta: 'Book an appointment', ts: 'Treatments', td: 'Why patients choose us', tc: 'Book your visit',
    },
  },
  legal: {
    fuentes: 'family=Libre+Caslon+Text:wght@400;700&family=Source+Sans+3:wght@400;600', display: "'Libre Caslon Text', Georgia, serif", texto: "'Source Sans 3', system-ui, sans-serif",
    peso_display: '400', tracking: '-0.01em', radio: '3px', base: '#FFFFFF', tinta: '#15233B', acento: '#8E6B2E', sobre_acento: '#FFFFFF', suave: '#EEF1F6', linea: '#CDD3DD', firma: 'regla',
    es: {
      th: 'Asesoramiento legal claro para decidir con tranquilidad', bh: 'Analizamos cada caso y explicamos opciones, plazos y costos desde la primera consulta.',
      s: [['Consulta inicial', 'Revisamos la situación y explicamos qué caminos hay.'], ['Gestión del caso', 'Nos ocupamos de trámites, presentaciones y plazos.'], ['Seguimiento', 'Información de cada avance del expediente.']],
      d: [['Respuesta rápida', 'Consultas coordinadas por WhatsApp.'], ['Lenguaje claro', 'Todo explicado sin tecnicismos innecesarios.'], ['Honorarios transparentes', 'Cómo se calculan, desde el principio.']],
      p: [['¿Cómo es la primera consulta?', 'Puede ser presencial o virtual, y se coordina por WhatsApp.'], ['¿Qué documentación hace falta?', 'Depende del caso: te la indicamos al coordinar la consulta.'], ['¿Atienden casos de otras zonas?', 'Con un mensaje te confirmamos si podemos tomar tu caso.']],
      cta: 'Consultar mi caso', ts: 'Áreas de práctica', td: 'Cómo trabajamos', tc: 'Hablemos de tu caso',
    },
    en: {
      th: 'Clear legal advice, so you can decide with confidence', bh: 'We review your situation and explain your options, timelines and fees from the first meeting.',
      s: [['Initial consultation', 'We review your situation and outline your options.'], ['Case management', 'We handle filings, paperwork and deadlines.'], ['Regular updates', "You'll know where your case stands at every step."]],
      d: [['Quick response', 'New inquiries answered promptly.'], ['Plain language', 'No unnecessary legal jargon.'], ['Transparent fees', "You'll know how fees work from day one."]],
      p: [['What happens at the first consultation?', 'It can be in person or online. We listen, review documents and explain next steps.'], ['What documents should I bring?', "It depends on the case. We'll tell you when we schedule the meeting."], ['Do you take cases outside your area?', "Send us a message and we'll let you know if we can help."]],
      cta: 'Request a consultation', ts: 'Practice areas', td: 'How we work', tc: 'Tell us about your case',
    },
  },
  profesional: {
    fuentes: 'family=DM+Serif+Display&family=DM+Sans:wght@400;600', display: "'DM Serif Display', Georgia, serif", texto: "'DM Sans', system-ui, sans-serif",
    peso_display: '400', tracking: '-0.01em', radio: '4px', base: '#F8F8F6', tinta: '#1C2633', acento: '#3D5A80', sobre_acento: '#FFFFFF', suave: '#E8ECF1', linea: '#CBD3DD', firma: 'regla',
    es: {
      th: 'Asesoramiento profesional para que tu negocio crezca ordenado', bh: 'Acompañamos a personas y empresas con respuestas claras y a tiempo.',
      s: [['Asesoramiento', 'Análisis de cada situación y recomendaciones concretas.'], ['Gestión y trámites', 'Nos ocupamos de presentaciones, vencimientos y papeles.'], ['Acompañamiento mensual', 'Un equipo disponible para las consultas del día a día.']],
      d: [['Respuestas a tiempo', 'Consultas respondidas sin demoras.'], ['Todo por escrito', 'Propuestas y honorarios claros desde el inicio.'], ['Trato directo', 'Un profesional a cargo de cada cliente.']],
      p: [['¿Trabajan con empresas y particulares?', 'Sí, con ambos: con un mensaje vemos la mejor forma de ayudarte.'], ['¿Cómo es la primera reunión?', 'Puede ser presencial o virtual, sin compromiso.'], ['¿Cómo se calculan los honorarios?', 'Según el alcance del trabajo: los detallamos por escrito antes de empezar.']],
      cta: 'Pedir una reunión', ts: 'Servicios', td: 'Cómo trabajamos', tc: 'Hablemos',
    },
    en: {
      th: 'Professional advice that keeps your business on track', bh: 'We help individuals and companies with clear, timely answers.',
      s: [['Advisory', 'A close look at your situation and concrete recommendations.'], ['Filings and paperwork', 'We handle submissions, deadlines and documents.'], ['Ongoing support', 'A team on hand for day-to-day questions.']],
      d: [['Timely answers', 'Straight answers without delays.'], ['Everything in writing', 'Clear proposals and fees from the start.'], ['Direct contact', 'One professional in charge of your account.']],
      p: [['Do you work with businesses and individuals?', "Yes, both. Send us a message and we'll find the best way to help."], ['What is the first meeting like?', 'In person or online, with no obligation.'], ['How are your fees set?', 'By scope of work, detailed in writing before we start.']],
      cta: 'Book a meeting', ts: 'Services', td: 'How we work', tc: "Let's talk",
    },
  },
  energia: {
    fuentes: 'family=IBM+Plex+Sans+Condensed:wght@600;700&family=IBM+Plex+Sans:wght@400;600', display: "'IBM Plex Sans Condensed', 'Arial Narrow', sans-serif", texto: "'IBM Plex Sans', system-ui, sans-serif",
    peso_display: '700', tracking: '-0.005em', radio: '2px', base: '#EEF2F5', tinta: '#0F2436', acento: '#E2601A', sobre_acento: '#FFFFFF', suave: '#DDE5EC', linea: '#B8C6D2', firma: 'franja',
    es: {
      th: 'Servicios industriales para operaciones que no pueden parar', bh: 'Equipos, personal calificado y procesos de seguridad para operadoras, contratistas e industrias.',
      s: [['Servicios en planta y en campo', 'Equipos y personal disponibles donde lo pida la operación.'], ['Ingeniería y mantenimiento', 'Planificación y ejecución de trabajos con foco en seguridad.'], ['Logística', 'Coordinación de traslados y equipos hacia cada destino.']],
      d: [['Seguridad', 'Procedimientos documentados en cada trabajo.'], ['Respuesta', 'Base operativa cerca de nuestros clientes.'], ['Documentación', 'Legajos y habilitaciones disponibles para compras.']],
      p: [['¿Cómo se pide una cotización?', 'Con el alcance del trabajo respondemos con una propuesta.'], ['¿Trabajan con contratistas?', 'Sí, con empresas operadoras y con contratistas.'], ['¿Tienen documentación para el alta de proveedor?', 'Sí. La enviamos por correo a pedido.']],
      cta: 'Pedir cotización', ts: 'Servicios', td: 'Capacidades', tc: 'Cotizaciones a medida',
    },
    en: {
      th: "Industrial services for operations that can't stop", bh: 'Equipment, qualified crews and safety procedures for operators and contractors.',
      s: [['Field and plant services', 'Equipment and crews wherever your operation needs them.'], ['Engineering and maintenance', 'Planned, executed work with safety first.'], ['Logistics', 'Coordinated transport of equipment and crews to every site.']],
      d: [['Safety', 'Documented procedures on every job.'], ['Responsiveness', 'An operating base close to our clients.'], ['Compliance', 'Vendor documentation ready for procurement.']],
      p: [['How do I request a quote?', "Send us the scope of work and we'll reply with a proposal."], ['Do you work with contractors?', 'Yes, with operators and contractors alike.'], ['Can you provide vendor onboarding documents?', 'Yes. We send them by email on request.']],
      cta: 'Request a quote', ts: 'Services', td: 'Capabilities', tc: 'Request a quote',
    },
  },
  hogar: {
    fuentes: 'family=Archivo:wght@400;600;800', display: "'Archivo', system-ui, sans-serif", texto: "'Archivo', system-ui, sans-serif",
    peso_display: '800', tracking: '-0.02em', radio: '8px', base: '#F4F7FB', tinta: '#102A43', acento: '#1565C0', sobre_acento: '#FFFFFF', suave: '#E1EAF4', linea: '#BCCCDC', firma: 'franja',
    es: {
      th: 'Reparaciones e instalaciones hechas bien a la primera', bh: 'Técnicos con experiencia, presupuesto claro y trabajo prolijo.',
      s: [['Reparaciones', 'Diagnóstico del problema y solución con materiales de calidad.'], ['Instalaciones', 'Trabajos nuevos planificados y terminados como corresponde.'], ['Mantenimiento', 'Revisiones periódicas para evitar problemas mayores.']],
      d: [['Puntualidad', 'Llegamos en el horario acordado.'], ['Precio claro', 'Presupuesto antes de empezar, sin sorpresas.'], ['Trabajo limpio', 'Dejamos todo ordenado al terminar.']],
      p: [['¿Atienden urgencias?', 'Por WhatsApp te confirmamos la disponibilidad del día.'], ['¿El presupuesto tiene costo?', 'Depende del trabajo: te lo informamos por mensaje.'], ['¿En qué zonas trabajan?', 'Con tu dirección te confirmamos la cobertura.']],
      cta: 'Pedir presupuesto', ts: 'Servicios', td: 'Por qué llamarnos', tc: 'Tu presupuesto, a un mensaje',
    },
    en: {
      th: 'Repairs and installations done right the first time', bh: 'Experienced technicians, upfront pricing and clean, careful work.',
      s: [['Repairs', 'We find the problem and fix it with quality parts.'], ['Installations', 'New work planned and finished properly.'], ['Maintenance', 'Regular check-ups to prevent bigger problems.']],
      d: [['On time', 'We show up when we say we will.'], ['Upfront pricing', "You'll know the price before we start."], ['Clean work', "We leave your home tidy when we're done."]],
      p: [['Do you handle emergencies?', "Call or text us and we'll confirm same-day availability."], ['Do you charge for estimates?', "It depends on the job. Send us a message and we'll let you know."], ['What areas do you serve?', "Send us your address and we'll confirm coverage."]],
      cta: 'Get an estimate', ts: 'Services', td: 'Why homeowners call us', tc: 'Get your estimate',
    },
  },
  gastronomia: {
    fuentes: 'family=Playfair+Display:wght@600;700&family=Karla:wght@400;600', display: "'Playfair Display', Georgia, serif", texto: "'Karla', system-ui, sans-serif",
    peso_display: '700', tracking: '-0.01em', radio: '4px', base: '#FBF6EF', tinta: '#2B1D14', acento: '#B4441C', sobre_acento: '#FFFFFF', suave: '#F1E6D8', linea: '#DCC9B3', firma: 'regla',
    es: {
      th: 'Buena comida, buen ambiente y atención de verdad', bh: 'Platos preparados en el momento con ingredientes frescos, en el local o para llevar.',
      s: [['Carta', 'Platos de la casa preparados en el momento.'], ['Para llevar', 'Pedidos listos para retirar o con envío.'], ['Grupos y eventos', 'Reservas para cumpleaños, reuniones y empresas.']],
      d: [['Cocina del día', 'Todo se prepara cada día en nuestra cocina.'], ['Atención cercana', 'Un equipo que recibe a cada cliente como en casa.'], ['Reservas fáciles', 'Mesa confirmada con un mensaje.']],
      p: [['¿Hace falta reservar?', 'Los fines de semana conviene: la reserva se confirma por WhatsApp.'], ['¿Hacen envíos?', 'Por WhatsApp te confirmamos zonas y horarios de envío.'], ['¿Tienen opciones vegetarianas o sin gluten?', 'Al reservar se pueden indicar alergias y preferencias.']],
      cta: 'Reservar', ts: 'Nuestra propuesta', td: 'Por qué venir', tc: 'Reservas y pedidos',
    },
    en: {
      th: 'Great food, a warm room and real hospitality', bh: 'Dishes made to order with fresh ingredients, for dine-in or takeout.',
      s: [['Menu', 'House specialties made to order.'], ['Takeout and delivery', 'Orders ready for pickup or delivered.'], ['Groups and events', 'Reservations for birthdays, meetings and private parties.']],
      d: [['Made fresh daily', 'Everything is cooked in-house every day.'], ['Friendly service', 'A team that treats every guest like family.'], ['Easy reservations', 'Book your table with a quick message.']],
      p: [['Do I need a reservation?', 'Recommended on weekends. Message us to confirm your table.'], ['Do you deliver?', "Message us and we'll confirm delivery areas and hours."], ['Do you have vegetarian or gluten-free options?', 'You can tell us about allergies and preferences when you book.']],
      cta: 'Reserve a table', ts: 'Our menu', td: 'Why guests come back', tc: 'Reservations and orders',
    },
  },
  turismo: {
    fuentes: 'family=Marcellus&family=Mulish:wght@400;600', display: "'Marcellus', Georgia, serif", texto: "'Mulish', system-ui, sans-serif",
    peso_display: '400', tracking: '0', radio: '6px', base: '#F6F3EC', tinta: '#1D3540', acento: '#2A7F8F', sobre_acento: '#FFFFFF', suave: '#E6EFEE', linea: '#C6D6D5', firma: 'halo',
    es: {
      th: 'Un lugar para descansar y disfrutar sin preocupaciones', bh: 'Alojamiento y experiencias pensadas para que el viaje se disfrute desde la reserva.',
      s: [['Alojamiento', 'Habitaciones cómodas, limpias y bien ubicadas.'], ['Experiencias', 'Recomendaciones y excursiones para aprovechar el destino.'], ['Atención personalizada', 'Respuesta directa antes y durante la estadía.']],
      d: [['Reserva directa', 'Trato directo, sin intermediarios.'], ['Ubicación', 'Cerca de lo que vale la pena conocer.'], ['Atención', 'Un equipo disponible para cada consulta.']],
      p: [['¿Cómo se reserva?', 'Por WhatsApp o correo: confirmamos disponibilidad y tarifa.'], ['¿Cuáles son los horarios de entrada y salida?', 'Se informan al confirmar la reserva.'], ['¿Se aceptan mascotas?', 'Se confirma por mensaje al reservar.']],
      cta: 'Consultar disponibilidad', ts: 'La experiencia', td: 'Por qué elegirnos', tc: 'Disponibilidad y reservas',
    },
    en: {
      th: 'A place to unwind and enjoy every moment', bh: 'Stays and experiences designed so your trip is easy from the moment you book.',
      s: [['Accommodations', 'Comfortable, clean rooms in a great location.'], ['Experiences', 'Local tips and tours to make the most of your stay.'], ['Personal service', 'Direct answers before and during your stay.']],
      d: [['Book direct', 'Deal with us directly, no middlemen.'], ['Location', 'Close to the places worth seeing.'], ['Service', 'A team ready to help with anything you need.']],
      p: [['How do I book?', "Message or email us and we'll confirm availability and rates."], ['What are check-in and check-out times?', "We'll share them when we confirm your booking."], ['Are pets allowed?', "Let us know when you book and we'll confirm."]],
      cta: 'Check availability', ts: 'The experience', td: 'Why guests choose us', tc: 'Availability and bookings',
    },
  },
  eventos: {
    fuentes: 'family=Bodoni+Moda:opsz,wght@6..96,500&family=Jost:wght@400;600', display: "'Bodoni Moda', Georgia, serif", texto: "'Jost', system-ui, sans-serif",
    peso_display: '500', tracking: '-0.01em', radio: '0', base: '#FFFFFF', tinta: '#1E1A24', acento: '#7A4E7E', sobre_acento: '#FFFFFF', suave: '#F3EEF4', linea: '#D9CFDB', firma: 'regla',
    es: {
      th: 'Eventos que se recuerdan, organizados sin estrés', bh: 'Nos ocupamos de cada detalle para que el día se disfrute de principio a fin.',
      s: [['Eventos sociales', 'Bodas, cumpleaños y celebraciones a medida.'], ['Eventos corporativos', 'Lanzamientos, fiestas de fin de año y reuniones de empresa.'], ['Producción integral', 'Coordinación de proveedores, ambientación y logística.']],
      d: [['Un solo contacto', 'Una persona a cargo de todo el evento.'], ['Presupuesto claro', 'Cada servicio detallado antes de confirmar.'], ['Experiencia', 'Un equipo acostumbrado a resolver imprevistos.']],
      p: [['¿Con cuánta anticipación conviene reservar?', 'Cuanto antes mejor: las fechas de temporada se ocupan rápido.'], ['¿Se puede armar un paquete a medida?', 'Sí: con la fecha y la cantidad de invitados armamos una propuesta.'], ['¿Cómo se confirma la fecha?', 'Con un anticipo y la confirmación por escrito.']],
      cta: 'Pedir presupuesto', ts: 'Servicios', td: 'Cómo trabajamos', tc: 'Hablemos de tu evento',
    },
    en: {
      th: 'Memorable events, planned without the stress', bh: 'We handle every detail so you can enjoy the day from start to finish.',
      s: [['Weddings and celebrations', 'Weddings, birthdays and parties tailored to you.'], ['Corporate events', 'Launches, holiday parties and company gatherings.'], ['Full production', 'Vendor coordination, decor and logistics.']],
      d: [['One point of contact', 'One person in charge of your whole event.'], ['Clear pricing', 'Every service itemized before you commit.'], ['Experience', 'A team used to handling the unexpected.']],
      p: [['How far in advance should I book?', 'The sooner the better: peak dates fill up fast.'], ['Can you build a custom package?', "Yes. Send us your date and guest count and we'll put together a proposal."], ['How do I lock in my date?', 'With a deposit and a written confirmation.']],
      cta: 'Get a quote', ts: 'Services', td: 'How we work', tc: "Let's plan your event",
    },
  },
  belleza: {
    fuentes: 'family=Cormorant+Garamond:wght@500;600&family=Manrope:wght@400;600', display: "'Cormorant Garamond', Georgia, serif", texto: "'Manrope', system-ui, sans-serif",
    peso_display: '600', tracking: '-0.01em', radio: '999px', base: '#FBF7F5', tinta: '#2E2326', acento: '#A44E5E', sobre_acento: '#FFFFFF', suave: '#F3E6E6', linea: '#E0CACC', firma: 'halo',
    es: {
      th: 'Un momento de cuidado, en manos de profesionales', bh: 'Servicios de belleza y bienestar con productos de calidad y atención personalizada.',
      s: [['Cabello', 'Cortes, color y tratamientos según cada estilo.'], ['Estética', 'Tratamientos faciales y corporales con productos profesionales.'], ['Manos y pies', 'Manicura, pedicura y esmaltado de larga duración.']],
      d: [['Reservas fáciles', 'Horario confirmado con un mensaje.'], ['Productos de calidad', 'Marcas profesionales en cada servicio.'], ['Atención personalizada', 'Cada servicio adaptado a lo que se busca.']],
      p: [['¿Cómo se reserva?', 'Por WhatsApp: te ofrecemos los horarios disponibles.'], ['¿Atienden sin reserva?', 'Según la disponibilidad del día: conviene consultar antes.'], ['¿Qué formas de pago aceptan?', 'Se informan al confirmar la reserva.']],
      cta: 'Reservar', ts: 'Servicios', td: 'Por qué elegirnos', tc: 'Reservas por WhatsApp',
    },
    en: {
      th: 'Time for you, in expert hands', bh: 'Beauty and wellness services with quality products and personal attention.',
      s: [['Hair', 'Cuts, color and treatments for every style.'], ['Skin and body', 'Facials and body treatments with professional products.'], ['Nails', 'Manicures, pedicures and long-lasting polish.']],
      d: [['Easy booking', 'Confirm your time with a quick message.'], ['Quality products', 'Professional brands in every service.'], ['Personal attention', 'Every service tailored to you.']],
      p: [['How do I book?', "Message us and we'll send available times."], ['Do you take walk-ins?', "When the schedule allows. It's best to check first."], ['What payment methods do you accept?', "We'll confirm when you book."]],
      cta: 'Book now', ts: 'Services', td: 'Why clients love us', tc: 'Book your visit',
    },
  },
  deporte: {
    fuentes: 'family=Oswald:wght@600;700&family=Inter:wght@400;600', display: "'Oswald', 'Arial Narrow', sans-serif", texto: "'Inter', system-ui, sans-serif",
    peso_display: '700', tracking: '0', radio: '4px', base: '#F2F2F0', tinta: '#111111', acento: '#C6F135', sobre_acento: '#111111', suave: '#E2E3DE', linea: '#C2C4BC', firma: 'franja',
    es: {
      th: 'Entrenamiento con plan, acompañamiento y ganas de volver', bh: 'Clases y planes para todos los niveles, con profesores que acompañan cada paso.',
      s: [['Musculación', 'Planes personalizados según objetivo y nivel.'], ['Clases grupales', 'Distintas disciplinas y horarios para cada rutina.'], ['Entrenamiento personal', 'Seguimiento uno a uno para avanzar más rápido.']],
      d: [['Profesores atentos', 'Corrección y seguimiento en cada clase.'], ['Horarios amplios', 'Opciones para antes y después del trabajo.'], ['Buen ambiente', 'Un lugar para entrenar sin presión.']],
      p: [['¿Se puede probar antes de inscribirse?', 'Por WhatsApp te contamos las opciones para empezar.'], ['¿Sirve para principiantes?', 'Sí: los planes se adaptan a cada nivel.'], ['¿Cuáles son los horarios?', 'Los enviamos por WhatsApp junto con los valores.']],
      cta: 'Reservar una clase', ts: 'Actividades', td: 'Por qué entrenar con nosotros', tc: 'Tu primera clase',
    },
    en: {
      th: "Training with a plan, real coaching and a place you'll want to come back to", bh: 'Classes and programs for every level, with coaches who support you every step.',
      s: [['Strength training', 'Personalized plans for your goals and level.'], ['Group classes', 'Different disciplines and schedules to fit your routine.'], ['Personal training', 'One-on-one coaching to progress faster.']],
      d: [['Attentive coaches', 'Form checks and follow-up in every class.'], ['Flexible hours', 'Options before and after work.'], ['Great atmosphere', 'A place to train without pressure.']],
      p: [['Can I try it before signing up?', "Message us and we'll tell you how to get started."], ['Is it good for beginners?', 'Yes. Programs adapt to every level.'], ['What are your hours?', 'Message us for the current schedule and rates.']],
      cta: 'Book a class', ts: 'Programs', td: 'Why train with us', tc: 'Your first class',
    },
  },
  automotor: {
    fuentes: 'family=Saira+Condensed:wght@600;700&family=Saira:wght@400;600', display: "'Saira Condensed', 'Arial Narrow', sans-serif", texto: "'Saira', system-ui, sans-serif",
    peso_display: '700', tracking: '0', radio: '3px', base: '#EDEFF1', tinta: '#14181C', acento: '#C62828', sobre_acento: '#FFFFFF', suave: '#DDE1E5', linea: '#BCC3CA', firma: 'franja',
    es: {
      th: 'Tu vehículo en buenas manos, con diagnóstico claro y precio justo', bh: 'Mecánica, mantenimiento y reparaciones con repuestos de calidad y entrega en tiempo.',
      s: [['Mantenimiento', 'Servicios periódicos según el manual del fabricante.'], ['Diagnóstico', 'Revisión completa con explicación de cada falla.'], ['Reparaciones', 'Trabajos de mecánica general con repuestos de calidad.']],
      d: [['Presupuesto antes de empezar', 'Ningún trabajo sin aprobación previa.'], ['Explicación clara', 'Qué se cambió y por qué, en palabras simples.'], ['Entrega a tiempo', 'Fecha de entrega confirmada desde el inicio.']],
      p: [['¿Hace falta reservar?', 'Conviene: por WhatsApp te damos día y horario.'], ['¿Trabajan con todas las marcas?', 'Por mensaje te confirmamos si atendemos tu modelo.'], ['¿Cuánto tarda un servicio?', 'Depende del trabajo: lo confirmamos al recibir el vehículo.']],
      cta: 'Pedir presupuesto', ts: 'Servicios', td: 'Por qué elegirnos', tc: 'Presupuestos y reservas',
    },
    en: {
      th: 'Your vehicle in good hands, with honest diagnostics and fair prices', bh: 'Maintenance and repairs with quality parts and on-time delivery.',
      s: [['Maintenance', 'Scheduled service following manufacturer guidelines.'], ['Diagnostics', 'A full inspection with every issue explained.'], ['Repairs', 'General mechanical work with quality parts.']],
      d: [['Estimate first', 'No work done without your approval.'], ['Clear explanations', 'What we replaced and why, in plain words.'], ['On-time delivery', 'Pickup time confirmed up front.']],
      p: [['Do I need an appointment?', "Recommended. Message us and we'll set a day and time."], ['Do you work on all makes?', "Send us your make and model and we'll confirm."], ['How long does a service take?', "It depends on the job. We'll confirm when we see the vehicle."]],
      cta: 'Get a quote', ts: 'Services', td: 'Why drivers choose us', tc: 'Quotes and appointments',
    },
  },
  educacion: {
    fuentes: 'family=Lexend:wght@400;600;700', display: "'Lexend', system-ui, sans-serif", texto: "'Lexend', system-ui, sans-serif",
    peso_display: '700', tracking: '-0.02em', radio: '10px', base: '#F7F9FC', tinta: '#1B2A4A', acento: '#F4A100', sobre_acento: '#1B2A4A', suave: '#E6ECF6', linea: '#C8D3E6', firma: 'regla',
    es: {
      th: 'Aprender con método, acompañamiento y buenos profesores', bh: 'Cursos y clases para cada edad y nivel, con seguimiento del progreso.',
      s: [['Cursos regulares', 'Programas durante todo el año para cada nivel.'], ['Clases particulares', 'Atención individual para avanzar al propio ritmo.'], ['Talleres intensivos', 'Propuestas cortas para objetivos concretos.']],
      d: [['Docentes con experiencia', 'Profesionales que acompañan a cada alumno.'], ['Seguimiento', 'Informes de avance durante el curso.'], ['Horarios flexibles', 'Opciones pensadas para cada rutina.']],
      p: [['¿Cómo es la inscripción?', 'Por WhatsApp enviamos la información y los pasos para inscribirse.'], ['¿Se puede empezar en cualquier momento?', 'Depende del curso: por mensaje te contamos las próximas fechas.'], ['¿Cómo se define el nivel?', 'Con una evaluación inicial antes de empezar.']],
      cta: 'Pedir información', ts: 'Propuesta', td: 'Por qué elegirnos', tc: 'Información e inscripción',
    },
    en: {
      th: 'Learning with a method, real support and great teachers', bh: 'Courses and lessons for every age and level, with progress you can see.',
      s: [['Year-round courses', 'Programs for every level throughout the year.'], ['Private lessons', 'One-on-one teaching at your own pace.'], ['Intensive workshops', 'Short programs for specific goals.']],
      d: [['Experienced teachers', 'Educators who support every student.'], ['Progress tracking', 'Regular updates throughout the course.'], ['Flexible schedules', 'Times that fit your routine.']],
      p: [['How does enrollment work?', "Message us and we'll send the details and next steps."], ['Can I start anytime?', 'It depends on the course. Ask us about upcoming start dates.'], ['How is my level assessed?', 'With a placement assessment before you start.']],
      cta: 'Request information', ts: 'Programs', td: 'Why students choose us', tc: 'Information and enrollment',
    },
  },
  comercio: {
    fuentes: 'family=Rubik:wght@400;600;700', display: "'Rubik', system-ui, sans-serif", texto: "'Rubik', system-ui, sans-serif",
    peso_display: '700', tracking: '-0.015em', radio: '8px', base: '#FFF9F0', tinta: '#22223B', acento: '#E07A5F', sobre_acento: '#22223B', suave: '#F6EBDD', linea: '#E2D3BF', firma: 'regla',
    es: {
      th: 'Productos de calidad y una atención que asesora de verdad', bh: 'Variedad, asesoramiento y un equipo que ayuda a elegir.',
      s: [['Productos', 'Variedad de marcas y modelos para cada necesidad.'], ['Asesoramiento', 'Ayuda para elegir lo que mejor se adapta.'], ['Envíos y retiro', 'Pedidos para retirar en el local o con envío.']],
      d: [['Atención personalizada', 'Respondemos cada consulta.'], ['Variedad', 'Opciones para cada presupuesto.'], ['Pedidos fáciles', 'Consultas y reservas por WhatsApp.']],
      p: [['¿Tienen stock?', 'Por WhatsApp confirmamos la disponibilidad en el momento.'], ['¿Hacen envíos?', 'Por mensaje te confirmamos zonas y costos de envío.'], ['¿Qué medios de pago aceptan?', 'Se informan al confirmar el pedido.']],
      cta: 'Consultar', ts: 'Lo que ofrecemos', td: 'Por qué elegirnos', tc: 'Consultas y pedidos',
    },
    en: {
      th: 'Quality products and advice you can trust', bh: 'A great selection and a team that helps you choose.',
      s: [['Products', 'A wide range of brands and models for every need.'], ['Expert advice', 'Help choosing what fits you best.'], ['Pickup and delivery', 'Order for in-store pickup or delivery.']],
      d: [['Personal service', 'Every question answered.'], ['Selection', 'Options for every budget.'], ['Easy ordering', 'Questions and holds by text or phone.']],
      p: [['Do you have it in stock?', "Message us and we'll check right away."], ['Do you deliver?', "Message us and we'll confirm delivery areas and costs."], ['What payment methods do you accept?', "We'll confirm when you place your order."]],
      cta: 'Contact us', ts: 'What we offer', td: 'Why shop with us', tc: 'Questions and orders',
    },
  },
  general: {
    fuentes: 'family=Plus+Jakarta+Sans:wght@400;600;800', display: "'Plus Jakarta Sans', system-ui, sans-serif", texto: "'Plus Jakarta Sans', system-ui, sans-serif",
    peso_display: '800', tracking: '-0.025em', radio: '8px', base: '#F6F7F9', tinta: '#17202A', acento: '#2B59C3', sobre_acento: '#FFFFFF', suave: '#E5E9F0', linea: '#C9D0DB', firma: 'regla',
    es: {
      th: 'Atención profesional y cercana para cada cliente', bh: 'Soluciones a medida, respuestas claras y un equipo con experiencia.',
      s: [['Asesoramiento', 'Escuchamos cada necesidad y proponemos la mejor opción.'], ['Servicio a medida', 'Cada trabajo adaptado a lo que hace falta.'], ['Seguimiento', 'Acompañamiento antes, durante y después.']],
      d: [['Respuesta rápida', 'Consultas respondidas a tiempo.'], ['Precio claro', 'Presupuesto antes de empezar.'], ['Experiencia', 'Un equipo que conoce su oficio.']],
      p: [['¿Cómo se pide un presupuesto?', 'Por WhatsApp: con algunos datos preparamos una propuesta.'], ['¿En qué zonas trabajan?', 'Por mensaje te confirmamos la cobertura.'], ['¿Cuáles son los horarios de atención?', 'Los informamos por WhatsApp.']],
      cta: 'Consultar', ts: 'Servicios', td: 'Por qué elegirnos', tc: 'Hablemos',
    },
    en: {
      th: 'Professional, personal service for every client', bh: 'Tailored solutions, clear answers and an experienced team.',
      s: [['Consultation', 'We listen to what you need and recommend the best option.'], ['Tailored service', 'Every job adapted to your needs.'], ['Follow-up', 'Support before, during and after.']],
      d: [['Quick replies', 'Questions answered promptly.'], ['Clear pricing', 'An estimate before we start.'], ['Experience', 'A team that knows its craft.']],
      p: [['How do I get a quote?', "Send us a few details and we'll put together a proposal."], ['What areas do you serve?', "Message us and we'll confirm coverage."], ['What are your hours?', "Message us and we'll share our current hours."]],
      cta: 'Contact us', ts: 'Services', td: 'Why choose us', tc: "Let's talk",
    },
  },
};

// Textos de la demo cuando no los escribe Claude (o para completar lo que falte), con los nombres que usa el análisis.
// generico: textos iguales para todo el rubro. Con plantilla, la demo deja los de la plantilla (están escritos para ella).
export function contenidoBase(tema, idioma) {
  const t = (TEMAS[tema] || TEMAS.general)[idioma === 'en' ? 'en' : 'es'];
  return {
    titulo_hero: t.th, bajada_hero: t.bh, servicios: t.s.map(([titulo, texto]) => ({ titulo, texto })), cta: t.cta,
    diferenciales: (t.d || []).map(([titulo, texto]) => ({ titulo, texto })), preguntas: (t.p || []).map(([pregunta, respuesta]) => ({ pregunta, respuesta })),
    generico: true,
  };
}
