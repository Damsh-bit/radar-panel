// Datos de Sauzalito. La carta es la de menu.maxirest.com/10929 (octubre de 2026).

export const NEGOCIO = {
  nombre: 'Sauzalito',
  bajada: 'Bodegón del Bajo',
  direccion: 'Primera Junta 1094, San Isidro',
  referencia: 'Galería El Faro · Bajo de San Isidro',
  llegar: 'A 3 cuadras de la estación San Isidro',
  cp: 'B1642DZH',
  lat: -34.4611808,
  lng: -58.5075974,
  telefono: '011 4732-1873',
  telefonoLink: '+541147321873',
  whatsapp: '5491158511167',
  whatsappVisible: '11 5851-1167',
  instagram: 'https://www.instagram.com/sauzalito_hornodebarro/',
  instagramUsuario: '@sauzalito_hornodebarro',
  rappi: 'https://www.rappi.com.ar/restaurantes/112081-sauzalito-horno-de-barro',
  maps: 'https://maps.google.com/?cid=8104636589395945271',
  rating: 4.6,
  resenas: 4944,
  seguidores: '15 mil',
  // Todos los días de 8:30 a 2 (del día siguiente), en minutos desde la medianoche.
  abre: 8 * 60 + 30,
  cierra: 2 * 60,
};

export const TURNOS = [
  { id: 'desayuno', nombre: 'Desayuno', desde: '08:30', hasta: '11:30', icono: 'cafe' },
  { id: 'almuerzo', nombre: 'Almuerzo', desde: '12:00', hasta: '15:30', icono: 'plato' },
  { id: 'merienda', nombre: 'Merienda', desde: '16:00', hasta: '19:30', icono: 'cafe' },
  { id: 'cena', nombre: 'Cena', desde: '20:00', hasta: '23:30', icono: 'luna' },
  { id: 'trasnoche', nombre: 'Trasnoche', desde: '23:30', hasta: '01:30', icono: 'estrella' },
];

// v: sin carne · h: al horno de barro · c: de la casa · x: para compartir
const it = (id, nombre, precio, desc = '', tags = '') => ({ id, nombre, precio, desc, tags: tags ? tags.split(' ') : [] });

