# Radar

Panel para encontrar negocios con webs flojas, venderles una nueva y llevar cada contacto hasta la venta.

Producción: https://radar-panel-sandy.vercel.app (proyecto `radar-panel` en el equipo
`damiancoroneldev-3145s-projects` de Vercel).

## Cómo funciona

El panel es un camino de 5 pasos, en el menú y en ese orden. La pantalla **Hoy** (`vistaInicio` y `siguientePaso` en
[app.js](app.js)) mira cómo está todo y dice qué conviene hacer ahora: primero rehacer los mensajes viejos (si hay),
después los seguimientos, los mensajes listos, preparar más, revisar webs y recién al final buscar. Debajo, el tablero:
listos para contactar y para cuántos días de trabajo alcanzan, contactados hoy, seguimientos, quiénes abrieron su demo,
la lista de tareas tildada, de dónde salen los próximos contactos, los cupos que quedan (Google Places del día y del mes,
espacio de la base, gasto en Claude), el embudo de punta a punta, contactados por día y qué plantilla usa cada demo. Cada paso explica qué hace, cuándo usarlo, cuándo no y sus
límites (`PROCESO` en app.js), y al terminar ofrece el siguiente. El tutorial guiado ([tour.js](tour.js), recorridos en
`TOURS`) arranca solo la primera vez en cada navegador y se vuelve a abrir con "Ver el tutorial" o "Cómo se usa esta
pantalla".

Trazabilidad (sección "trazabilidad" en [app.js](app.js)): cada paso deja a la vista qué hizo, cuándo, quién y a dónde fue
cada negocio. Buscar, Revisar webs y Preparar mensajes tienen al pie la lista de lo hecho (lo último primero, con buscador:
`tablaTraza`) y al terminar muestran la tanda recién hecha. De cada negocio se ve dónde está ahora (`dondeEsta`: en Contactar y
en qué puesto, en la fila, esperando el batch, debajo de la prioridad mínima o la pestaña de Seguimiento, con link) y, en su
detalle, el recorrido completo (`recorrido`: encontrado, revisado, preparado, demo cambiada, cambios de etapa, demo abierta).
Cada mensaje guarda quién lo preparó (`analisis.quien`, igual que `auditoria.quien` y `encontrado_por`) y dice con qué
plantilla salió su demo (la de su rubro, la de su categoría, la general o la básica) y si está **a su medida** (plantilla de
su rubro y textos de Claude), **a medias** o es **genérica** (`adaptacion`). Antes de preparar, la vista previa dice qué
plantilla le toca a cada uno. Los rubros con negocios para contactar sin plantilla propia (`rubrosSinPlantilla`) salen en
Hoy, en Plantillas (con las instrucciones para la IA de ese rubro) y al elegir rubros en Buscar. Los mensajes sin mandar
hechos sin Claude se rehacen con Claude desde Preparar mensajes (de a los que se van a mandar pronto, cada uno con su
plantilla), y Hoy lo propone si el lote del día los tiene. Todos los negocios filtra por paso y ordena por lo más reciente.

Topes para no equivocarse: una búsqueda que no entra en el cupo de Google no se puede empezar; al buscar se revisan solas
las webs nuevas; Preparar mensajes sugiere cuántos (lo que falta para el lote del día), muestra el costo de Claude antes y
pide confirmar si pasa de medio dólar; Contactar recuerda marcar como contactado y pregunta antes de pasar el lote del día.

1. **Buscar** (`api/buscar.js`, `lib/places.js`): negocios por país, zona y rubro con Google Places, o importando un CSV.
   Países: Argentina, España, México, Estados Unidos (en inglés o en español) y Canadá. Más de 70 rubros agrupados por
   categoría, o cualquier otro escrito a mano.
2. **Auditar** (`api/auditar.js`, `lib/auditar.js`): HTTPS, adaptación a celular, PageSpeed, año del pie de página,
   plataforma, textos de relleno, WhatsApp o formulario.
3. **Puntaje** (`lib/puntaje.js`): prioridad = 65 % qué tan mala es la web + 35 % cuántas reseñas tiene.
4. **Analizar** (`api/analizar.js`, `lib/claude.js`, `lib/plantillas.js`): Claude escribe el primer mensaje y los
   textos que personalizan la demo: título, bajada, hasta 6 servicios, 3 o 4 diferenciales, 4 o 5 preguntas frecuentes,
   el párrafo de quiénes son y el botón. Sabe qué tipo de negocio es (los enfoques del rubro) y qué plantilla usa su demo,
   así escribe para ese sitio. Sin `ANTHROPIC_API_KEY` usa textos base y la demo deja los de la plantilla. El idioma y el
   tono salen del país de cada negocio: voseo (Argentina), tuteo (España), usted (México e hispanos de EE. UU.) o inglés.
   Al preparar, cada negocio queda con su plantilla fija (`analisis.plantilla`) y la versión del pedido (`VERSION_DEMO`).
