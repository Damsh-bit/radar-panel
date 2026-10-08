// Cupo de Google Places, compartido: las búsquedas se cuentan en la base, así el límite vale para los dos.
// El día es el del Pacífico porque Google reinicia el cupo diario a la medianoche de California
// (4 o 5 de la mañana en Argentina). Sin base, el panel cuenta en cada navegador.
import { db } from './db.js';

export const LIMITES = {
  diario: Number(process.env.PLACES_LIMITE_DIARIO) || 30,
  mes: Number(process.env.PLACES_CUPO_MES) || 1000,
};

export async function leerUso(sql = db()) {
  if (!sql) return null;
  try {
    const [r] = await sql`
      with hoy as (select (now() at time zone 'America/Los_Angeles')::date as d)
      select coalesce(sum(llamadas) filter (where dia = (select d from hoy)), 0)::int as hoy,
             coalesce(sum(llamadas), 0)::int as mes
      from radar.uso
      where servicio = 'places' and dia >= date_trunc('month', (select d from hoy))::date`;
    return r;
  } catch {
    return null; // si la tabla no está, se cuenta en el navegador
  }
}

export async function sumarUso(llamadas, sql = db()) {
  if (!sql || !llamadas) return;
  try {
    await sql`
      insert into radar.uso (dia, servicio, llamadas)
      values ((now() at time zone 'America/Los_Angeles')::date, 'places', ${llamadas})
      on conflict (dia, servicio) do update set llamadas = radar.uso.llamadas + excluded.llamadas`;
  } catch { /* el conteo no frena la búsqueda */ }
}
