// Reglas de las reuniones, sin pantalla ni red. Cada asignación es un registro aparte ("lunes|puesto"),
// así dos encargados pueden llenar la misma semana sin pisarse.
import { lista, sumar, dias, hoy, sinTildes } from './datos.js';

export const ROLES = {
  presidenteV: ['Presidente', 'v'], consejero: ['Consejero de la sala auxiliar', 'v'], oracion: ['Oración', 'v'], tesoros: ['Discurso de Tesoros', 'v'], perlas: ['Busquemos perlas escondidas', 'v'], lectura: ['Lectura de la Biblia', 'v'],
  estudiante: ['Demostración', 'm'], ayudante: ['Ayudante', 'm'], discursoE: ['Discurso de estudiante', 'm'],
  parte: ['Partes y análisis', 'c'], estudio: ['Conducir el Estudio bíblico', 'c'], lectorEstudio: ['Lector del Estudio bíblico', 'c'],
  orador: ['Discurso público', 'f'], presidenteF: ['Presidente', 'f'], lectorAtalaya: ['Lector de La Atalaya', 'f'], oracionF: ['Oración final', 'f'], hospitalidad: ['Hospitalidad', 'f'],
  puerta: ['Acomodador Puerta', 'd'], auditorio: ['Acomodador Auditorio', 'd'], microfonos: ['Micrófonos', 'd'], plataforma: ['Plataforma', 'd'], parqueo: ['Parqueo', 'd'], salon: ['Abrir el Salón', 'd'],
  video: ['Video', 'a'], audio: ['Audio', 'a'], salidas: ['Dirigir salidas a predicar', 's'],
};
export const GRUPOS_ROL = { v: 'Tesoros de la Biblia', m: 'Seamos mejores maestros', c: 'Nuestra vida cristiana', f: 'Fin de semana', d: 'Departamentos', a: 'Audio y video', s: 'Predicación' };
export const AREAS = { dep: ['puerta', 'auditorio', 'microfonos', 'plataforma', 'parqueo', 'salon'], av: ['video', 'audio'] };
// Antes había un solo permiso de "acomodador": quien lo tenía puede los departamentos nuevos hasta que se indique otra cosa.
export const puede = (p, rol) => !!(p.asigna?.[rol] ?? (['puerta', 'auditorio', 'parqueo', 'salon'].includes(rol) && p.asigna?.acomodador));
export const idTurno = (rol, i) => (i === 1 && rol === 'puerta' ? 't.acomodador.1' : i === 1 && rol === 'auditorio' ? 't.acomodador.2' : `t.${rol}.${i}`);
export const DE_MUJER = ['estudiante', 'ayudante', 'hospitalidad'];
const TURNOS = [...AREAS.dep, ...AREAS.av];
const VARON = ['lectura', 'estudiante', 'ayudante', 'discursoE', ...TURNOS, 'hospitalidad'];
const SIERVO = [...VARON, 'oracion', 'oracionF', 'tesoros', 'perlas', 'parte', 'lectorEstudio', 'lectorAtalaya', 'salidas'];
export const USUAL = (p) => (p.sexo === 'm' ? DE_MUJER : p.privilegio === 'anciano' ? Object.keys(ROLES) : p.privilegio === 'siervo' ? SIERVO : VARON);

export const SEMANA = { normal: 'Semana normal', visita: 'Visita del superintendente de circuito', asamblea: 'Asamblea (sin reuniones)', sinV: 'Sin reunión de entre semana', sinF: 'Sin reunión de fin de semana' };
export const SECCION = { tesoros: 'Tesoros de la Biblia', maestros: 'Seamos mejores maestros', vida: 'Nuestra vida cristiana' };
export const CLASES = { tesoros: [['tesoros', 'Discurso'], ['perlas', 'Perlas escondidas'], ['lectura', 'Lectura de la Biblia']], maestros: [['demo', 'Estudiante y ayudante'], ['discursoE', 'Una sola persona'], ['parte', 'Análisis con el auditorio']], vida: [['parte', 'Parte'], ['estudio', 'Estudio bíblico de la congregación']] };
const PARTES = [['tesoros', 'tesoros', '', 10], ['tesoros', 'perlas', 'Busquemos perlas escondidas', 10], ['tesoros', 'lectura', 'Lectura de la Biblia', 4], ['maestros', 'demo', 'Empiece conversaciones', 3], ['maestros', 'demo', 'Haga revisitas', 4], ['maestros', 'demo', 'Haga discípulos', 5], ['vida', 'parte', '', 15], ['vida', 'estudio', 'Estudio bíblico de la congregación', 30]]
  .map(([s, k, t, m], i) => ({ id: `p${i + 1}`, s, k, t, m }));

