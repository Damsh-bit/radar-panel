// Radar → Google Sheets. Recibe los negocios y la actividad del panel y los escribe en esta planilla.
//
// Instalación (una sola vez):
// 1. En la planilla: Extensiones → Apps Script. Borrá lo que haya, pegá este archivo y guardá.
// 2. Implementar → Nueva implementación → tipo "Aplicación web".
//    Ejecutar como: Yo. Quién tiene acceso: Cualquier usuario. Implementar y autorizar.
// 3. Copiá la URL que termina en /exec y cargala en Vercel como PLANILLA_URL.
//
// Hojas que arma: "Leads" (una fila por negocio, se actualiza sola), "Actividad" (historial) y "Resumen" (fórmulas).
// Si agregás columnas propias en "Leads", ponelas a la derecha de las del panel.

const HOJA_LEADS = 'Leads';
const HOJA_ACTIVIDAD = 'Actividad';
const HOJA_RESUMEN = 'Resumen';
const ETAPAS = ['Prospecto', 'Elegido', 'Haciendo la demo', 'Demo lista', 'Contactado', 'En conversación', 'Reunión', 'Propuesta enviada', 'Cliente', 'Perdido', 'No contactar', 'Descartado'];
// Las que todavía no se contactaron (o se descartaron sin contactar): no cuentan como contactados.
const SIN_CONTACTAR = ['Prospecto', 'Elegido', 'Haciendo la demo', 'Demo lista', 'Descartado'];
const FECHA = /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/;

function doPost(e) {
  const candado = LockService.getScriptLock();
  try {
    candado.waitLock(30000);
    const datos = JSON.parse(e.postData.contents);
    const libro = SpreadsheetApp.getActiveSpreadsheet();
    const r = guardarLeads(libro, datos.leads || [], datos.borrar || []);
    r.eventos = guardarEventos(libro, datos.eventos || []);
    armarResumen(libro);
    return responder({ ok: true, url: libro.getUrl(), ...r });
  } catch (err) {
    return responder({ ok: false, error: String((err && err.message) || err) });
  } finally {
    candado.releaseLock();
  }
}

// Para probar la URL desde el navegador.
function doGet() {
  return responder({ ok: true, radar: true, url: SpreadsheetApp.getActiveSpreadsheet().getUrl() });
}