export const CARTA = [
  {
    id: 'picar', nombre: 'Para picar', nota: 'Para el centro de la mesa, mientras se calienta el horno.',
    items: [
      it('papas-sauza', 'Papas Sauza', 16000, 'Bastón con salsa crema de verdeo, queso azul, panceta y tomates cherry.', 'c x'),
      it('provoleta', 'Provoleta', 17000, 'Con tomate cherry y rúcula, al horno de barro.', 'h v x'),
      it('faina-brie', 'Fainá de brie y cebollas caramelizadas', 8000, '', 'h v x'),
      it('faina-morron', 'Fainá morrón y muzzarella', 8000, '', 'h v x'),
      it('faina-muza', 'Fainá muzza, tomate y aceite de ajo', 8000, '', 'h v x'),
      it('faina-rucula', 'Fainá rúcula y tomates', 8000, '', 'h v x'),
      it('faina-verdeo', 'Fainá verdeo', 8000, '', 'h v x'),
      it('faina', 'Fainá tradicional', 4000, '', 'h v x'),
      it('nachos', 'Nachos', 13500, 'Con guacamole y cherry.', 'v x'),
      it('papas', 'Papas fritas', 8000, 'Bastón, ¡muy ricas!', 'v x'),
      it('papas-gratinadas', 'Papas fritas gratinadas', 16000, 'Bastón con queso azul, muzzarella y parmesano.', 'v x'),
      it('rabas', 'Rabas', 17000, '8 aros con un mix de verdes.', 'x'),
      it('tabla', 'Tabla de 3 ingredientes', 15000, 'Jamón cocido, longaniza, queso y pan.', 'x'),
      it('tortilla', 'Tortilla de papa', 16000, '', 'v x'),
    ],
  },
  {
    id: 'pizzas', nombre: 'Pizzas a la leña', nota: 'Hechas en el horno de barro. Grandes o chicas, y si no te decidís, mitad y mitad.', pizzas: true,
    items: [
      { id: 'pz-brie-cebolla', nombre: 'Queso brie y cebolla caramelizada', grande: 35000, chica: 22000, tags: ['c', 'v', 'h'], desc: 'La especialidad del maestro pizzero.' },
      { id: 'pz-muzza', nombre: 'Muzzarella', grande: 27000, chica: 18000, tags: ['v', 'h'] },
      { id: 'pz-fugazzeta', nombre: 'Fugazzeta', grande: 29000, chica: 20000, tags: ['v', 'h'] },
      { id: 'pz-napo', nombre: 'Napolitana', grande: 30000, chica: 19000, tags: ['v', 'h'] },
      { id: 'pz-napo-jamon', nombre: 'Napolitana con jamón', grande: 34000, chica: 22000, tags: ['h'] },
      { id: 'pz-muzza-jamon', nombre: 'Muzzarella con jamón', grande: 34000, chica: 22000, tags: ['h'] },
      { id: 'pz-jamon-morron', nombre: 'Jamón y morrones', grande: 33000, chica: 21000, tags: ['h'] },
      { id: 'pz-calabresa', nombre: 'Calabresa', grande: 33000, chica: 21000, tags: ['h'] },
      { id: 'pz-caprese', nombre: 'Caprese', grande: 33000, chica: 21000, tags: ['v', 'h'] },
      { id: 'pz-provolone', nombre: 'Provolone', grande: 34000, chica: 22000, tags: ['v', 'h'] },
      { id: 'pz-4quesos', nombre: 'Cuatro quesos', grande: 38000, chica: 24000, tags: ['v', 'h'] },
      { id: 'pz-azul', nombre: 'Queso azul y cebolla caramelizada', grande: 35000, chica: 22000, tags: ['v', 'h'] },
      { id: 'pz-brie-rucula', nombre: 'Brie y rúcula', grande: 35000, chica: 22000, tags: ['v', 'h'] },
      { id: 'pz-crudo', nombre: 'Jamón crudo y rúcula', grande: 35000, chica: 22000, tags: ['h'] },
      { id: 'pz-rucula-cherry', nombre: 'Rúcula, cherry y parmesano', grande: 35000, chica: 22000, tags: ['v', 'h'] },
      { id: 'pz-rucula-panceta', nombre: 'Rúcula y panceta', grande: 33000, chica: 22000, tags: ['h'] },
      { id: 'pz-tomates-secos', nombre: 'Rúcula y tomates secos al horno', grande: 35000, chica: 22000, tags: ['v', 'h'] },
      { id: 'pz-acelga', nombre: 'Crema de acelga y muzzarella', grande: 35000, chica: 22000, tags: ['v', 'h'] },
      { id: 'pz-anchoas', nombre: 'Anchoas y pomodoro con gremolata', grande: 27000, chica: 18000, tags: ['h'] },
    ],
  },
  {
    id: 'empanadas', nombre: 'Empanadas y canastitas', nota: 'Al horno de barro o fritas. Cada una $ 4.500.',
    items: [
      it('emp-bondiola-frita', 'Empanada frita de bondiola', 4500, 'La que más piden.', 'c'),
      it('emp-carne-frita', 'Empanada frita de carne', 4500),
      it('emp-pollo-frita', 'Empanada frita de pollo', 4500),
      it('emp-carne', 'Empanada de carne', 4500, '', 'h'),
      it('emp-pollo', 'Empanada de pollo', 4500, '', 'h'),
      it('emp-bondiola', 'Empanada de bondiola', 4500, '', 'h'),
      it('emp-jyq', 'Empanada de jamón y queso', 4500, '', 'h'),
      it('emp-verdura', 'Empanada de verdura', 4500, '', 'h v'),
      it('emp-choclo', 'Empanada de choclo', 4500, '', 'h v'),
      it('can-brie', 'Canastita de brie y cebolla caramelizada', 4500, '', 'h v'),
      it('can-caprese', 'Canastita caprese', 4500, '', 'h v'),
      it('can-muzza', 'Canastita de muzzarella y cebolla caramelizada', 4500, '', 'h v'),
      it('can-panceta', 'Canastita de panceta, muzzarella y cebolla', 4500, '', 'h'),
      it('can-margarita', 'Canastita margarita', 4500, '', 'h v'),
      it('can-roquefort', 'Canastita roquefort', 4500, '', 'h v'),
      it('can-rucula', 'Canastita rúcula y cherry', 4500, '', 'h v'),
    ],
  },
  {
    id: 'platos', nombre: 'De la cocina', nota: 'Los platos de siempre, abundantes, como en un bodegón.',
    items: [
      it('vacio', 'Vacío con papas', 27000, '6 horas de cocción al horno de barro. Una delicia sin precedente.', 'c h'),
      it('matambre-pizza', 'Matambre a la pizza', 27000, 'Con coleslaw y papas fritas.', 'h'),
      it('matambre-bbq', 'Matambre a la barbacoa', 27000, 'Con coleslaw y papas fritas.'),
      it('milanesa', 'Milanesa', 22000, 'Con papas fritas, calabaza asada u hojas verdes.'),
      it('milanesa-napo', 'Milanesa napolitana', 27000, 'Con papas fritas, calabaza asada u hojas verdes.'),
      it('milanesa-tomate', 'Milanesa con tomates asados y queso', 27000, 'Con papas fritas, calabaza asada u hojas verdes.'),
      it('suprema', 'Suprema', 22000, 'Con papas fritas, calabaza asada u hojas verdes.'),
      it('suprema-acelga', 'Suprema con crema de acelga', 27000, 'Con papas fritas, calabaza asada u hojas verdes.'),
      it('pinchos', 'Pinchos de pollo', 21000, '4 pinchos con salsa teriyaki y papas fritas.'),
      it('chicken-grill', 'Chicken grill', 25000, 'Pechuga grillada con calabaza asada y hojas verdes.'),
      it('brotola', 'Brótola al limón', 27000, 'Con cous cous, mix de verdes, calabaza y papas españolas.'),
      it('paella', 'Paella', 33000, 'Sugerencia del día.', 'x'),
      it('menu-infantil', 'Menú infantil', 24000, 'Burger o crispy con bastón. Incluye bebida y postre (flan o panqueque).'),
    ],
  },
  {
    id: 'pastas', nombre: 'Pastas', nota: 'Con salsa pomodoro o crema de verdeo.',
    items: [
      it('canelones', 'Canelones de verdura', 20400, 'Con salsa pomodoro, gratinados al horno de barro.', 'h v'),
      it('noquis', 'Ñoquis de papa gratinados', 18700, 'Con salsa pomodoro.', 'v'),
      it('ravioles-verdura', 'Ravioles de verdura, ricota y nuez', 24000, 'Con salsa pomodoro.', 'v'),
      it('ravioles-pollo', 'Ravioles de pollo y verdeo', 24000, 'Con salsa crema de verdeo.'),
      it('sorrentinos', 'Sorrentinos de jamón y queso', 20400, 'Con salsa pomodoro.'),
    ],
  },
  {
    id: 'hamburguesas', nombre: 'Hamburguesas y sándwiches', nota: 'Todas con papas fritas.',
    items: [
      it('burger-panceta', 'Hamburguesa con panceta', 23000, '2 medallones de carne con muzzarella, panceta ahumada, tomates y cebolla de verdeo.', 'c'),
      it('burger-provolone', 'Hamburguesa con provolone', 23000, '2 medallones de carne picada con cebolla, lechuga, tomate y provolone.'),
      it('burger-cancha', 'Hamburguesa de cancha', 23000, '2 medallones, lechuga, tomate, jamón y muzzarella.'),
      it('burger-vegana', 'Hamburguesa vegana', 23000, 'Medallón vegano, palta, lechuga, tomate y berenjenas en aceite, en pan de papa.', 'v'),
      it('sandwich-vacio', 'Sándwich de vacío', 23000, 'Vacío, lechuga y tomate en pan artesanal.'),
      it('sandwich-pollo', 'Sándwich de pollo', 23000, 'Pollo, lechuga, tomate y palta.'),
    ],
  },
  {
    id: 'ensaladas', nombre: 'Ensaladas',
    items: [
      it('blue-salad', 'Blue salad', 23000, 'Queso azul, mix de verdes, cebolla caramelizada, tomates cherry confitados y nueces.', 'v'),
      it('brie-salad', 'Brie salad', 23000, 'Queso brie, mix de verdes, tomates cherry confitados, castañas tostadas y croutons.', 'v'),
      it('vegetarian-salad', 'Vegetarian salad', 23000, 'Berenjena en aceite, palta, mix de verdes, sésamo tostado, tomate, cebolla caramelizada, calabazas horneadas y castañas.', 'v'),
      it('caesar', 'Caesar salad', 23000, 'Aderezo caesar, mix de verdes, pollo grillado, croutons y parmesano.'),
      it('pollo-hermanos', 'Ensalada Pollo Hermanos', 23000, 'Pechuga grillada, berenjena, mix de verdes, rabanitos, cherry, palta, cebolla, queso en hebras y sésamo tostado.'),
      it('ens-3', 'Ensalada de 3 gustos', 10000, 'Armala con lo que quieras.'),
    ],
  },
  {
    id: 'cafeteria', nombre: 'Desayunos y meriendas', nota: 'Desde las 8:30. Las promos van todo el día.',
    items: [
      it('promo-4', 'Promo café con leche y 2 medialunas', 7000, '', 'c'),
      it('promo-2', 'Promo cortado en jarrito y 1 medialuna', 5000),
      it('promo-3', 'Promo capuchino y tostado de jamón y queso', 13000),
      it('promo-1', 'Promo licuado a elección y tostado en pan árabe', 14000),
      it('cafe-pocillo', 'Café en pocillo', 4000),
      it('cafe-jarrito', 'Café en jarrito', 4500),
      it('cafe-doble', 'Café doble', 7000),
      it('cafe-leche', 'Café con leche', 5000),
      it('cortado-pocillo', 'Cortado en pocillo', 4000),
      it('cortado-jarrito', 'Cortado en jarrito', 4500),
      it('cortado-doble', 'Cortado doble', 7000),
      it('lagrima', 'Lágrima en jarrito', 4500),
      it('capuchino', 'Capuchino', 7000),
      it('capuchino-italiano', 'Capuchino italiano', 10000),
      it('capuchino-irlandes', 'Capuchino irlandés', 10000),
      it('cafe-conac', 'Café coñac', 10000),
      it('submarino', 'Submarino', 9000),
      it('te', 'Té', 4000),
      it('mate-cocido', 'Mate cocido', 4000),
      it('medialuna', 'Medialuna', 1500),
      it('medialuna-jyq', 'Medialuna de jamón y queso', 5000),
      it('tostado-jyq', 'Tostado de jamón y queso en pan de campo', 8000),
      it('tostado-queso', 'Tostado de queso', 7000, '', 'v'),
    ],
  },
  {
    id: 'postres', nombre: 'Postres',
    items: [
      it('panqueques', 'Panqueques de dulce de leche', 11000, 'Dos rolls al horno de barro.', 'c h v'),
      it('flan', 'Flan con dulce', 11000, '', 'v'),
      it('budin', 'Budín de pan', 11000, '', 'v'),
      it('apple-crumble', 'Apple crumble', 14000, 'Con helado de crema americana.', 'v'),
      it('brownie', 'Brownie', 14000, 'Con helado de crema americana.', 'v'),
      it('tiramisu', 'Tiramisú', 10000, '', 'v'),
      it('panna-cotta', 'Panna cotta', 10000, 'De vainilla con frutos rojos.', 'v'),
    ],
  },
  {
    id: 'happy', nombre: 'Happy hour', nota: 'Para la previa o el after office.',
    items: [
      it('hh-latas', '2 latas Imperial 500 cc', 8000, '', 'c'),
      it('hh-tragos', '2 tragos nacionales', 13000, '', 'c'),
      it('clerico', 'Jarra de clericó 1,5 l', 20000, '', 'x'),
    ],
  },
  {
    id: 'tragos', nombre: 'Tragos',
    items: [
      it('aperol', 'Aperol spritz', 12000),
      it('negroni', 'Negroni', 18000),
      it('gin-tonic', 'Gin tonic clásico', 11000),
      it('gin-frutos', 'Gin tonic de frutos rojos', 12000),
      it('fernet', 'Fernet Branca', 12000),
      it('campari', 'Campari con naranja', 12000),
      it('cynar-julep', 'Cynar julep', 11000),
      it('cynar', 'Cynar con soda', 8000),
      it('caipirinha', 'Caipirinha', 12000),
      it('caipiroska', 'Caipiroska', 11000),
      it('caipiroska-fruta', 'Caipiroska de frutilla, frutos rojos o maracuyá', 13000),
      it('daiquiri', 'Daiquiri frozen', 13000),
      it('cuba-libre', 'Cuba libre', 12000),
      it('vodka-naranja', 'Vodka con naranja', 12000),
      it('jagerina', 'Jägeriña', 10500),
      it('carpano-rosso', 'Carpano Rosso', 8000),
      it('carpano-bianco', 'Carpano Bianco de limón', 8000),
      it('whiscola', 'Whiscola', 12000),
      it('whisky-jb', 'Whisky J&B (medida)', 10000),
      it('whisky-johnnie', 'Whisky Johnnie Walker (medida)', 15000),
    ],
  },
  {
    id: 'cervezas', nombre: 'Cervezas y vinos',
    items: [
      it('imperial-1l', 'Imperial 1 l', 13000, '', 'x'),
      it('heineken-1l', 'Heineken 1 l', 15000, '', 'x'),
      it('heineken-porron', 'Heineken porrón 330 cc', 6000),
      it('imperial-lata', 'Lata Imperial', 7000, 'Golden, IPA, Roja o Stout.'),
      it('copa-tinto', 'Copa de tinto', 7000, 'Alma Mora.'),
      it('alma-mora', 'Alma Mora Malbec', 14000, '', 'x'),
      it('zulema', 'Zulema Malbec o Chardonnay', 15000, '', 'x'),
      it('don-david', 'Don David Malbec', 16000, '', 'x'),
      it('roca-sauvignon', 'Alfredo Roca Sauvignon Blanc', 16000, '', 'x'),
      it('roca-torrontes', 'Alfredo Roca Torrontés', 16000, '', 'x'),
      it('roca-rose', 'Alfredo Roca Rosé', 16000, 'Dulzón.', 'x'),
      it('fond-de-cave', 'Fond de Cave Reserva Malbec', 18000, '', 'x'),
      it('la-mascota', 'La Mascota Malbec', 18000, '', 'x'),
    ],
  },
  {
    id: 'bebidas', nombre: 'Sin alcohol',
    items: [
      it('limonada', 'Limonada', 7000, '', 'c'),
      it('maracuyada', 'Maracuyada', 9000),
      it('naranjada', 'Naranjada', 8000),
      it('pomelada', 'Pomelada', 8000),
      it('exprimido', 'Exprimido', 8000),
      it('licuado', 'Licuado', 9000),
      it('gaseosa', 'Gaseosa', 5000, 'Pepsi, Pepsi Black, Pepsi Twist, 7Up, 7Up Free, Mirinda, Paso de los Toros o tónica.'),
      it('agua', 'Agua mineralizada', 5000),
      it('soda', 'Soda', 5000),
    ],
  },
];

