// Datos inventados. Las figuras no siguen calles reales ni corresponden a ninguna congregación.
import { vacia, hoy, sumar, inicioAnoServicio } from './datos.js';
import * as R from './programa.js';
import * as Sa from './salidas.js';

export function datosDemo() {
  const db = vacia(), h = hoy(), pon = (c, r) => { db[c][r.id] = { ...r, mod: 1, por: 'Prueba' }; };
  db.ajustes.general.congregacion = 'Congregación de prueba';
  ['Ana Ejemplo', 'Bruno Ejemplo', 'Carla Ejemplo', 'Darío Ejemplo', 'Elena Ejemplo', 'Fabio Ejemplo', 'Gloria Ejemplo', 'Hugo Ejemplo']
    .forEach((nombre, i) => pon('hermanos', { id: `h${i}`, nombre, grupo: `Grupo ${1 + (i % 3)}`, activo: i !== 7, notas: '' }));
  // Publicadores con lo que cada uno puede hacer. Todos los nombres son inventados.
  const VAR = ['Bruno', 'Darío', 'Fabio', 'Hugo', 'Iván', 'Joel', 'Lucas', 'Mario', 'Nico', 'Óscar', 'Pablo', 'Raúl', 'Saúl', 'Tomás', 'Víctor', 'Walter', 'Yair', 'Zeno'], MUJ = ['Ana', 'Carla', 'Elena', 'Gloria', 'Inés', 'Julia', 'Lidia', 'Marta', 'Nora', 'Olga', 'Rosa', 'Sara'];
  let k = 8;
  [...VAR.map((n, i) => [n, 'h', i < 7 ? 'anciano' : i < 12 ? 'siervo' : 'publicador']), ...MUJ.map((n) => [n, 'm', 'publicador'])].forEach(([n, sexo, privilegio], i) => {
    const nombre = `${n} Ejemplo`, ya = Object.values(db.hermanos).find((x) => x.nombre === nombre), id = ya?.id ?? `h${k++}`, x = { id, nombre, grupo: `Grupo ${1 + (i % 3)}`, activo: false, notas: '', ...ya, sexo, privilegio };
    pon('hermanos', { ...x, papel: i < 3 ? 'sup' : i < 6 ? 'aux' : '', precursor: { 5: 'regular', 19: 'regular', 22: 'regular', 25: 'auxiliar' }[i] ?? '', asigna: Object.fromEntries(R.USUAL(x).map((r) => [r, true])), ...(sexo === 'h' && i < 7 ? { discursos: `${i + 1}, ${i + 9}` } : {}), ...(i === 8 ? { ausencias: [{ id: 'a1', desde: h, hasta: sumar(h, 20), x: 'Viaje' }] } : {}) });
  });
  for (let i = 1; i <= 18; i++) pon('discursos', { id: `n${i}`, numero: String(i), titulo: `Tema de ejemplo número ${i}` });
  [['Alan Visita', 'Norte de ejemplo', '3, 11'], ['Beto Visita', 'Sur de ejemplo', '6, 14, 15'], ['Ciro Visita', 'Norte de ejemplo', '8, 17']].forEach(([nombre, congregacion, discursos], i) => pon('visitantes', { id: `v${i}`, nombre, congregacion, telefono: '', discursos }));
  // Las semanas pasadas y la que sigue se llenan con el mismo reparto automático de la app.
  const lun = R.lunesDe(h), anc = Object.values(db.hermanos).filter((x) => x.privilegio === 'anciano');
  const base = R.semana(db, lun), TT = ['Título del discurso de ejemplo', '', '', '', '', '', 'Parte de ejemplo con un tema más largo', ''];
  for (let i = -8; i <= 1; i++) pon('semanas', { ...base, id: sumar(lun, 7 * i), lectura: `LIBRO DE EJEMPLO ${20 + 2 * i}, ${21 + 2 * i}`, canciones: [`${30 + i} - Canción de ejemplo`, `${60 + i} - Otra canción de ejemplo`, `${90 + i} - Canción final de ejemplo`], partes: base.partes.map((x, j) => ({ ...x, t: TT[j] || x.t })) });
  for (let i = -8; i <= 4; i++) {
    const l = sumar(lun, 7 * i), v = db.visitantes[`v${(i + 9) % 3}`], loc = i % 2 === 0;
    pon('finde', { ...R.finde(db, l), visitante: loc ? '' : v.nombre, congregacion: loc ? '' : v.congregacion, numero: String(i + 9), titulo: `Tema de ejemplo número ${i + 9}`, confirmado: i < 2 });
    if (loc) pon('asignados', { id: `${l}|f.orador`, lunes: l, puesto: 'f.orador', hermano: anc[((i + 8) / 2) % 7].id });
    for (const r of ['v', 'f']) for (const s of ['dep', 'av']) if (i < 1) R.repartir(db, l, r, s).nuevos.forEach((a) => pon('asignados', a));
    if (i < 2) for (const r of ['v', 'f']) R.repartir(db, l, r).nuevos.forEach((a, n) => { if (i < 1 || n % 5 !== 4) pon('asignados', a); });
  }
  const ini = inicioAnoServicio(h).slice(0, 7), ult = R.mesAnterior(h);
  Object.values(db.hermanos).forEach((x, i) => { for (let m = ini; m <= ult; m = R.otroMes(m, 1)) if (m !== ult || i % 4) pon('informes', { id: `${x.id}|${m}`, hermano: x.id, mes: m, participo: true, cursos: i % 3, auxiliar: false, horas: x.precursor ? (x.precursor === 'regular' ? 50 : 30) + (i % 5) : 0, notas: '' }); });
  // Cuadrícula deformada: vecinos que comparten límites.
  const LA = 9.9362, LO = -84.1105, P = (f, c) => [+(LA - f * 0.0046 + Math.sin(c * 1.7 + f) * 0.0007).toFixed(6), +(LO + c * 0.0056 + Math.cos(f * 2.1 + c) * 0.0008).toFixed(6)];
  const T = [
    // nombre, tipo, días desde el último trabajo, [hermano, días con él], etiquetas
    ['Barrio Uno', 'urbano', 40, [0, 25], 'A pie'], ['Barrio Dos', 'urbano', 210, null, 'A pie'], ['El Mercado', 'comercial', 95, [1, 110], 'Entre semana'], ['Barrio Tres', 'urbano', 12, null, ''],
    ['Las Lomas', 'rural', 430, null, 'En carro'], ['Barrio Cuatro', 'urbano', 160, [2, 171], 'A pie'], ['La Estación', 'comercial', 60, null, ''], ['Residencial Norte', 'urbano', 300, [3, 9], 'Portón con guarda'],
    ['El Potrero', 'rural', null, null, 'En carro, Botas'], ['Calle Vieja', 'urbano', 75, [4, 60], ''], ['Residencial Sur', 'urbano', 380, null, 'A pie'], ['La Finca', 'rural', 250, [5, 133], 'En carro'],
  ];
  T.forEach(([nombre, tipo, ult, ent, etiquetas], i) => {
    const f = Math.floor(i / 4), c = i % 4, id = `t${i}`;
    pon('territorios', { id, numero: String(i + 1), nombre, tipo, etiquetas, salidas: i % 3 ? 'Casa de salida de ejemplo' : 'Parque de ejemplo', notas: i === 7 ? 'Avisar en la caseta antes de entrar.' : '', limite: [P(f, c), P(f, c + 1), P(f + 1, c + 1), P(f + 1, c)], trazos: [] });
    if (ult != null) {
      const dev = sumar(h, -(ult + (ent ? ent[1] : 0)));
      pon('asignaciones', { id: `a${i}`, territorio: id, hermano: `h${(i + 3) % 7}`, entregado: sumar(dev, -70), devuelto: dev, trabajado: true, notas: '' });
      pon('asignaciones', { id: `b${i}`, territorio: id, hermano: `h${(i + 5) % 7}`, entregado: sumar(dev, -300), devuelto: sumar(dev, -190), trabajado: i !== 4, notas: '' });
    }
    if (ent) pon('asignaciones', { id: `c${i}`, territorio: id, hermano: `h${ent[0]}`, entregado: sumar(h, -ent[1]), devuelto: null, trabajado: false, notas: '' });
  });
  pon('territorios', { id: 'tc', numero: '20', nombre: 'Cartas zona cerrada', tipo: 'cartas', etiquetas: '', salidas: '', notas: 'No tiene mapa.', limite: [], trazos: [] });
  db.territorios.t0.trazos = [{ k: 'texto', c: '#d1401f', p: [[db.territorios.t0.limite[0][0] - 0.0035, db.territorios.t0.limite[0][1] + 0.001]], x: 'No trabajar esta calle' }, { k: 'linea', c: '#1f8a5b', p: [db.territorios.t0.limite[0], db.territorios.t0.limite[2]] }];
  const D = [[0, 'Casa de portón azul (ejemplo)', 'no-visitar', 900, .3, .4], [0, 'Casa de esquina (ejemplo)', 'no-visitar', 200, .6, .7], [5, 'Lote cercado (ejemplo)', 'no-pasar', 120, .5, .5], [7, 'Apartamento 3 (ejemplo)', 'no-visitar', 60, .4, .6], [9, 'Solo en las tardes (ejemplo)', 'nota', 30, .5, .3]];
  D.forEach(([t, texto, estado, d, a, b], i) => {
    const q = P(Math.floor(t / 4), t % 4);
    pon('direcciones', { id: `d${i}`, territorio: `t${t}`, texto, estado, clase: ['Casa', 'Casa', 'Finca', 'Apartamento', 'Casa'][i], numero: '', fecha: sumar(h, -d), notas: '', lat: q[0] - a * 0.0046, lng: q[1] + b * 0.0056 });
  });
  Sa.PLANTILLA.forEach((s) => pon('salidas', s));
  for (const m of [R.otroMes(h.slice(0, 7), -1), h.slice(0, 7)]) Sa.armar(db, m).filas.forEach((r) => pon('predicacion', r));
  return db;
}
