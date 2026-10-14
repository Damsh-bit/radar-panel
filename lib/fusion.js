// Cómo se juntan dos versiones del mismo negocio (la de la base y la de un navegador, o la de un archivo importado).
// La usan el servidor (api/datos.js) y el panel (app.js): cada parte gana por su fecha y las notas y los contactos
// registrados se suman sin repetirse.

const fecha = (x) => x || '';
const juntar = (a = [], b = [], clave) => [...new Map([...a, ...b].map((n) => [clave(n), n])).values()]
  .sort((x, y) => fecha(x.fecha).localeCompare(fecha(y.fecha)));

export function fusionarLead(viejo, nuevo) {
  if (!viejo) return nuevo;
  const r = { ...viejo, ...nuevo };
  if (fecha(viejo.auditoria?.auditado) > fecha(nuevo.auditoria?.auditado)) r.auditoria = viejo.auditoria;
  if (fecha(viejo.analisis?.creado) > fecha(nuevo.analisis?.creado)) r.analisis = viejo.analisis;
  // Lo que se edita en la ficha: la demo que armamos, el diagnóstico a mano y la demo automática de antes.
  for (const k of ['demo', 'demo_manual', 'diagnostico']) if (fecha(viejo[k]?.actualizado) > fecha(nuevo[k]?.actualizado)) r[k] = viejo[k];
  const pv = viejo.pipeline || {};
  const pn = nuevo.pipeline || {};
  r.pipeline = fecha(pv.actualizado) > fecha(pn.actualizado) ? { ...pv } : { ...pn };
  r.pipeline.notas = juntar(pv.notas, pn.notas, (n) => `${n.fecha}|${n.texto}`);
  if (pv.contactos || pn.contactos) r.pipeline.contactos = juntar(pv.contactos, pn.contactos, (c) => `${c.fecha}|${c.canal}`);
  return r;
}

// JSON con las claves ordenadas: dos objetos iguales dan el mismo texto aunque sus claves vengan en otro orden
// (Postgres las devuelve ordenadas a su manera).
export function estable(x) {
  if (Array.isArray(x)) return `[${x.map(estable).join(',')}]`;
  if (x && typeof x === 'object') {
    return `{${Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${estable(x[k])}`).join(',')}}`;
  }
  return JSON.stringify(x) ?? 'null';
}

// Id del link corto de una demo (api/demos.js): sale de su contenido, así el mismo contenido da siempre el mismo id.
// 52 bits del SHA-256 en base 36, 11 caracteres. Igual en el panel y en el servidor (los dos tienen crypto.subtle).
export async function idDemo(datos) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(estable(datos))));
  const hex = [...bytes.slice(0, 7)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 13);
  return parseInt(hex, 16).toString(36).padStart(11, '0');
}