export const TAGS = {
  c: { nombre: 'De la casa', clase: 'tag-casa', icono: 'sauce' },
  h: { nombre: 'Horno de barro', clase: 'tag-horno', icono: 'fuego' },
  v: { nombre: 'Veggie', clase: 'tag-veggie', icono: 'hoja' },
  x: { nombre: 'Para compartir', clase: 'tag-compartir', icono: 'grupo' },
};

// Lo más pedido (inicio). foto: imagen real del local; si no hay, tarjeta tipográfica.
export const DESTACADOS = [
  { id: 'pz-brie-cebolla', foto: 'img/pizza-brie.jpg', ancho: true, rotulo: 'La especialidad del maestro pizzero', texto: 'Brie que se derrite, cebolla caramelizada despacio y la masa que sale del horno de barro con el borde ahumado.' },
  { id: 'vacio', tipo: 'Vacío,<br>6 horas<br>al barro', color: 't-tinta' },
  { id: 'emp-bondiola-frita', foto: 'img/empanadas-fritas.jpg' },
  { id: 'burger-panceta', foto: 'img/hamburguesa.jpg' },
  { id: 'panqueques', tipo: 'Panqueques<br>al horno<br>de barro', color: 't-madera' },
];

// Momentos del día: ids de la carta para mostrar en cada uno.
export const MOMENTOS = [
  { turno: 'desayuno', hora: 'Desde las 8:30', titulo: 'Desayuno', items: ['promo-4', 'promo-3', 'medialuna-jyq'] },
  { turno: 'almuerzo', hora: '12 a 15:30', titulo: 'Almuerzo', items: ['milanesa', 'vacio', 'blue-salad'] },
  { turno: 'merienda', hora: '16 a 19:30', titulo: 'Merienda y happy hour', items: ['promo-2', 'hh-latas', 'hh-tragos'] },
  { turno: 'cena', hora: '20 a 23:30', titulo: 'Cena', items: ['pz-brie-cebolla', 'papas-sauza', 'provoleta'] },
  { turno: 'trasnoche', hora: 'Hasta las 2', titulo: 'Trasnoche', items: ['pz-muzza', 'emp-bondiola-frita', 'fernet'] },
];

