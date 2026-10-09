// Cómo se juntan dos versiones del mismo negocio (la de la base y la de un navegador, o la de un archivo importado).
// La usan el servidor (api/datos.js) y el panel (app.js): cada parte gana por su fecha y las notas se suman sin repetirse.

const fecha = (x) => x || '';

export function fusionarLead(viejo, nuevo) {
  if (!viejo) return nuevo;
  const r = { ...viejo, ...nuevo };
  if (fecha(viejo.auditoria?.auditado) > fecha(nuevo.auditoria?.auditado)) r.auditoria = viejo.auditoria;
  if (fecha(viejo.analisis?.creado) > fecha(nuevo.analisis?.creado)) r.analisis = viejo.analisis;
  if (fecha(viejo.demo?.actualizado) > fecha(nuevo.demo?.actualizado)) r.demo = viejo.demo;
  const pv = viejo.pipeline || {};
  const pn = nuevo.pipeline || {};
  r.pipeline = fecha(pv.actualizado) > fecha(pn.actualizado) ? { ...pv } : { ...pn };
  const notas = new Map([...(pv.notas || []), ...(pn.notas || [])].map((n) => [`${n.fecha}|${n.texto}`, n]));
  r.pipeline.notas = [...notas.values()].sort((a, b) => fecha(a.fecha).localeCompare(fecha(b.fecha)));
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
