// Trae los datos de las dos herramientas anteriores (Departamentos y Programa de Territorios) a Encargo.
import { lista, sinTildes, dias } from './datos.js';
import { AREAS, fechaDe, lunesDe, idTurno } from './programa.js';
import { enlazar, hojas } from './salidas.js';

export const CLAVES = { dep: 'planificador-asignaciones-v1', sal: 'territorios2026' };
export function leer(texto) { let o; try { o = JSON.parse(texto); } catch { throw new Error('Ese texto no es un respaldo válido.'); } if (Array.isArray(o?.brothers)) return ['dep', o]; if (Array.isArray(o?.b) && Array.isArray(o?.s)) return ['sal', o]; throw new Error('Ese texto no es de Departamentos ni de Territorios.'); }

// Devuelve los registros por guardar: { colección: [registros] }.
export function convertir(db, cual, o, nuevoId) {
  const out = {}, pon = (c, r) => { (out[c] ??= new Map()).set(r.id, r); }, H = {}, corto = () => nuevoId().slice(0, 8);
  const hermano = (n) => { const ya = [...(out.hermanos?.values() ?? []), ...lista(db, 'hermanos')].find((x) => sinTildes(x.nombre) === sinTildes(n.trim())); const x = ya ?? { id: nuevoId(), nombre: n.trim(), grupo: '', activo: true, notas: '', sexo: 'h' }; pon('hermanos', { ...x, asigna: { ...x.asigna } }); return out.hermanos.get(x.id); };
  const fuera = (x, desde, hasta, nota) => { if (!(x.ausencias ?? []).some((a) => a.desde === desde && a.hasta === hasta)) pon('hermanos', { ...out.hermanos.get(x.id), ausencias: [...(out.hermanos.get(x.id).ausencias ?? []), { id: corto(), desde, hasta, x: nota }] }); };
  if (cual === 'dep') {
    const D = { puerta: 'puerta', auditorio: 'auditorio', mic: 'microfonos', plataforma: 'plataforma', parqueo: 'parqueo', salon: 'salon' }, S = { puerta: ['puerta', 1], auditorio: ['auditorio', 1], mic1: ['microfonos', 1], mic2: ['microfonos', 2], plataforma: ['plataforma', 1], parqueo: ['parqueo', 1], salon: ['salon', 1] };
    for (const b of o.brothers) { const x = hermano(b.name); H[b.id] = x.id; for (const r of AREAS.dep) x.asigna[r] = b.active !== false && !(o.bans?.[b.id] ?? []).some((k) => D[k] === r); }
    for (const r of o.restrictions ?? []) if (H[r.bid]) fuera(out.hermanos.get(H[r.bid]), r.from, r.to || r.from, [r.reason, r.note].filter(Boolean).join('. '));
    for (const p of Object.values(o.programs ?? {})) for (const [f, dia] of Object.entries(p.days ?? {})) {
      const l = lunesDe(f), r = ['v', 'f'].find((q) => fechaDe(db, l, q) === f); if (!r || o.skipped?.[f]) continue; // solo si ese día hay reunión en Encargo
      for (const [s, b] of Object.entries(dia)) if (H[b] && S[s]) { const puesto = `${r}.${idTurno(...S[s])}`, id = `${l}|${puesto}`; if (!db.asignados[id] || db.asignados[id].del) pon('asignados', { id, lunes: l, puesto, hermano: H[b], ...(p.locks?.[f]?.[s] ? {} : { auto: true }) }); }
    }
    for (const [f, motivo] of Object.entries(o.skipped ?? {})) { const l = lunesDe(f), r = ['v', 'f'].find((q) => fechaDe(db, l, q) === f); if (!r) continue; const w = out.semanas?.get(l) ?? db.semanas[l] ?? {}, t = r === 'v' ? 'sinV' : 'sinF', otro = r === 'v' ? 'sinF' : 'sinV'; pon('semanas', { ...w, del: undefined, id: l, tipo: w.tipo === otro || w.tipo === 'asamblea' ? 'asamblea' : t, motivo }); }
  } else {
    for (const b of o.b) { const x = hermano(b.n); x.asigna.salidas = !!b.r; pon('hermanos', { ...x, noDias: b.no ?? [] }); for (const f of b.fe ?? []) fuera(out.hermanos.get(x.id), f, f, ''); }
    let n = Math.max(0, ...lista(db, 'territorios').map((t) => parseInt(t.numero, 10) || 0));
    for (const t of o.t ?? []) { const ya = lista(db, 'territorios').find((x) => sinTildes(x.nombre) === sinTildes(t.n)), x = ya ?? { id: nuevoId(), numero: String(++n), nombre: t.n, tipo: '', etiquetas: '', notas: '', limite: [], trazos: [], estadistica: true }; pon('territorios', { ...x, salidas: [...new Set([...String(x.salidas ?? '').split(',').map((s) => s.trim()).filter(Boolean), ...(t.sl ?? []).map((s) => s.replaceAll(',', ' '))])].join(', '), diasP: t.d ?? [], programa: !!t.a }); }
    const todo = { ...db, hermanos: { ...db.hermanos, ...Object.fromEntries(out.hermanos ?? []) }, territorios: { ...db.territorios, ...Object.fromEntries(out.territorios ?? []) } };
    for (const s of o.s) pon('salidas', { id: s.id, dia: +s.d, hora: s.h ?? '', lugar: s.s ?? '', territorio: s.t ?? '', encargado: s.e ?? '' });
    for (const e of o.e ?? []) pon('excepciones', { id: e.id, fecha: e.f, hora: e.h ?? '', k: e.k, motivo: e.mo ?? '', lugar: e.sal ?? '', territorio: e.t ?? '', encargado: e.e ?? '' });
    for (const [m, filas] of Object.entries(o.p ?? {})) filas.forEach((r, i) => { const s = o.s.find((x) => (dias('2024-01-01', r.f) % 7 + 7) % 7 === +x.d && x.h === r.h && !out.predicacion?.has(`${r.f}|${x.id}`)); pon('predicacion', enlazar(todo, { id: `${r.f}|${s?.id ?? `${m}-${i}`}`, fecha: r.f, hora: r.h ?? '', lugar: r.s ?? '', territorio: r.t ?? '', encargado: r.e === 'SIN ASIGNAR' ? '' : r.e ?? '' })); });
    pon('ajustes', { ...hojas(db), ...(o.nota != null ? { notaSal: o.nota } : {}), ...(o.pie ? { versoSal: o.pie } : {}) });
  }
  return Object.fromEntries(Object.entries(out).map(([c, m]) => [c, [...m.values()]]));
}