export const ajustesR = (db) => ({ id: 'reuniones', diaV: 3, horaV: '19:00', diaF: 6, horaF: '10:00', salaB: false, puerta: 1, auditorio: 1, microfonos: 2, plataforma: 1, parqueo: 1, salon: 1, video: 1, audio: 1, ...db.ajustes.reuniones });
export const lunesDe = (f) => sumar(f, -((new Date(`${f}T00:00:00Z`).getUTCDay() + 6) % 7));
export const titulo = (x) => x.t || { tesoros: 'Discurso', demo: 'Asignación de estudiante', discursoE: 'Discurso de estudiante' }[x.k] || 'Parte';
// Los días de reunión pueden cambiar desde una fecha: lo anterior conserva su día. Una semana suelta también puede tener el suyo.
export const horarios = (db) => { const { diaV, horaV, diaF, horaF, cambios = [] } = ajustesR(db); return [{ desde: '', diaV, horaV, diaF, horaF }, ...[...cambios].sort((a, b) => a.desde.localeCompare(b.desde))]; };
export function cuando(db, lunes, r) {
  const R = r.toUpperCase(), w = db.semanas[lunes], x = w && !w.del && w[`hora${R}`] ? w : horarios(db).filter((y) => y.desde <= lunes).at(-1);
  return { dia: +x[`dia${R}`], hora: x[`hora${R}`], suelto: x === w };
}
export const fechaDe = (db, lunes, r) => sumar(lunes, cuando(db, lunes, r).dia);
export function semana(db, lunes) { const x = db.semanas[lunes]; return { tipo: 'normal', lectura: '', canciones: ['', '', ''], partes: PARTES, ...(x?.del ? null : x), id: lunes }; }
export function finde(db, lunes) { const x = db.finde[lunes]; return { visitante: '', congregacion: '', numero: '', titulo: '', cancion: '', atalaya: '', confirmado: false, ...(x?.del ? null : x), id: lunes }; }
export const hayReunion = (tipo, r) => tipo !== 'asamblea' && tipo !== (r === 'v' ? 'sinV' : 'sinF');

