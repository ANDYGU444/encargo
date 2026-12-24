// Programa de predicación: reglas, sin pantalla ni red. Cada fila es un registro con id fijo ("fecha|salida"),
// así dos encargados que arman el mismo mes no lo duplican.
import { lista, sumar, porNumero } from './datos.js';
import { esta, puede, lunesDe } from './programa.js';

export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const PLANTILLA = [[1, '08:45', '', 'Cartas y Mensajes', ''], [1, '15:30', '', '', ''], [2, '18:30', 'Zoom', '-', ''], [3, '08:45', '', '', ''], [4, '08:45', '', '', ''], [4, '15:30', '', '', ''],
  ...[1, 2, 3, 4].map((i) => [5, '', `Predicación Grupo #${i}`, '-', 'Superintendente de Grupo']), [6, '10:45', 'Salón del Reino', '', '']].map(([dia, hora, lugar, territorio, encargado], i) => ({ id: `base${i}`, dia, hora, lugar, territorio, encargado }));
export const hojas = (db) => ({ id: 'hojas', versoDep: '', versoAv: '(1 Corintios 14:40) Pero háganlo todo de forma digna y ordenada.', notaSal: 'Cada Superintendente de Grupo se hará cargo del horario y territorio de su propio grupo.', versoSal: '“Y las buenas noticias del Reino se predicarán en toda la tierra habitada para testimonio a todas las naciones”\nMateo 24:14', ...db.ajustes.hojas });
export const diaDe = (f) => (new Date(`${f}T00:00:00Z`).getUTCDay() + 6) % 7;
export const hora12 = (h) => { if (!h) return '-'; const [a, b] = h.split(':'); return `${+a % 12 || 12}:${b} ${+a < 12 ? 'a.m.' : 'p.m.'}`; };
export const porHora = (a, b) => (a.fecha + (a.hora || '99')).localeCompare(b.fecha + (b.hora || '99')) || a.id.localeCompare(b.id, 'es', { numeric: true });
export const lugares = (t) => String(t?.salidas ?? '').split(',').map((s) => s.trim()).filter(Boolean);
export const enPrograma = (db) => lista(db, 'territorios').filter((t) => t.programa !== false).sort(porNumero);
// La semana pertenece al mes en que cae su martes, igual que en el programa anterior.
export function semanasDe(mes) { const out = []; for (let l = sumar(lunesDe(`${mes}-01`), -7); l.slice(0, 7) <= mes; l = sumar(l, 7)) if (sumar(l, 1).slice(0, 7) === mes) out.push(l); return out; }
export const filasDe = (db, mes) => { const ls = semanasDe(mes), fin = sumar(ls.at(-1), 6); return lista(db, 'predicacion').filter((r) => r.fecha >= ls[0] && r.fecha <= fin).sort(porHora); };
export const enlazar = (db, r) => ({ ...r, hid: lista(db, 'hermanos').find((h) => h.nombre === r.encargado)?.id ?? null, tid: lista(db, 'territorios').find((t) => t.nombre === r.territorio)?.id ?? null });
export const verFila = (db, r) => { const h = db.hermanos[r.hid], t = db.territorios[r.tid]; return { ...r, encargado: h && !h.del ? h.nombre : r.encargado, territorio: t && !t.del ? t.nombre : r.territorio }; };

// Arma el mes. Encargado: quien menos veces ha salido ese día de la semana. Territorio: el que lleva más tiempo sin usarse.
export function armar(db, mes, conservar = true) {
  const ls = semanasDe(mes), previas = filasDe(db, mes), fijas = new Map(previas.filter((r) => conservar && r.mano).map((r) => [r.id, r]));
  const porDia = {}, total = {}, ultH = {}, ultT = {}, ultL = {}; let n = 0;
  const contar = (r) => { const d = diaDe(r.fecha); if (r.hid) { porDia[r.hid + d] = (porDia[r.hid + d] ?? 0) + 1; total[r.hid] = (total[r.hid] ?? 0) + 1; ultH[r.hid] = ++n; } if (r.tid) { ultT[r.tid] = ++n; if (r.lugar) ultL[`${r.tid}|${r.lugar}`] = ++n; } };
  lista(db, 'predicacion').filter((r) => r.fecha < ls[0]).sort(porHora).forEach(contar);
  const pl = lista(db, 'salidas').sort((a, b) => a.dia - b.dia || (a.hora || '99').localeCompare(b.hora || '99') || a.id.localeCompare(b.id, 'es', { numeric: true })), ex = lista(db, 'excepciones'), hs = lista(db, 'hermanos').filter((x) => esta(x) && puede(x, 'salidas')), ts = enPrograma(db), filas = [];
  let sin = 0;
  for (const l of ls) for (const s of pl) {
    const fecha = sumar(l, +s.dia), id = `${fecha}|${s.id}`, fija = fijas.get(id);
    if (ex.some((e) => e.k === 'o' && e.fecha === fecha && (!e.hora || e.hora === s.hora))) { fijas.delete(id); continue; }
    if (fija) { fijas.delete(id); contar(fija); filas.push(fija); continue; }
    const r = { id, fecha, hora: s.hora, lugar: s.lugar, territorio: s.territorio === '-' ? '' : s.territorio, encargado: s.encargado === '-' ? '' : s.encargado, hid: null, tid: null };
    if (!s.encargado) {
      const ese = new Set([...filas, ...fijas.values()].filter((y) => y.fecha === fecha).map((y) => y.hid));
      const h = hs.filter((x) => !(x.noDias ?? []).includes(+s.dia) && !(x.ausencias ?? []).some((a) => a.desde <= fecha && fecha <= a.hasta) && !ese.has(x.id))
        .sort((a, b) => (porDia[a.id + s.dia] ?? 0) - (porDia[b.id + s.dia] ?? 0) || (total[a.id] ?? 0) - (total[b.id] ?? 0) || (ultH[a.id] ?? 0) - (ultH[b.id] ?? 0) || a.nombre.localeCompare(b.nombre, 'es'))[0];
      if (h) { r.hid = h.id; r.encargado = h.nombre; } else sin++;
    } else r.hid = enlazar(db, r).hid;
    if (!s.territorio) { const t = ts.filter((x) => !x.diasP?.length || x.diasP.includes(+s.dia)).sort((a, b) => (ultT[a.id] ?? 0) - (ultT[b.id] ?? 0) || porNumero(a, b))[0]; if (t) { r.tid = t.id; r.territorio = t.nombre; } } else r.tid = enlazar(db, r).tid;
    if (!r.lugar && r.tid) r.lugar = lugares(db.territorios[r.tid]).sort((a, b) => (ultL[`${r.tid}|${a}`] ?? 0) - (ultL[`${r.tid}|${b}`] ?? 0))[0] ?? '';
    contar(r); filas.push(r);
  }
  for (const e of ex) if (e.k === 'm' && ls.includes(lunesDe(e.fecha))) { const id = `${e.fecha}|${e.id}`, fija = fijas.get(id); fijas.delete(id); filas.push(fija ?? enlazar(db, { id, fecha: e.fecha, hora: e.hora, lugar: e.lugar || e.motivo, territorio: e.territorio, encargado: e.encargado })); }
  filas.push(...fijas.values()); // filas agregadas a mano
  const quedan = new Set(filas.map((r) => r.id));
  return { filas: filas.sort(porHora), quitar: previas.filter((r) => !quedan.has(r.id)).map((r) => r.id), sin };
}