// Agenda. real: true = confirmado (Instagram de @festivalenelpuerto). El resto son fechas de ejemplo para la demo.
export const EVENTOS = [
  {
    id: 'festival-puerto-1', real: true, tipo: 'festival', fecha: '2026-10-24', desde: '12:00', hasta: '20:00',
    titulo: 'Festival en el Puerto', subtitulo: 'Primera edición',
    texto: 'Música en vivo, arte y cultura, comida rica, amigos y río. Al aire libre en la Galería El Faro, con entrada libre y gratuita. Vení temprano, traé ganas de bailar y de brindar.',
    lugar: 'Galería El Faro · Primera Junta 1094', precio: 'Entrada libre y gratuita',
    con: 'Con San Isidro Cultura y Faro de Arte',
  },
  {
    id: 'viernes-vivo-oct', tipo: 'musica', fecha: '2026-10-30', desde: '21:30', hasta: '23:30',
    titulo: 'Viernes de música en vivo', subtitulo: 'Acústico en el salón',
    texto: 'Un set acústico mientras salen las pizzas. Reservá con tiempo: los viernes se llena.',
    lugar: 'Salón', precio: 'Sin cargo con tu consumición',
  },
  {
    id: 'pena-nov', tipo: 'musica', fecha: '2026-11-07', desde: '21:00', hasta: '00:00',
    titulo: 'Peña en el patio del faro', subtitulo: 'Folklore y empanadas',
    texto: 'Guitarras, bombo y empanadas fritas de bondiola bajo los árboles del patio.',
    lugar: 'Patio del faro', precio: 'Sin cargo con tu consumición',
  },
  {
    id: 'viernes-vivo-nov', tipo: 'musica', fecha: '2026-11-13', desde: '21:30', hasta: '23:30',
    titulo: 'Viernes de música en vivo', subtitulo: 'Rock nacional desenchufado',
    texto: 'Clásicos de siempre en versión acústica.',
    lugar: 'Salón', precio: 'Sin cargo con tu consumición',
  },
  {
    id: 'festival-puerto-2', tipo: 'festival', fecha: '2026-11-21', desde: '12:00', hasta: '20:00',
    titulo: 'Festival en el Puerto', subtitulo: 'Segunda edición',
    texto: 'El festival vuelve una vez por mes: música en vivo al aire libre, a orillas del río.',
    lugar: 'Galería El Faro', precio: 'Entrada libre y gratuita',
  },
];

