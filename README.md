# Radar

El CRM para encontrar negocios con webs flojas, diagnosticar qué les falla y llevar a cada uno de prospecto a cliente:
rebranding, rediseño o una web desde cero. Las demos las hacemos nosotros, a mano; Radar guarda dónde está cada una, a
quién se la mandamos, por dónde, qué respondió y cómo siguió.

Producción: https://radar-panel-sandy.vercel.app (proyecto `radar-panel` en el equipo
`damiancoroneldev-3145s-projects` de Vercel).

## Cómo funciona

Cuatro pasos, en el menú y en ese orden (`PROCESO` en [app.js](app.js): qué hace cada uno, cuándo usarlo, cuándo no y
sus límites). La pantalla **Hoy** (`vistaInicio` y `siguientePaso`) dice qué conviene hacer ahora: responder a los
referidos de Maná, los contactos agendados para hoy (y los atrasados), mandar las demos listas, terminar las que se están
haciendo, empezar las de los elegidos, revisar prospectos, diagnosticar webs y recién al final buscar. Debajo, la
**agenda** de cada uno ("Míos y sin asignar" o de todos) con el botón para hacer cada cosa, los próximos 7 días, el embudo
por etapa, los contactos registrados por día, los cupos (Google Places del día y del mes, espacio de la base) y la
actividad. El tutorial guiado ([tour.js](tour.js), recorridos en `TOURS`) arranca solo la primera vez en cada navegador
(`radar-tutorial-crm`) y se vuelve a abrir con "Ver el tutorial" o "Cómo se usa esta pantalla" ("Ayuda" en el celular).

1. **Buscar negocios** (`api/buscar.js`, `lib/places.js`): por país, zona y rubro con Google Places, importando un CSV o
   **cargando uno a mano** (`fuente: 'manual'`: lo viste en Instagram, te lo pasaron), que entra diagnosticado y, si se
   tilda, directo a Elegidos. Países: Argentina, España, México, Estados Unidos (en inglés o en español) y Canadá. Más de
   70 rubros agrupados por categoría, o cualquier otro escrito a mano. Al terminar de buscar se diagnostican solas las webs
   nuevas y se puede elegir o descartar cada uno ahí mismo.
2. **Diagnosticar webs** (`api/auditar.js`, `lib/auditar.js`, `lib/diagnostico.js`, `lib/puntaje.js`): la auditoría
   mide HTTPS y certificado, adaptación al celular, velocidad (PageSpeed, con la captura del celular), año del pie de
   página, plataforma y tecnología vieja, textos de relleno, WhatsApp, formulario y teléfono, descripción y título para
   Google, imagen para compartir, si mide visitas (Analytics, Meta Pixel), contenido mixto, cantidad de texto y sus redes.
   `diagnostico()` lo convierte en la lista de **vulnerabilidades**, cada una con su gravedad (grave, importante o menor) y
   por qué le importa al dueño, lo que tiene bien, un nivel (sin web útil, problemas graves, mejorable, en buen estado) y
   **qué ofrecerle**: web desde cero, rediseño o rebranding. La prioridad = 65 % qué tan mala es la web + 35 % cuántas
   reseñas tiene. Las auditorías viejas no tienen los datos nuevos: lo que no se midió no se marca hasta volver a
   diagnosticar.
3. **Elegir prospectos** (`vistaProspectos`): todos los negocios, con pestañas (Para revisar, Trabajando, Clientes,
   Referidos de Maná, Prioridad baja, Sin diagnosticar, Descartados, Todos), filtros, orden por columna, edición en la
   celda (qué ofrecerle, etapa, próximo contacto, a cargo, su web nueva y notas), casillas para elegir, descartar, cambiar
   de etapa, asignar o diagnosticar varios a la vez, de a 150 filas, y descarga en CSV para Excel.
4. **Demo y contacto** (`vistaPipeline`): el tablero de los que estamos trabajando, una columna por etapa. Las tarjetas se
   arrastran entre columnas o se mueven con el selector de etapa de su pie (así se hace en el celular y con el teclado); al soltar una en Contactado se abre su ficha
   para registrar cómo, y al pasarla a Demo lista sin link se pide el link. Cada tarjeta muestra qué ofrecerle, lo más grave
   de su web, el link de la demo, el último contacto y el próximo (en rojo si está atrasado) y quién la tiene.

