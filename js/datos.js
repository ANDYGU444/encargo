// Reglas de los datos, sin pantalla ni red: así se pueden probar aparte.
export const COLS = ['territorios', 'asignaciones', 'direcciones', 'hermanos', 'tipos', 'ajustes', 'asignados', 'semanas', 'finde', 'discursos', 'visitantes', 'informes', 'salidas', 'excepciones', 'predicacion'];

export const TIPOS_BASE = [
  ['urbano', 'Urbano', '#2f6fb5'], ['rural', 'Rural', '#3f7d3a'],
  ['comercial', 'Comercial', '#8a4fa3'], ['cartas', 'Cartas o teléfono', '#6b7075'],
];

export function vacia() {
  const db = Object.fromEntries(COLS.map((c) => [c, {}]));
  // mod 0: cualquier cambio de una persona gana sobre estos valores iniciales.
  for (const [id, nombre, color] of TIPOS_BASE) db.tipos[id] = { id, nombre, color, mod: 0 };
  db.ajustes.general = { id: 'general', congregacion: '', diasLimite: 120, mod: 0 };
  return db;
}

// Une dos copias registro por registro: gana el cambio más reciente.
// Los borrados se guardan como marca vacía para que no "revivan" desde otro dispositivo.
export function unir(local, remoto) {
  let cambioLocal = false, faltaEnRemoto = false;
  // También las listas que esta versión no conoce: un dispositivo sin actualizar no debe botar datos nuevos.
  for (const c of new Set([...COLS, ...Object.keys(remoto)])) {
    const L = (local[c] ??= {}), R = remoto[c] ?? {};
    for (const id of new Set([...Object.keys(L), ...Object.keys(R)])) {
      const l = L[id]?.mod ?? -1, r = R[id]?.mod ?? -1;
      if (r > l) { L[id] = R[id]; cambioLocal = true; } else if (l > r) faltaEnRemoto = true;
    }
  }
  return { cambioLocal, faltaEnRemoto };
}

export const lista = (db, col) => Object.values(db[col]).filter((x) => !x.del);

// ---- Fechas (texto AAAA-MM-DD, hora local) ----
const p2 = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const hoy = () => iso(new Date());
const utc = (s) => { const [a, m, d] = s.split('-').map(Number); return Date.UTC(a, m - 1, d); };
export const dias = (desde, hasta = hoy()) => Math.round((utc(hasta) - utc(desde)) / 864e5);
export const sumar = (s, n) => new Date(utc(s) + n * 864e5).toISOString().slice(0, 10);
export const inicioAnoServicio = (h = hoy()) => { const [a, m] = h.split('-').map(Number); return `${m >= 9 ? a : a - 1}-09-01`; };

// ---- Estado de un territorio ----
export function indice(db) {
  const porT = {};
  for (const a of lista(db, 'asignaciones')) (porT[a.territorio] ??= []).push(a);
  const lim = db.ajustes.general.diasLimite, h = hoy(), out = {};
  for (const t of lista(db, 'territorios')) {
    const as = (porT[t.id] ?? []).sort((a, b) => b.entregado.localeCompare(a.entregado));
    const abiertas = as.filter((a) => !a.devuelto);
    const ultimo = as.filter((a) => a.devuelto && a.trabajado).map((a) => a.devuelto).sort().at(-1) ?? null;
    const vence = abiertas.length ? sumar(abiertas[0].entregado, lim) : null;
    out[t.id] = {
      t, as, abiertas, ultimo, vence,
      sinTrabajar: ultimo ? dias(ultimo) : Infinity,
      estado: !abiertas.length ? 'libre' : vence < h ? 'vencido' : 'entregado',
    };
  }
  return out;
}
export const porNumero = (a, b) => String(a.numero).localeCompare(String(b.numero), 'es', { numeric: true });
export const sinTildes = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