// Reseñas públicas de Google (fragmentos).
export const RESENAS = [
  { autor: 'Belén C.', cuando: 'hace 3 meses', texto: 'Riquísimas pizzas. Recomiendo la de brie y cebolla y la napolitana. Nos vieron con chicos chiquitos y nos trajeron juguetes y masa de pizza para que se diviertan amasando mientras esperaban.' },
  { autor: 'Flor V.', cuando: 'hace un mes', texto: 'Fuimos a festejar un cumple un lunes al mediodía y la atención fue mejor que excelente. La comida riquísima y los platos abundantes.' },
  { autor: 'Agustina S.', cuando: 'hace 4 meses', texto: 'Excelente la comida: rica, abundante. Atienden rapidísimo y con muchísima amabilidad.' },
  { autor: 'Google', cuando: 'reseña destacada', texto: 'Pizza mitad jamón crudo y rúcula, mitad cuatro quesos, a la piedra. ¡Muy rica!' },
];

export const DESTACAN = ['La atención', 'Platos abundantes', 'Pizzas de brie y cebolla', 'Empanadas', 'Ideal con chicos', 'Atienden rápido', 'El horno de barro'];

// Propuestas para grupos, armadas con precios de la carta. Por persona.
export const PROPUESTAS = [
  {
    id: 'horno', nombre: 'Noche de horno', para: 'Cumpleaños y juntadas',
    incluye: ['Fainás y provoleta al centro', 'Pizzas a la leña, mitad y mitad', 'Una bebida sin alcohol por persona', 'Panqueques al horno de barro'],
    calculo: [['provoleta', 1 / 5], ['faina-brie', 1 / 4], ['pz-brie-cebolla', 1 / 2.5], ['gaseosa', 1], ['panqueques', 1 / 2]],
  },
  {
    id: 'bodegon', nombre: 'Mesa de bodegón', para: 'Familias y reuniones',
    incluye: ['Empanadas para arrancar (2 por persona)', 'Un plato de la cocina a elección', 'Una bebida por persona', 'Flan o budín de pan'],
    calculo: [['emp-carne', 2], ['vacio', 1], ['gaseosa', 1], ['flan', 1]],
  },
  {
    id: 'after', nombre: 'After en el patio', para: 'Empresas y despedidas',
    incluye: ['Canastitas y empanadas (4 por persona)', 'Papas Sauza al centro', 'Dos tragos de happy hour por persona'],
    calculo: [['can-brie', 2], ['emp-bondiola-frita', 2], ['papas-sauza', 1 / 4], ['hh-tragos', 1]],
  },
];