**Etapas** (`ETAPAS`): prospecto → elegido → haciendo la demo → demo lista → contactado → en conversación → reunión →
propuesta enviada → cliente, y cerradas: perdido, no contactar y descartado. Los datos de antes (nuevo, contactado,
respondio, llamada, propuesta, ganado, perdido, baja) son las mismas claves con otros nombres.

**La ficha** (`abrirDetalle`), desde cualquier nombre: etapa, a cargo, próximo contacto y qué hacer; el **diagnóstico**
(vulnerabilidades, lo que tiene bien, la captura, volver a diagnosticar con o sin PageSpeed) más **lo que vimos a mano**
(`diagnostico`: observaciones como diseño anticuado o marca débil, notas y la oferta elegida); **la demo** (`demo_manual`:
estado sin empezar, haciéndola, lista o enviada, link, quién la hace, qué incluye y las fechas); **contactarlo**: el
mensaje sugerido sin IA ([lib/plantillas.js](lib/plantillas.js), en la voz de cada país y con el link de la demo si ya
está), para mandar por WhatsApp o email, y el **registro de cada contacto** (`pipeline.contactos`: por dónde, qué pasó,
detalle, en qué etapa queda y cuándo es el próximo, que se sugieren solos); el **historial** completo (`historial`:
encontrado, diagnosticado, demo, contactos, notas y cambios de etapa, con fecha y autor), y los datos del negocio para
corregirlos. La demo avanza con la etapa y al mandarla queda como enviada.

Lo de antes del CRM: Radar armaba solo un mensaje (con Claude) y una demo por negocio sobre la plantilla de su rubro
(`analisis`). Eso ya no existe; los links de esas demos siguen andando (`d/index.html`, `api/demos.js`) y la ficha los
muestra ("demo automática"), igual que si el negocio la abrió. Las pantallas viejas (`#planilla`, `#crm`, `#lote`,
`#analizar`) llevan a las nuevas.

5. **Reporte** (`api/planilla.js`, `planilla/Codigo.gs`): cada cambio se manda solo a una planilla de Google Sheets
   (hojas Leads, Actividad y Resumen), con el diagnóstico, la oferta, la demo y el último contacto.

Países, zonas y rubros (con sus búsquedas en cada país e idioma): [lib/config.js](lib/config.js). El panel lo importa
directo, así que para sumar un rubro o una zona alcanza con editar ese archivo. Diseño y textos base de las demos de antes,
por familia de rubros: [lib/temas.js](lib/temas.js).

## Plantillas de la vitrina

En **Plantillas de la vitrina** (menú Maná) se cargan páginas completas por rubro que se muestran en el sitio de Maná
(abajo). Ya no se usan para armar demos solas: desde la ficha de un negocio sin demo se puede ver la de su rubro con sus
datos ("¿Necesitás una base?"), como punto de partida de la demo que le hacemos.