// Las reuniones de un mes, en orden de fecha.
export function reunionesDe(db, mes) {
  const out = []; for (let l = sumar(lunesDe(`${mes}-01`), -7); l.slice(0, 7) <= mes; l = sumar(l, 7)) for (const r of ['v', 'f']) { const f = fechaDe(db, l, r); if (f.slice(0, 7) === mes) out.push({ l, r, f, hay: hayReunion(semana(db, l).tipo, r) }); }
  return out.sort((a, b) => a.f.localeCompare(b.f));
}
// Los puestos por llenar de una reunión, en orden. Área: 'reunion' (el programa), 'dep', 'av' o 'todo'.
export const puestos = (db, lunes, r, area = 'reunion') => { const xs = todosPuestos(db, lunes, r); return area === 'todo' ? xs : xs.filter((p) => (AREAS[p.s] ? p.s : 'reunion') === area); };
function todosPuestos(db, lunes, r) {
  const c = ajustesR(db), w = semana(db, lunes), out = [], visita = w.tipo === 'visita', sala = c.salaB && !visita;
  if (!hayReunion(w.tipo, r)) return out;
  const pon = (id, rol, etiqueta, x) => out.push({ id: `${r}.${id}`, r, rol, etiqueta, ...x });
  if (r === 'v') {
    pon('presidente', 'presidenteV', 'Presidente', { s: 'inicio' }); if (sala) pon('consejero', 'consejero', 'Consejero auxiliar', { s: 'inicio' });
    pon('oracion1', 'oracion', 'Oración inicial', { s: 'inicio' });
    for (const p of w.partes) {
      if (visita && p.k === 'estudio') continue;
      const y = { s: p.s, parte: { ...p, t: titulo(p) } }, doble = p.k === 'demo', rol = doble ? 'estudiante' : p.k;
      pon(`${p.id}.a`, rol, doble ? 'Estudiante' : p.k === 'estudio' ? 'Conductor' : p.k === 'lectura' || p.k === 'discursoE' ? 'Estudiante' : 'A cargo de', { ...y, par: doble && `v.${p.id}.b` });
      if (doble) pon(`${p.id}.b`, 'ayudante', 'Ayudante', { ...y, par: `v.${p.id}.a` });
      if (p.k === 'estudio') pon(`${p.id}.b`, 'lectorEstudio', 'Lector', y);
      if (sala && (p.k === 'lectura' || (p.s === 'maestros' && p.k !== 'parte'))) {
        pon(`${p.id}.c`, rol, 'Estudiante', { ...y, sala: true, par: doble && `v.${p.id}.d` });
        if (doble) pon(`${p.id}.d`, 'ayudante', 'Ayudante', { ...y, sala: true, par: `v.${p.id}.c` });
      }
    }
    pon('conclusion', 'presidenteV', 'Palabras de conclusión', { s: 'fin', opcional: true }); // vacío: las da el presidente
    pon('oracion2', 'oracion', 'Oración final', { s: 'fin', opcional: visita });
  } else {
    if (!visita) pon('orador', 'orador', 'Orador', { s: 'finde', manual: true });
    pon('presidente', 'presidenteF', 'Presidente', { s: 'finde' }); pon('lector', 'lectorAtalaya', 'Lector de La Atalaya', { s: 'finde', opcional: visita });
    pon('oracion', 'oracionF', 'Oración final', { s: 'finde', opcional: true }); pon('hospitalidad', 'hospitalidad', 'Hospitalidad', { s: 'finde', opcional: true });
  }
  for (const s in AREAS) for (const t of AREAS[s]) for (let i = 1; i <= +c[t]; i++) pon(idTurno(t, i), t, +c[t] > 1 ? `${ROLES[t][0]} ${i}` : ROLES[t][0], { s });
  return out;
}
export const quien = (db, lunes, id) => { const a = db.asignados[`${lunes}|${id}`]; return a && !a.del && db.hermanos[a.hermano] && !db.hermanos[a.hermano].del ? a.hermano : null; };
export const lleno = (db, lunes, p) => !!quien(db, lunes, p.id) || (p.id === 'f.orador' && !!finde(db, lunes).visitante);
export const faltan = (db, lunes, r) => puestos(db, lunes, r).filter((p) => !p.opcional && !lleno(db, lunes, p)).length;

// Historial: [{ hermano, fecha, lunes, p }]. Ignora lo que quedó de partes que ya no existen.
export function usos(db) {
  const ps = {}, out = [];
  for (const a of lista(db, 'asignados')) {
    const r = a.puesto[0], k = `${a.lunes}${r}`, p = (ps[k] ??= new Map(puestos(db, a.lunes, r, 'todo').map((x) => [x.id, x]))).get(a.puesto);
    if (p) out.push({ hermano: a.hermano, lunes: a.lunes, fecha: fechaDe(db, a.lunes, r), p });
  }
  return out;
}
export const esta = (p) => !p.del && !p.estado;
const ausente = (p, f) => (p.ausencias ?? []).find((a) => a.desde <= f && f <= a.hasta);
const orar = (rol) => rol === 'oracion' || rol === 'oracionF';