export const FOTOS = [
  { src: 'img/fachada.jpg', alt: 'La fachada redonda de Sauzalito con su cúpula' },
  { src: 'img/patio-faro.jpg', alt: 'El patio al aire libre junto al faro de la Galería El Faro' },
  { src: 'img/salon.jpg', alt: 'El salón con columnas rojas y mesas de madera' },
  { src: 'img/pizza-brie.jpg', alt: 'Pizza de brie y cebolla caramelizada recién salida del horno' },
  { src: 'img/salon-rojo.jpg', alt: 'Mesas de madera y sillas rojas en el salón' },
  { src: 'img/fachada-sauce.jpg', alt: 'Sauzalito y el sauce que le da nombre' },
  { src: 'img/empanadas-fritas.jpg', alt: 'Empanadas fritas de bondiola' },
  { src: 'img/pizza-mitades.jpg', alt: 'Porciones de pizza con brie, morrones y rúcula' },
  { src: 'img/hamburguesa.jpg', alt: 'Hamburguesa con panceta y papas fritas' },
  { src: 'img/pizza-porciones.jpg', alt: 'Porciones de pizza a la leña' },
  { src: 'img/plato-1.jpg', alt: 'Plato con verduras y salsa' },
  { src: 'img/mesa.jpg', alt: 'Una mesa con cerveza en el salón' },
];