5. **Contactar y seguir** (`app.js`): lote del día con links de WhatsApp, seguimientos a los 3 y 7 días y pipeline
   nuevo → contactado → respondió → llamada → propuesta → ganado / perdido / baja.
6. **Planilla** (`app.js`): el CRM. Los negocios analizados pasan a una tabla con pestañas (Referidos de Maná, Para contactar, Contactados,
   En conversación, Clientes, Descartados, Todos) donde se edita en la celda el estado, quién lo contactó y cuándo, el
   próximo seguimiento, quién está a cargo, cómo va su web nueva y las notas. Se descarga como CSV para Excel.
7. **Reporte** (`api/planilla.js`, `planilla/Codigo.gs`): cada cambio se manda solo a una planilla de Google Sheets
   (hojas Leads, Actividad y Resumen).

Países, zonas, rubros (con sus búsquedas en cada país e idioma) y el contexto que recibe Claude: [lib/config.js](lib/config.js).
El panel lo importa directo, así que para sumar un rubro o una zona alcanza con editar ese archivo. Diseño y textos base de
las demos por familia de rubros, en español neutro e inglés: [lib/temas.js](lib/temas.js).

## Plantillas de demo por rubro

En **Plantillas por rubro** (menú Demos) se cargan páginas completas, una por rubro, que pasan a ser la base de la demo de
cada negocio de ese rubro. Los rubros sin plantilla siguen con la demo básica de `lib/temas.js`. No gasta más con Claude:
los textos que se insertan son los mismos del mensaje.