function responder(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Las fechas "AAAA-MM-DD hh:mm" quedan como fecha; el resto de los textos se fuerza a texto
// (si no, "+54 9 11…" se toma como fórmula y un número de WhatsApp como número).
function celda(v) {
  if (v == null) return '';
  if (typeof v === 'string' && v && !FECHA.test(v)) return "'" + v.slice(0, 49000);
  return v;
}

function hoja(libro, nombre) {
  const existente = libro.getSheetByName(nombre);
  if (existente) return existente;
  const hojas = libro.getSheets();
  // La planilla nueva trae una "Hoja 1" vacía: la reutilizamos para los leads.
  if (nombre === HOJA_LEADS && hojas.length === 1 && hojas[0].getLastRow() === 0) return hojas[0].setName(nombre);
  return libro.insertSheet(nombre);
}

function asegurarTamano(h, filas, columnas) {
  if (h.getMaxRows() < filas) h.insertRowsAfter(h.getMaxRows(), filas - h.getMaxRows());
  if (h.getMaxColumns() < columnas) h.insertColumnsAfter(h.getMaxColumns(), columnas - h.getMaxColumns());
}

// Devuelve los encabezados de la hoja, agregando al final los que mande el panel y todavía no estén.
function asegurarEncabezados(h, filas) {
  const n = h.getLastColumn();
  const actuales = n ? h.getRange(1, 1, 1, n).getValues()[0].map(String) : [];
  const faltan = [];
  for (const fila of filas) {
    for (const k of Object.keys(fila)) if (!actuales.includes(k) && !faltan.includes(k)) faltan.push(k);
  }
  if (faltan.length) {
    asegurarTamano(h, 1, actuales.length + faltan.length);
    h.getRange(1, actuales.length + 1, 1, faltan.length).setValues([faltan]).setFontWeight('bold');
    h.setFrozenRows(1);
  }
  return actuales.concat(faltan);
}

// Inserta o actualiza por ID. Si la fila de la planilla es más nueva (la cambió otro socio después), no la pisa.
function guardarLeads(libro, filas, borrar) {
  if (!filas.length && !borrar.length) return { nuevos: 0, actualizados: 0, borrados: 0 };
  const h = hoja(libro, HOJA_LEADS);
  const enc = asegurarEncabezados(h, filas);
  const colId = enc.indexOf('ID');
  const colAct = enc.indexOf('Actualizado');
  if (colId < 0) return { nuevos: 0, actualizados: 0, borrados: 0 };

  const total = Math.max(h.getLastRow() - 1, 0);
  const datos = total ? h.getRange(2, 1, total, enc.length).getValues() : [];
  const indice = new Map(datos.map((f, i) => [String(f[colId]), i]));
  let nuevos = 0;
  let actualizados = 0;
  for (const fila of filas) {
    const id = String(fila.ID || '');
    if (!id) continue;
    let i = indice.get(id);
    if (i == null) {
      i = datos.push(enc.map(() => '')) - 1;
      indice.set(id, i);
      nuevos++;
    } else if (colAct >= 0 && String(datos[i][colAct]) > String(fila.Actualizado || '')) {
      continue;
    } else {
      actualizados++;
    }
    enc.forEach((k, c) => { if (k in fila) datos[i][c] = fila[k]; });
  }

  // Se reescriben solo las columnas del panel (las propias, a la derecha, no se tocan).
  const ultimaPropia = Math.max(...enc.map((k, c) => (filas.some((f) => k in f) || k === 'ID' ? c + 1 : 0)));
  if (filas.length && datos.length) {
    asegurarTamano(h, datos.length + 1, enc.length);
    h.getRange(2, 1, datos.length, ultimaPropia).setValues(datos.map((f) => f.slice(0, ultimaPropia).map(celda)));
  }

  const aBorrar = borrar.map((id) => indice.get(String(id))).filter((i) => i != null).sort((a, b) => b - a);
  for (const i of aBorrar) h.deleteRow(i + 2);
  return { nuevos, actualizados, borrados: aBorrar.length };
}

function guardarEventos(libro, eventos) {
  if (!eventos.length) return 0;
  const h = hoja(libro, HOJA_ACTIVIDAD);
  if (h.getLastRow() === 0) {
    h.getRange(1, 1, 1, 4).setValues([['Fecha', 'Quién', 'Qué', 'Registro']]).setFontWeight('bold');
    h.setFrozenRows(1);
  }
  const n = h.getLastRow() - 1;
  const vistos = new Set(n ? h.getRange(2, 4, n, 1).getValues().map((f) => String(f[0])) : []);
  const filas = [];
  for (const x of eventos) {
    if (!x.registro || vistos.has(x.registro)) continue;
    vistos.add(x.registro);
    filas.push([x.fecha, x.quien, x.texto, x.registro].map(celda));
  }
  if (filas.length) {
    asegurarTamano(h, h.getLastRow() + filas.length, 4);
    h.getRange(h.getLastRow() + 1, 1, filas.length, 4).setValues(filas);
  }
  return filas.length;
}

function letra(n) {
  let s = '';
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

// Se arma una vez, cuando ya existen las columnas. Para rehacerla (por ejemplo, con las etapas del CRM), borrá la hoja "Resumen".
function armarResumen(libro) {
  if (libro.getSheetByName(HOJA_RESUMEN)) return;
  const leads = libro.getSheetByName(HOJA_LEADS);
  if (!leads || !leads.getLastColumn()) return;
  const enc = leads.getRange(1, 1, 1, leads.getLastColumn()).getValues()[0].map(String);
  const rango = (nombre) => {
    const i = enc.indexOf(nombre);
    return i < 0 ? null : `'${HOJA_LEADS}'!${letra(i + 1)}2:${letra(i + 1)}`;
  };
  const id = rango('ID');
  const etapa = rango('Etapa');
  const nicho = rango('Nicho');
  const proximo = rango('Próximo seguimiento');
  if (!id || !etapa || !nicho || !proximo) return;

  const h = libro.insertSheet(HOJA_RESUMEN, 0);
  const respondieron = ['En conversación', 'Reunión', 'Propuesta enviada', 'Cliente'].map((e) => `COUNTIF(${etapa},"${e}")`).join('+');
  const sinContactar = SIN_CONTACTAR.map((e) => `-COUNTIF(${etapa},"${e}")`).join('');
  const sinContactarNicho = SIN_CONTACTAR.map((e) => `-COUNTIFS(${nicho},D2:D,${etapa},"${e}")`).join('');
  const filas = [
    ['Resumen', ''],
    ['Negocios', `=COUNTA(${id})`],
    ['Contactados', `=COUNTA(${id})${sinContactar}`],
    ['Respondieron', `=${respondieron}`],
    ['Tasa de respuesta', '=IFERROR(B4/B3,0)'],
    ['Clientes', `=COUNTIF(${etapa},"Cliente")`],
    ['Contactos para hoy o atrasados', `=COUNTIFS(${proximo},"<="&TODAY())`],
    ['', ''],
    ['Etapa', 'Negocios'],
    ...ETAPAS.map((e) => [e, `=COUNTIF(${etapa},"${e}")`]),
  ];
  h.getRange(1, 1, filas.length, 2).setValues(filas);
  h.getRange('B5').setNumberFormat('0%');
  h.getRange(1, 4, 1, 4).setValues([['Nicho', 'Negocios', 'Contactados', 'Clientes']]);
  h.getRange('D2').setFormula(`=IFERROR(SORT(UNIQUE(FILTER(${nicho},${nicho}<>""))),"")`);
  h.getRange('E2').setFormula(`=ARRAYFORMULA(IF(D2:D="",,COUNTIF(${nicho},D2:D)))`);
  h.getRange('F2').setFormula(`=ARRAYFORMULA(IF(D2:D="",,COUNTIF(${nicho},D2:D)${sinContactarNicho}))`);
  h.getRange('G2').setFormula(`=ARRAYFORMULA(IF(D2:D="",,COUNTIFS(${nicho},D2:D,${etapa},"Cliente")))`);
  for (const r of ['A1', 'A9:B9', 'D1:G1']) h.getRange(r).setFontWeight('bold');
  h.setColumnWidth(1, 240);
  h.setColumnWidth(4, 260);
}
