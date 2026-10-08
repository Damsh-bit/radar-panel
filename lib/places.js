// Google Places API (New), Text Search: negocios por búsqueda y localidad, en el país y el idioma de la consulta.
import { PAISES } from './config.js';

const URL_PLACES = process.env.PLACES_URL || 'https://places.googleapis.com/v1/places:searchText';
const CAMPOS = ['places.id', 'places.displayName', 'places.formattedAddress', 'places.websiteUri',
  'places.nationalPhoneNumber', 'places.internationalPhoneNumber', 'places.rating', 'places.userRatingCount',
  'places.googleMapsUri', 'places.businessStatus', 'places.primaryType', 'nextPageToken'].join(',');

// Cada página pedida es una llamada que Google factura (o descuenta del cupo gratis): se cuentan en contador.llamadas.
export async function buscar(consulta, paginas = 1, contador = { llamadas: 0 }) {
  const clave = process.env.GOOGLE_MAPS_API_KEY;
  const pais = PAISES[consulta.pais] ? consulta.pais : 'AR';
  const idioma = PAISES[pais].idiomas.includes(consulta.idioma) ? consulta.idioma : PAISES[pais].idiomas[0];
  const leads = [];
  let token;
  for (let i = 0; i < Math.min(paginas, 3); i++) {
    const cuerpo = { textQuery: consulta.texto, languageCode: idioma, regionCode: pais, pageSize: 20 };
    if (token) cuerpo.pageToken = token;
    const r = await fetch(URL_PLACES, {
      method: 'POST',
      headers: { 'X-Goog-Api-Key': clave, 'X-Goog-FieldMask': CAMPOS, 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(20000),
    });
    if (r.status === 429) throw Object.assign(new Error('Google cortó por el límite diario de búsquedas. Seguí mañana.'), { limite: true });
    if (!r.ok) throw new Error(`Places API respondió ${r.status}: ${(await r.text()).slice(0, 200)}`);
    contador.llamadas++;
    const datos = await r.json();
    for (const p of datos.places || []) {
      if (p.businessStatus === 'CLOSED_PERMANENTLY' || !p.displayName?.text) continue;
      leads.push({
        id: p.id, place_id: p.id, pais, idioma, nicho: consulta.nicho, zona: consulta.zona || null, localidad: consulta.localidad,
        busqueda: consulta.busqueda, nombre: p.displayName.text.trim(), direccion: p.formattedAddress || null,
        telefono: p.nationalPhoneNumber || null, telefono_intl: p.internationalPhoneNumber || null,
        web: p.websiteUri || null, maps_url: p.googleMapsUri || null, rating: p.rating ?? null,
        resenas: p.userRatingCount || 0, tipo: p.primaryType || null, fuente: 'places_api',
      });
    }
    token = datos.nextPageToken;
    if (!token) break;
    await new Promise((ok) => setTimeout(ok, 1200));
  }
  return leads;
}
