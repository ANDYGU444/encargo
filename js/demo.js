// Datos inventados. Las figuras no siguen calles reales ni corresponden a ninguna congregación.
import { vacia, hoy, sumar } from './datos.js';

export function datosDemo() {
  const db = vacia(), h = hoy(), pon = (c, r) => { db[c][r.id] = { ...r, mod: 1, por: 'Prueba' }; };
  db.ajustes.general.congregacion = 'Congregación de prueba';
  ['Ana Ejemplo', 'Bruno Ejemplo', 'Carla Ejemplo', 'Darío Ejemplo', 'Elena Ejemplo', 'Fabio Ejemplo', 'Gloria Ejemplo', 'Hugo Ejemplo']
    .forEach((nombre, i) => pon('hermanos', { id: `h${i}`, nombre, grupo: `Grupo ${1 + (i % 3)}`, activo: i !== 7, notas: '' }));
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
  return db;
}