// Quién puede y con qué avisos. Sin `todos`, solo los que están marcados para ese puesto.
export function candidatos(db, us, lunes, p, todos) {
  const f = fechaDe(db, lunes, p.r), par = p.par && db.hermanos[quien(db, lunes, p.par)];
  return lista(db, 'hermanos').filter((x) => esta(x) && (todos || puede(x, p.rol))).map((x) => {
    const mios = us.filter((u) => u.hermano === x.id && !(u.lunes === lunes && u.p.id === p.id)), avisos = [];
    const cerca = (xs) => Math.min(Infinity, ...xs.map((u) => Math.abs(dias(u.fecha, f))));
    const choque = mios.filter((u) => u.fecha === f), otra = mios.find((u) => u.lunes === lunes && u.fecha !== f), fuera = ausente(x, f), sexo = par && par.sexo && x.sexo && par.sexo !== x.sexo && !(par.familia && sinTildes(par.familia) === sinTildes(x.familia));
    if (!puede(x, p.rol)) avisos.push('No está marcado para esto');
    if (fuera) avisos.push('Va a estar fuera');
    const cambia = AREAS[p.s] && choque.find((u) => u.p.s === p.s);
    if (cambia) avisos.push(`Ya está en ${cambia.p.etiqueta}: se intercambian`);
    else if (choque.length) avisos.push(`Ya tiene: ${choque.map((u) => u.p.parte?.t ?? u.p.etiqueta).join(', ')}`);
    if (sexo) avisos.push('Es de otro sexo y no son familia');
    if (!choque.length && otra && !AREAS[p.s] && !AREAS[otra.p.s]) avisos.push('Tiene otra asignación esta semana');
    const deRol = mios.filter((u) => u.p.rol === p.rol);
    // En los turnos cuenta el reparto parejo del mes: cuántas veces lleva, si sirvió en la reunión anterior y si repite puesto.
    const delMes = AREAS[p.s] && mios.filter((u) => u.p.s === p.s && u.fecha.slice(0, 7) === f.slice(0, 7)), previa = AREAS[p.s] && mios.some((u) => u.p.s === p.s && Math.abs(dias(u.fecha, f)) <= 4);
    const parejo = delMes && 1000 - delMes.length * 10 - (previa ? 6 : 0) - delMes.filter((u) => u.p.rol === p.rol).length * 3 + Math.min(cerca(deRol), 365) / 100;
    return { x, avisos, cambia, fuera: !!fuera, choque, sexo: !!sexo, ultima: deRol.map((u) => u.fecha).filter((y) => y <= f).sort().at(-1) ?? null, puntos: parejo || Math.min(cerca(deRol), 365) + Math.min(cerca(mios), 60) / 2 };
  }).sort((a, b) => (a.fuera || a.choque.length || a.sexo ? 1 : 0) - (b.fuera || b.choque.length || b.sexo ? 1 : 0) || b.puntos - a.puntos || a.x.nombre.localeCompare(b.x.nombre, 'es'));
}
export const avisosDe = (db, us, lunes, p, id) => candidatos(db, us, lunes, p, true).find((c) => c.x.id === id)?.avisos.filter((a) => a !== 'Tiene otra asignación esta semana') ?? [];

// Llena lo vacío: primero los puestos con menos gente disponible, y en cada uno a quien lleva más tiempo sin hacerlo.
export function repartir(db, lunes, r, area) {
  const us = usos(db), f = fechaDe(db, lunes, r), nuevos = [], temp = { ...db, asignados: { ...db.asignados } };
  const vacios = puestos(db, lunes, r, area).filter((p) => !p.manual && !p.opcional && !lleno(db, lunes, p)).map((p) => [p, lista(db, 'hermanos').filter((x) => esta(x) && puede(x, p.rol)).length]).sort((a, b) => a[1] - b[1]);
  let sin = 0;
  for (const [p] of vacios) {
    const cs = candidatos(temp, us, lunes, p).filter((c) => !c.fuera && !c.sexo);
    // A un estudiante solo se le escoge si después queda alguien libre para ser su ayudante.
    const conPareja = (y) => !p.par || quien(temp, lunes, p.par) || candidatos({ ...temp, asignados: { ...temp.asignados, [`${lunes}|${p.id}`]: { hermano: y.x.id } } }, [...us, { hermano: y.x.id, lunes, fecha: f, p }], lunes, vacios.find(([q]) => q.id === p.par)?.[0] ?? p).some((z) => z.x.id !== y.x.id && !z.fuera && !z.sexo && !z.choque.length);
    const libres = cs.filter((y) => !y.choque.length), c = libres.find(conPareja) ?? libres[0] ?? (orar(p.rol) ? cs.find((y) => y.choque.every((u) => !orar(u.p.rol) && !AREAS[u.p.s])) : p.rol === 'salon' ? cs.find((y) => y.choque.every((u) => !AREAS[u.p.s])) : null);
    if (!c) { sin++; continue; }
    const a = { id: `${lunes}|${p.id}`, lunes, puesto: p.id, hermano: c.x.id, auto: true };
    nuevos.push(a); temp.asignados[a.id] = a; us.push({ hermano: c.x.id, lunes, fecha: f, p });
  }
  return { nuevos, sin };
}

// Lo que se escribe o se pega en un renglón: "8. Confía en Jehová: (15 mins.)" queda en título y minutos.
export function leerTema(x) {
  const l = x.replace(/\s+/g, ' ').trim().replace(/^\d{1,2}\. +/, ''), m = l.match(/\((\d+) ?min[^)]*\)/i);
  return { t: (m ? l.slice(0, m.index) : l).replace(/[\s:]+$/, ''), m: m ? +m[1] : null };
}
export const leerCancion = (x) => x.replace(/\s+/g, ' ').trim().replace(/^canci[oó]n +/i, '').replace(/^(\d+) *[-–:.] */, '$1 - ').replace(/[\s.]+$/, '');
// Con solo el número, busca el título que ya se escribió en otra semana.
export const conTitulo = (db, c) => (/^\d+$/.test(c) ? lista(db, 'semanas').sort((a, b) => b.id.localeCompare(a.id)).flatMap((w) => w.canciones ?? []).find((y) => y.startsWith(`${c} - `)) ?? c : c);