- **Cargar**: un archivo HTML, el código pegado o un link (`api/plantillas.js` baja la página y el panel le agrega `<base>`
  para que sus imágenes y estilos sigan cargando del original). Para qué rubros (o una categoría entera, o "cualquier rubro
  sin plantilla propia"), en qué idioma y, si hace falta, para qué países. Sin tildar "Mostrarla en la vitrina de Maná" queda como borrador.
- **Qué cambia** ([lib/demo.js](lib/demo.js)): los campos `{{nombre}}`, `{{telefono}}`, `{{titulo|texto si falta}}` y
  compañía (lista en `CAMPOS`); los datos del negocio de ejemplo escritos al cargarla; todos los links de WhatsApp, llamar,
  email y Google Maps; `data-radar="logo"` y `data-radar-si="campo"` (se saca si el negocio no tiene ese dato). El color
  principal y sus tonos pasan al color de la marca del negocio ([lib/colores.js](lib/colores.js)) manteniendo el contraste.
- **Tipos de negocio**: si el rubro distingue tipos (`enfoques` en lib/config.js: en constructoras, desarrolladoras,
  viviendas y obras para empresas; en salud privada, implantes, estética dental y ortodoncia, centros integrales, cirugía
  plástica y medicina estética; en arquitectura, estudios residenciales, interiorismo y reformas, y corporativa), una
  plantilla se puede marcar para uno. `enfoqueDe` saca el tipo de un negocio de su nombre y su web: la ficha lo muestra y
  la base para la demo es la plantilla de su tipo (`plantillaAutomatica`).
- **Instrucciones para la IA** ([lib/instrucciones.js](lib/instrucciones.js)): en "Cómo armar una plantilla" se elige el
  rubro y el tipo de negocio y sale el pedido completo: páginas, funciones del rubro, qué hace que el cliente escriba,
  diseño, reglas técnicas para Radar (páginas con `data-pagina` y `data-ir`, campos, país y moneda, WhatsApp) y honestidad.
- **Las demos de antes y la base**: llevan `pl` (la plantilla), `pa` (país: moneda y textos), `cm` (color), `lo` (logo) y `e` (email). `d/index.html` baja la página de
  `GET /api/plantillas?id=` (pública, con caché de un minuto), la adapta y la muestra en un iframe aislado (sin el origen del
  panel, así sus scripts no leen la contraseña guardada). Los formularios no mandan nada. Si la plantilla no carga, sale la
  demo básica. Las eliminadas siguen respondiendo, así no se rompen las demos automáticas ya mandadas; editarla las cambia.
- **Vitrina en Maná**: el sitio del estudio ([Damsh-bit/mana](https://github.com/Damsh-bit/mana)) muestra solas las
  plantillas activas, por rubro, en la home y en `/rubros/<rubro>` (el link que se le pasa a un cliente). Las saca de
  `GET /api/plantillas` sin `id` (pública, con CORS y caché de un minuto: lo que se carga o se activa acá aparece allá al
  rato) y cada página de `GET /api/plantillas?id=…&vitrina`, que solo responde mientras la plantilla está activa. A un
  rubro le tocan las plantillas que lo nombran y después las de su categoría; las de "cualquier rubro" no salen. Se ven
  con datos de ejemplo y se adaptan con el mismo `adaptarPlantilla` de las demos. Un borrador (sin "Mostrarla en la
  vitrina") no aparece. No muestra notas, referencias ni quién la cargó.
- Tabla `radar.plantillas` ([db/esquema.sql](db/esquema.sql)). Ojo con el nombre: `lib/plantillas.js` son los mensajes
  sugeridos, no estas páginas.
- [plantillas/](plantillas/): copia de las plantillas armadas acá, para editarlas y volver a subirlas desde el panel
  ("Editar y probar", subir el archivo). La que vale es la de la base. Se publican en `/plantillas/` (sin indexar),
  así se pueden traer con "Traer de un link".
  - Constructoras y desarrolladoras: tres sitios completos de 7 páginas que se turnan según el tipo de negocio. Navegan sin
    recargar (`data-pagina` y `data-ir`, sin tocar la dirección porque la demo va en un iframe), calculan precios con
    valores de ejemplo de cada país en su moneda (`data-pais`, `data-moneda`) y todo lo que se elige termina en un WhatsApp
    armado. Si el negocio no tiene WhatsApp, sacan lo marcado con `data-solo-whatsapp` y muestran lo de `data-sin-whatsapp`.
    - [desarrolladora.html](plantillas/desarrolladora.html) (desarrolladoras): emprendimientos con filtros, ficha con
      unidades disponibles piso por piso, planos por tipología, avance de obra, simulador de cuotas, calculadora de renta y
      agenda de visitas.
    - [viviendas.html](plantillas/viviendas.html) (viviendas y sin tipo claro): modelos con plano, cotizador por m² con plazo
      y pagos por etapa, muestra del portal de seguimiento de obra, galería, tradicional vs. steel frame y contacto guiado.
    - [corporativa.html](plantillas/corporativa.html) (obras para empresas y sin tipo claro): proyectos por sector con ficha,
      servicios con alcance, cronograma interactivo, reporte semanal, seguridad y cotización en 4 pasos por WhatsApp o email.
    - [constructoras.html](plantillas/constructoras.html): la primera, de una sola página. Quedó como borrador.
  - Salud privada: tres sitios completos de 7 páginas para clínicas dentales, que se turnan según el tipo (los negocios de
    salud que trae Radar son, casi todos, odontológicos). Basados en ClearChoice, Vitaldent, Sanitas Dental, Dental Total,
    Invisalign, Ortiz-Vigón y Padrós. Mismo manejo de páginas, país, moneda y WhatsApp que los de constructoras, más las
    palabras de cada país (`data-p`: turno o cita, obra social o seguro, matrícula o colegiado, guardia o urgencias). Avisos
    legales de salud, sin promesas de resultados ni antes y después de pacientes; equipo, precios y agenda de ejemplo.
    - [implantes.html](plantillas/implantes.html) (implantes y sin tipo claro): soluciones por situación, el implante en tres
      piezas, implante vs. puente vs. dentadura, test con un dibujo de la boca para marcar los dientes que faltan, presupuestador
      con desglose y cuotas, cronograma con carga inmediata o convencional, guía de recuperación, viajes para pacientes de
      otras ciudades y turnos con agenda.
    - [sonrisa.html](plantillas/sonrisa.html) (estética dental y ortodoncia, y sin tipo claro): simulador de blanqueamiento
      con comparador, tratamientos con ficha, resina vs. porcelana, un día con alineadores, calculadora de alineadores, test de
      sonrisa con plan sugerido, planificador para un evento, precios y paquetes, y reserva con calendario por profesional.
    - [integral.html](plantillas/integral.html) (centros integrales y sin tipo claro): reserva rápida, "¿qué te pasa?" que
      orienta a la especialidad, turnos en 4 pasos con agenda semanal, guardia con estado en vivo y guía de urgencias,
      buscador de coberturas, precios particulares, plan familiar, guía por edad para chicos y sedes con horario.
    - [salud.html](plantillas/salud.html): la primera, de una sola página. Queda para cirugía plástica y medicina estética
      hasta que tengan las suyas.
  - Arquitectura e interiorismo: tres sitios completos con estilos bien distintos, que se turnan según el tipo de estudio.
    Salen de revisar Olson Kundig, BIG, Snøhetta, Zaha Hadid, MVRDV, Heatherwick, Gensler, GLUCK+, Norm, Fran Silvestre,
    Kelly Wearstler, Studio McGee, Havenly, Decorilla y Contract Workplaces (la auditoría y las funciones ideales están en
    [docs/arquitectura-auditoria.md](docs/arquitectura-auditoria.md), que no se publica). Animaciones con GSAP (ScrollTrigger,
    SplitText y Flip) y Motion, cargados de jsDelivr; modelos 3D con Three.js, que se baja solo al abrir esa página. Si una
    librería no carga, el sitio se ve completo sin animaciones, y con "reducir movimiento" no se anima nada. Mismo manejo de
    páginas, país, moneda y WhatsApp que las demás, más `data-ciudad` en el <html> y `#email-principal` en la de corporativo
    (sin email, se sacan los botones de email). Los colores fijos que no son de la marca van en hsl() o sin "#", para que el
    cambio de color de Radar no los toque.
    - [estudio.html](plantillas/estudio.html) (estudios residenciales y sin tipo claro): minimalista, papel y negro con un
      acento. Presentación que dibuja un corte, proyectos en horizontal, "del plano a la obra" (boceto, planta, volumen y foto
      con el scroll), proyectos con filtros y vista en grilla o lista (Flip), ficha con planta interactiva y comparador del
      dibujo a la obra, casa en 3D con el sol según la hora, la estación y el hemisferio, corte y plantas separadas, obra y
      honorarios por etapa con cronograma, brief en cinco pasos con referencias y agenda de la primera reunión.
    - [interiorismo.html](plantillas/interiorismo.html) (interiorismo y reformas, y sin tipo claro): cálido y editorial, serif
      itálica y arcos. Collage con profundidad, cinta de materiales, proyectos donde el fondo toma el color de cada uno, ficha
      con puntos de materiales sobre la foto, antes y después, test de estilo, moodboard, living en 3D hecho con CSS (paredes,
      piso, sofá y luz), paquetes con precio, calculadora de reforma con cronograma por gremio y visita con calendario.
    - [espacios.html](plantillas/espacios.html) (arquitectura corporativa y comercial): moderno y oscuro. Torre en 3D que se
      arma piso por piso y se despieza con el scroll, sectores, casos con números y mapa, planta por usos, explorador 3D por
      capas (estructura, losas, núcleo, fachada, instalaciones, mobiliario) con pisos, mapa de ocupación y corte, calculadora
      de oficina con planta orientativa y pedido de propuesta en cuatro pasos por WhatsApp o email.

## Demos hechas a mano

[demos/](demos/) guarda las webs que armamos para mostrarle a un prospecto, una carpeta por cliente, publicadas en
`/demos/<cliente>/` (sin indexar). Son estáticas (HTML, CSS y JS sin dependencias) y todo lo que el visitante pide termina
en un WhatsApp armado. Cada una tiene su `DISEÑO.md` (no se publica) con lo que se relevó del negocio, las vistas y lo que
falta confirmar con el dueño. El link va en la ficha del negocio, en la demo.

- [demos/sauzalito/](demos/sauzalito/): Sauzalito · Bodegón del Bajo (San Isidro). Carta real con precios, pedido online,
  reservas en 4 pasos, pizza mitad y mitad, agenda, mesa grande con presupuesto, el lugar, tarjeta de regalo, trabajá con
  nosotros y contacto.

## Referidos de Maná

Los que escriben solos desde el sitio del estudio ([Damsh-bit/mana](https://github.com/Damsh-bit/mana), el formulario
"Hablemos" de `assets/js/hablemos.js`) entran como un negocio más, con `fuente: 'mana'` y lo que contaron en `referido`:
qué proyecto quieren, para qué, qué funciones, qué contenido ya tienen, presupuesto, plazo, por dónde prefieren que les
escriban, su mensaje y desde qué página (y qué diseño) escribieron.

- **`POST /api/referidos`** ([api/referidos.js](api/referidos.js)): público y sin contraseña, con CORS solo para el sitio
  de Maná (el publicado, sus vistas previas de Vercel y localhost; un dominio propio va en `MANA_ORIGENES`). Guarda solo
  las claves conocidas ([lib/referidos.js](lib/referidos.js), que también tiene los textos que muestra el panel: si el
  formulario suma una opción, va acá), descarta robots (campo trampa y envíos de menos de 4 segundos) y limita los envíos:
  3 cada 10 minutos y 8 por día por conexión (se guarda una huella de la IP, no la IP) y 150 por día entre todos. Deja
  también el evento en la actividad.
- **Consentimiento**: sin la casilla de la política de privacidad de Maná marcada (`privacidad.acepta`) no se guarda
  nada; con ella, `referido.consentimiento` guarda la versión de la política que aceptó y la fecha (la prueba que pide la
  Ley 25.326). La política dice que una consulta sin trabajo se borra a los 2 años del último contacto y que quien
  escribió puede pedir verla, corregirla o borrarla: eso se hace a mano desde el panel o en la base.
- **En el panel**: la pestaña **Referidos de Maná** de Prospectos (con sus columnas: cuándo llegó, qué quiere,
  presupuesto y plazo, y los botones para responderle por WhatsApp, email o llamada, primero lo que prefiere y con el
  saludo ya escrito). En Hoy, "Respondé N referidos de Maná" va antes que todo y hay un bloque con los que esperan
  respuesta; en el tablero tienen su columna mientras nadie les respondió. La ficha muestra "Lo que contó en Maná", el
  saludo como mensaje sugerido y la oferta según lo que pidió. Cuando se les cambia la etapa, entran al tablero como
  cualquiera y cuentan en "En conversación" y "Clientes".
- No son prospectos (`leads()` en app.js los deja afuera; `todos()` los incluye): no se diagnostican solos ni aparecen
  en "Para revisar".
- Funciones de Vercel: con esta son 10 de las 12 que permite el plan Hobby.

## Diseño

[estilos.css](estilos.css) es el sistema de diseño: todos los colores, medidas y sombras son variables, en claro y oscuro
(automático según el dispositivo, o elegido en Configuración → Apariencia y guardado en `radar-tema`). Tipografía Geist e
íconos propios (el sprite `#i-*` de [index.html](index.html), `ico()` en app.js). Tres tamaños:

- **Escritorio** (900 px o más): menú lateral fijo; Hoy en dos columnas desde 1200 px.
- **Celular y tablet chica**: barra arriba con el menú que se desliza, los cinco pasos abajo (con lo pendiente y el que toca
  ahora), la ficha a pantalla completa y la barra de selección de Prospectos sobre los pasos.
- **Menos de 720 px**: las listas y la planilla de Prospectos pasan a una tarjeta por negocio (cada celda lleva `data-label`)
  y el orden se elige en "Ordenar".

La ayuda de cada paso ("Cuándo usar este paso…") arranca cerrada y se recuerda si la abrís (`radar-ayuda2-<paso>`).

## Stack

HTML + JavaScript sin framework. Funciones serverless de Vercel en `api/` (Node 24, región `gru1`, São Paulo).
Única dependencia: `postgres` (driver de la base).

## Base de datos

Postgres en Supabase: proyecto `radar-panel` (ref `fwzrewhsnyueismftffo`, región `sa-east-1`) de la organización
"Papi y Padri". Tablas en el esquema `radar` ([db/esquema.sql](db/esquema.sql)): `leads` (un negocio por fila, en
JSON), `eventos` (actividad), `batches`, `ajustes` (uno por persona), `uso` (cupo de Google), `plantillas` (las
plantillas de demo) y `demos` (los links cortos y sus visitas). La API pública de Supabase no expone ese esquema:
solo entra el panel con el usuario `radar_app`.

- `api/datos.js` baja lo que cambió (por páginas, con un cursor por fecha) y sube los cambios de cada navegador.
  Cada negocio se junta con lo que ya hay en la base ([lib/fusion.js](lib/fusion.js)): auditoría, análisis y
  seguimiento ganan por su fecha, igual que la demo (`demo_manual`) y el diagnóstico a mano (`diagnostico`); las notas y los
  contactos registrados se suman. Los borrados quedan como fila vacía para que el otro se entere.
- Cada navegador guarda una copia en IndexedDB para abrir rápido y seguir andando sin internet. Cada 20 segundos (con
  la pestaña a la vista) trae lo que cambió el otro. La primera vez sube lo que tenía de antes de la base.
- `DATABASE_URL` usa el pooler en **modo sesión** (puerto 5432). En modo transacción (6543) las consultas en paralelo
  se quedan colgadas.
- Links cortos de las demos (`api/demos.js`, tabla `radar.demos`): `/d/<nombre>-<id>` en vez de los datos comprimidos
  en el link (que pasaban los 900 caracteres). El id sale del contenido (`idDemo` en lib/fusion.js), así un link mandado no
  cambia nunca. La demo avisa cada vez que la abre el negocio (`vistas`, sin contar las vistas previas del panel, que van
  con `?panel`) y Hoy y la ficha lo muestran (solo las demos automáticas de antes: las nuestras se publican en otro lado). Sin base, los links siguen siendo los largos.
- `api/latido.js` corre una vez por día (cron de Vercel) para que Supabase no pause la base por inactividad.

## Variables de entorno

Ver [.env.example](.env.example). Las obligatorias son `PANEL_PASSWORD`, `GOOGLE_MAPS_API_KEY` y `DATABASE_URL` (sin
ella los datos quedan solo en cada navegador). `PLANILLA_URL` activa el reporte en Google Sheets. Las de la base están cargadas solo en Production: los deploys de
vista previa no tocan los datos reales.

## Operar gratis

- **Google Places**: 1.000 búsquedas gratis por mes (Text Search con teléfono, web y reseñas). En Google Cloud,
  Places API (New) → Cuotas → `SearchTextRequest` por día: 30. Así nunca se pasa del cupo. El panel cuenta las
  búsquedas de los dos en la base (tabla `radar.uso`, [lib/uso.js](lib/uso.js)), por día de Google (medianoche de
  California), y no deja empezar una que no entra. Los topes se cambian con `PLACES_LIMITE_DIARIO` y `PLACES_CUPO_MES`.
- **PageSpeed**: gratis.
- **Google Sheets**: gratis, con Apps Script.
- **Supabase**: plan gratis (500 MB de base). Pausa las bases que pasan una semana sin uso: el latido diario lo evita.
- **Vercel**: plan Hobby (es para uso personal; cuando facture, plan Pro).

## Reporte en Google Sheets

1. En la planilla: Extensiones → Apps Script. Pegar [planilla/Codigo.gs](planilla/Codigo.gs) y guardar.
2. Implementar → Nueva implementación → Aplicación web. Ejecutar como: yo. Acceso: cualquier usuario.
3. Cargar la URL `/exec` en Vercel como `PLANILLA_URL` y hacer Redeploy.

La URL es la llave de escritura de la planilla: no la publiques. Si cambiás el script, Implementar → Gestionar
implementaciones → editar → Nueva versión (la URL no cambia).

## Deploy

El proyecto de Vercel está conectado a [Damsh-bit/radar-panel](https://github.com/Damsh-bit/radar-panel):
cada push a `main` publica en producción y cada push a otra rama genera un deploy de vista previa.