- **Cargar**: un archivo HTML, el código pegado o un link (`api/plantillas.js` baja la página y el panel le agrega `<base>`
  para que sus imágenes y estilos sigan cargando del original). Para qué rubros (o una categoría entera, o "cualquier rubro
  sin plantilla propia"), en qué idioma y, si hace falta, para qué países. Sin tildar "Usarla en las demos" queda como borrador.
- **Qué cambia** ([lib/demo.js](lib/demo.js)): los campos `{{nombre}}`, `{{telefono}}`, `{{titulo|texto si falta}}` y
  compañía (lista en `CAMPOS`); los datos del negocio de ejemplo escritos al cargarla; todos los links de WhatsApp, llamar,
  email y Google Maps; `data-radar="logo"` y `data-radar-si="campo"` (se saca si el negocio no tiene ese dato). El color
  principal y sus tonos pasan al color de la marca del negocio ([lib/colores.js](lib/colores.js)) manteniendo el contraste.
- **Cuál usa cada negocio**: la de su rubro en su idioma, si no la de su categoría y si no la general; la de su país antes
  que la de todos. Si el rubro distingue tipos de negocio (`enfoques` en lib/config.js: en constructoras,
  desarrolladoras, viviendas y obras para empresas; en salud privada, clínicas de implantes, estética dental y ortodoncia,
  centros integrales, cirugía plástica y medicina estética; en arquitectura, estudios residenciales, interiorismo y reformas, y
  arquitectura corporativa y comercial), `enfoqueDe` lo saca de su nombre y su web y van primero las plantillas
  marcadas para ese tipo ("general": los que no muestran ninguno). Entre las que empatan se turnan: al preparar el mensaje le
  toca la que menos negocios tiene (`asignarPlantillas`) y queda fija. En el detalle del negocio se elige otra, el color (automático: el que vio Claude en la captura,
  `color_marca`, o el de su web, `auditoria.color_web`) y el logo (el de su web solo si se elige: a veces es otra imagen).
- **Limpiar y rehacer** (`abrirLimpieza`): los mensajes sin mandar hechos con una versión anterior, con una plantilla
  que ya no se usa o que ya no les toca (llegaron otras más a su medida) o sin plantilla cuando ahora su rubro tiene (`esViejo`) se rehacen con su plantilla. Aparece como próximo
  paso en Hoy. Sin Claude es gratis; con Claude muestra el costo y ofrece batch. Lo ya contactado no se toca.
- **Instrucciones para la IA** ([lib/instrucciones.js](lib/instrucciones.js)): en "Cómo armar una plantilla" se elige el
  rubro y el tipo de negocio y sale el pedido completo: páginas, funciones del rubro, qué hace que el cliente escriba,
  diseño, reglas técnicas para Radar (páginas con `data-pagina` y `data-ir`, campos, país y moneda, WhatsApp) y honestidad.
- **La demo**: lleva `pl` (la plantilla), `pa` (país: moneda y textos), `cm` (color), `lo` (logo) y `e` (email). `d/index.html` baja la página de
  `GET /api/plantillas?id=` (pública, con caché de un minuto), la adapta y la muestra en un iframe aislado (sin el origen del
  panel, así sus scripts no leen la contraseña guardada). Los formularios no mandan nada. Si la plantilla no carga, sale la
  demo básica. Las eliminadas siguen respondiendo, así no se rompen las demos ya mandadas; editarla cambia todas sus demos.
- **Vitrina en Maná**: el sitio del estudio ([Damsh-bit/mana](https://github.com/Damsh-bit/mana)) muestra solas las
  plantillas activas, por rubro, en la home y en `/rubros/<rubro>` (el link que se le pasa a un cliente). Las saca de
  `GET /api/plantillas` sin `id` (pública, con CORS y caché de un minuto: lo que se carga o se activa acá aparece allá al
  rato) y cada página de `GET /api/plantillas?id=…&vitrina`, que solo responde mientras la plantilla está activa. A un
  rubro le tocan las plantillas que lo nombran y después las de su categoría; las de "cualquier rubro" no salen. Se ven
  con datos de ejemplo y se adaptan con el mismo `adaptarPlantilla` de las demos. Un borrador (sin "Usarla en las
  demos") no aparece. No muestra notas, referencias ni quién la cargó.
- Tabla `radar.plantillas` ([db/esquema.sql](db/esquema.sql)). Ojo con el nombre: `lib/plantillas.js` son los mensajes sin IA,
  no estas páginas.
- [plantillas/](plantillas/): copia de las plantillas armadas acá, para editarlas y volver a subirlas desde el panel
  ("Editar y probar", subir el archivo). La que usan las demos es la de la base. Se publican en `/plantillas/` (sin indexar),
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
- **En el panel**: la pestaña **Referidos de Maná** de Seguimiento (con sus columnas: cuándo llegó, qué quiere,
  presupuesto y plazo, y los botones para responderle por WhatsApp, email o llamada, primero lo que prefiere y con el
  saludo ya escrito). En Hoy, "Respondé N referidos de Maná" va antes que todo y hay un bloque con los que esperan
  respuesta. El detalle muestra "Lo que contó en Maná". Cuando se les cambia el Estado, aparecen también en la pestaña de
  esa etapa y cuentan en "En conversación" y "Ventas".
- No entran en la prospección (`leads()` en app.js los deja afuera; `todos()` los incluye): no se revisan, no se les prepara
  mensaje, no van al lote ni al embudo de "De punta a punta".
- Funciones de Vercel: con esta son 11 de las 12 que permite el plan Hobby.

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
  seguimiento ganan por su fecha y las notas se suman. Los borrados quedan como fila vacía para que el otro se entere.
- Cada navegador guarda una copia en IndexedDB para abrir rápido y seguir andando sin internet. Cada 20 segundos (con
  la pestaña a la vista) trae lo que cambió el otro. La primera vez sube lo que tenía de antes de la base.
- `DATABASE_URL` usa el pooler en **modo sesión** (puerto 5432). En modo transacción (6543) las consultas en paralelo
  se quedan colgadas.
- Links cortos de las demos (`api/demos.js`, tabla `radar.demos`): `/d/<nombre>-<id>` en vez de los datos comprimidos
  en el link (que pasaban los 900 caracteres). El id sale del contenido (`idDemo` en lib/fusion.js), así un link mandado no
  cambia nunca. La demo avisa cada vez que la abre el negocio (`vistas`, sin contar las vistas previas del panel, que van
  con `?panel`) y Hoy, Contactar y el detalle lo muestran. Sin base, los links siguen siendo los largos.
- `api/latido.js` corre una vez por día (cron de Vercel) para que Supabase no pause la base por inactividad.

## Variables de entorno

Ver [.env.example](.env.example). Las obligatorias son `PANEL_PASSWORD`, `GOOGLE_MAPS_API_KEY` y `DATABASE_URL` (sin
ella los datos quedan solo en cada navegador). Sin `ANTHROPIC_API_KEY` los mensajes salen de plantillas, y
`PLANILLA_URL` activa el reporte en Google Sheets. Las de la base están cargadas solo en Production: los deploys de
vista previa no tocan los datos reales.

## Operar gratis

- **Google Places**: 1.000 búsquedas gratis por mes (Text Search con teléfono, web y reseñas). En Google Cloud,
  Places API (New) → Cuotas → `SearchTextRequest` por día: 30. Así nunca se pasa del cupo. El panel cuenta las
  búsquedas de los dos en la base (tabla `radar.uso`, [lib/uso.js](lib/uso.js)), por día de Google (medianoche de
  California), y no deja empezar una que no entra. Los topes se cambian con `PLACES_LIMITE_DIARIO` y `PLACES_CUPO_MES`.
- **PageSpeed**: gratis.
- **Claude**: opcional. Sin clave, plantillas.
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