// Lee el programa de la semana copiado y pegado por la persona.
export function leerPrograma(texto) {
  let s = null, p = null, lectura = ''; const partes = [], canciones = [];
  for (const cruda of texto.split(/\r?\n/)) {
    const l = cruda.replace(/\s+/g, ' ').trim(), n = sinTildes(l);
    if (!l) continue;
    const c = l.match(/(?:^.{0,3}|\| ?)canci[oó]n (\d+)(?: *[-–:] *([^|(]+))?/i); if (c) canciones.push(leerCancion(c[1] + (c[2] ? ` - ${c[2]}` : '')));
    if (/^tesoros de la biblia/.test(n)) { s = 'tesoros'; p = null; continue; }
    if (/^seamos mejores maestros/.test(n)) { s = 'maestros'; p = null; continue; }
    if (/^nuestra vida cristiana/.test(n)) { s = 'vida'; p = null; continue; }
    if (/^palabras de conclusion/.test(n)) { p = null; continue; }
    const enc = !s && !lectura && l.match(/^\d.*\|\s*(\D+ \d[\d\s,\-–:]*)$/); if (enc) { lectura = enc[1].trim(); continue; }
    if (!s) { if (!lectura && /^[\p{Lu}\d .]*\p{Lu}{3,}[\p{Lu} ]* \d+[\d\s,\-–:]*$/u.test(l) && !/ DE \p{Lu}/u.test(l)) lectura = l; continue; }
    const t = l.match(/^(\d{1,2})\. (.+)/), m = l.match(/\((\d+) ?min[^)]*\)\.? ?(.*)/);
    if (t && +t[1] === partes.length + 1) { p = { id: `p${t[1]}`, s, k: '', t: leerTema(t[2]).t, m: 0 }; partes.push(p); }
    if (p && !p.k && m) {
      p.m = +m[1]; const q = sinTildes(p.t), resto = sinTildes(m[2]);
      p.k = s === 'tesoros' ? (/perlas/.test(q) ? 'perlas' : /lectura de la biblia/.test(q) ? 'lectura' : 'tesoros') : s === 'vida' ? (/estudio biblico de (la )?congregacion/.test(q) ? 'estudio' : 'parte') : /^discurso/.test(resto) || /^discurso/.test(q) ? 'discursoE' : /^analisis/.test(resto) ? 'parte' : 'demo';
    }
  }
  for (const x of partes) x.k ||= CLASES[x.s][0][0];
  if (partes.length < 4) throw new Error('No encontré las partes numeradas. Copia la página completa de la semana, desde el título hasta la canción final.');
  return { lectura, canciones: [0, 1, 2].map((i) => canciones[i] ?? ''), partes };
}
// "12 Título" por renglón.
export const leerDiscursos = (texto) => texto.split(/\r?\n/).map((l) => l.trim().match(/^(\d{1,3})[\s.\-–:)]+(.+)$/)).filter(Boolean).map(([, n, t]) => ({ id: `n${+n}`, numero: String(+n), titulo: t.trim() }));
export const ultimoDiscurso = (db, salvo) => { const u = {}; for (const f of lista(db, 'finde')) if (f.numero && f.id !== salvo && f.id > (u[f.numero] ?? '')) u[f.numero] = f.id; return u; };

// ---- Informes ----
export const PRIV = { anciano: 'Anciano', siervo: 'Siervo ministerial', publicador: 'Publicador', nobautizado: 'Publicador no bautizado', estudiante: 'Todavía no es publicador' };
export const PREC = { '': 'No', auxiliar: 'Auxiliar continuo', regular: 'Regular', especial: 'Especial' };
export const informa = (p) => esta(p) && p.privilegio !== 'estudiante';
export const informe = (db, id, mes) => { const x = db.informes[`${id}|${mes}`]; return x && !x.del ? x : null; };
export const mesAnterior = (h = hoy()) => sumar(`${h.slice(0, 7)}-01`, -1).slice(0, 7);
export const otroMes = (m, n) => { const [a, b] = m.split('-').map(Number), d = new Date(Date.UTC(a, b - 1 + n, 1)); return d.toISOString().slice(0, 7); };
