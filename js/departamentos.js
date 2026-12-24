// Departamentos y Audio y video: el mes, cada día, la disponibilidad y las descargas. Las dos pantallas son la misma con distintos puestos.
import * as A from './almacen.js';
import * as D from './datos.js';
import * as P from './programa.js';
import * as Sa from './salidas.js';
import { descargar } from './exportar.js';
import * as I from './importar.js';
import { h, icono, boton, tostada, ventana, confirmar, fecha, dia, plural, mesLargo } from './ui.js';

const CUAL = { dep: ['Departamentos', 'departamentos', 'versoDep', 'PROGRAMA DE DEPARTAMENTOS'], av: ['Audio y video', 'av', 'versoAv', 'PROGRAMA ENCARGADOS DE AUDIO Y VIDEO'] };
export const barras = (f) => f.split('-').reverse().join('/');

export function crear(K, R) {
  const db = K.db, nombre = (id) => db().hermanos[id]?.nombre ?? '', verDia = {};
  const gente = () => D.lista(db(), 'hermanos').filter((x) => P.esta(x) && x.sexo !== 'm').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  // Traer lo guardado en las herramientas anteriores: del mismo navegador o pegando el respaldo.
  async function traer(cual) {
    let hay = ''; try { hay = localStorage.getItem(I.CLAVES[cual]) ?? ''; } catch { /* sin acceso */ }
    const que = cual === 'dep' ? 'Departamentos' : 'Programa de Territorios';
    await ventana({ titulo: `Traer datos de ${que}`, ok: 'Traer', intro: `${hay ? 'Encontré datos guardados en este navegador y ya están puestos aquí abajo.' : `En este navegador no hay nada guardado. Abre ${que} donde lo usabas, copia el texto de "${cual === 'dep' ? 'Copia de seguridad' : 'Respaldo de datos'}" y pégalo aquí.`} Los hermanos con el mismo nombre se unen, y lo que ya pusiste en Encargo no se pisa.`,
      campos: [{ n: 'x', l: 'Respaldo', t: 'area', v: hay, req: 1 }],
      hacer: async (v) => { const [c, o] = I.leer(v.x), r = I.convertir(db(), c, o, A.nuevoId); K.soltar(); for (const [col, xs] of Object.entries(r)) await A.guardar(col, ...xs); tostada(`Listo: ${plural(r.hermanos?.length ?? 0, 'hermano', 'hermanos')}${r.asignados ? ` y ${plural(r.asignados.length, 'asignación', 'asignaciones')}` : ''}${r.predicacion ? ` y ${plural(r.predicacion.length, 'salida', 'salidas')}` : ''}.`); } });
  }
  const ausencia = (id) => ventana({ titulo: 'Anotar fechas que no puede', campos: [!id && { n: 'q', l: 'Hermano', t: 'select', op: gente().map((x) => [x.id, x.nombre]), req: 1 }, { n: 'desde', l: 'Desde', t: 'date', v: D.hoy(), req: 1 }, { n: 'hasta', l: 'Hasta', t: 'date', ayuda: 'Vacío si es un solo día.' }, { n: 'm', l: 'Motivo', t: 'select', op: ['Trabajo', 'Viaje', 'Familia', 'Estudios', 'Otro'].map((x) => [x, x]) }, { n: 'x', l: 'Nota' }],
    hacer: (v) => { const x = db().hermanos[id ?? v.q], hasta = v.hasta || v.desde; if (hasta < v.desde) throw new Error('La segunda fecha no puede ser antes de la primera.'); return A.guardar('hermanos', { ...x, ausencias: [...(x.ausencias ?? []), { id: A.nuevoId().slice(0, 8), desde: v.desde, hasta, x: [v.m, v.x].filter(Boolean).join('. ') }] }); } });
  function listaAusencias(desde, hasta) {
    const xs = gente().flatMap((x) => (x.ausencias ?? []).filter((a) => a.desde <= hasta && a.hasta >= desde).map((a) => [x, a])).sort((a, b) => a[1].desde.localeCompare(b[1].desde));
    return h('section', { class: 'ausencias' }, h('h2', null, 'Fechas que no pueden'), xs.length ? h('ul', { class: 'filas' }, xs.map(([x, a]) => h('li', null, h('span', { class: 'fila' }, h('span', null, h('b', null, x.nombre), h('small', null, `${a.desde === a.hasta ? fecha(a.desde) : `${fecha(a.desde)} al ${fecha(a.hasta)}`}${a.x ? `. ${a.x}` : ''}`))), boton('Quitar', () => A.guardar('hermanos', { ...db().hermanos[x.id], ausencias: db().hermanos[x.id].ausencias.filter((y) => y.id !== a.id) }))))) : h('p', { class: 'nada' }, 'Nadie tiene fechas anotadas en este mes.'), boton('Anotar fechas', () => ausencia(), '', 'mas'));
  }
  // Tabla de sí o no: hermanos por columnas.
  const matriz = (cols, tiene, poner, nota) => h('section', null, h('p', { class: 'nada' }, nota), h('div', { class: 'tablon matriz', tabindex: '0', role: 'region', 'aria-label': 'Quién puede' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Hermano'), cols.map(([, t]) => h('th', null, t)))), K.cuidar(h('tbody', null, gente().map((x) => h('tr', null, h('th', { scope: 'row' }, h('a', { href: `#p/${x.id}/asignaciones` }, x.nombre)), cols.map(([k, t]) => h('td', null, h('label', null, h('input', { type: 'checkbox', checked: tiene(x, k), 'aria-label': `${x.nombre}, ${t}`, onchange: (e) => K.callado(() => A.guardar('hermanos', poner(db().hermanos[x.id], k, e.target.checked))) }))))))))))
  );
  const pestanas = (base, xs, act) => h('nav', { class: 'pestanas', 'aria-label': 'Partes' }, xs.map(([k, t]) => h('a', { href: `#${base}/${k}`, 'aria-current': k === act ? 'page' : null }, t)));
  const meses = (mes, ruta) => h('div', { class: 'opcionesprog' }, h('a', { class: 'btn icono', href: `#${ruta(P.otroMes(mes, -1))}`, 'aria-label': 'Mes anterior' }, icono('atras')), h('b', null, mesLargo(mes)), h('a', { class: 'btn icono', href: `#${ruta(P.otroMes(mes, 1))}`, 'aria-label': 'Mes siguiente' }, icono('adelante')));
  const bajar = (hojas, tipo, n) => K.intentar(() => descargar(hojas(), tipo, n), tipo === 'pdf' ? 'PDF descargado' : 'Imagen descargada');

  function pantalla(area) {
    const [titulo, ruta, kv, encab] = CUAL[area], roles = P.AREAS[area];
    const ps = (x) => P.puestos(db(), x.l, x.r, area), v = (x, p) => nombre(P.quien(db(), x.l, p.id));
    const cols = () => { const c = P.ajustesR(db()); return roles.flatMap((k) => Array.from({ length: +c[k] }, (_, i) => [P.idTurno(k, i + 1), +c[k] > 1 ? `${P.ROLES[k][0]} ${i + 1}` : P.ROLES[k][0], k])); };
    const sinReunion = (x) => { const w = P.semana(db(), x.l); return w.motivo || P.SEMANA[w.tipo]; };
    async function llenar(mes, conservar) {
      const xs = P.reunionesDe(db(), mes).filter((x) => x.hay), viejos = conservar === null ? [] : D.lista(db(), 'asignados').filter((a) => (!conservar || a.auto) && xs.some((x) => x.l === a.lunes && ps(x).some((p) => p.id === a.puesto)));
      const copia = { ...db(), asignados: { ...db().asignados } }, nuevos = []; let sin = 0;
      for (const a of viejos) delete copia.asignados[a.id];
      for (const x of xs) { const y = P.repartir(copia, x.l, x.r, area); sin += y.sin; for (const a of y.nuevos) { copia.asignados[a.id] = a; nuevos.push(a); } }
      const ya = new Set(nuevos.map((a) => a.id)), sobran = viejos.filter((a) => !ya.has(a.id)).map((a) => ['asignados', a.id]);
      if (sobran.length) await A.borrar(sobran); if (nuevos.length) await A.guardar('asignados', ...nuevos);
      tostada(`${nuevos.length ? `${plural(nuevos.length, 'puesto lleno', 'puestos llenos')}.` : 'No había nada que llenar.'}${sin ? ` ${plural(sin, 'quedó vacío', 'quedaron vacíos')} porque nadie más puede ese día.` : ''}`, !nuevos.length && sin > 0,
        nuevos.length && [ 'Deshacer', async () => { const viejas = new Map(viejos.map((a) => [a.id, a])), quitar = nuevos.filter((a) => !viejas.has(a.id)).map((a) => ['asignados', a.id]); if (quitar.length) await A.borrar(quitar); if (viejos.length) await A.guardar('asignados', ...viejos); }]);
    }
    const rehacer = async (mes) => { await ventana({ titulo: 'Volver a repartir el mes', intro: `Reparte de nuevo ${mesLargo(mes)} completo.`, ok: 'Repartir de nuevo', campos: [{ n: 'c', l: 'Conservar lo que puse a mano', t: 'check', v: true }], hacer: (x) => { setTimeout(() => llenar(mes, x.c)); } }); };
    const marcarSin = (x) => ventana({ titulo: 'Marcar sin reunión', intro: `${dia(x.f)}. También se quita de los otros programas.`, campos: [{ n: 'm', l: 'Motivo', v: 'Asamblea', req: 1 }], hacer: (y) => { const w = P.semana(db(), x.l), otro = x.r === 'v' ? 'sinF' : 'sinV'; return A.guardar('semanas', { ...w, tipo: w.tipo === otro ? 'asamblea' : x.r === 'v' ? 'sinV' : 'sinF', motivo: y.m }); } });
    const volver = (x) => { const w = P.semana(db(), x.l); return A.guardar('semanas', { ...w, tipo: w.tipo === 'asamblea' ? (x.r === 'v' ? 'sinF' : 'sinV') : 'normal', motivo: w.tipo === 'asamblea' ? w.motivo : '' }); };
    const hojaMes = (mes) => { const cs = cols(), g = db().ajustes.general.congregacion; return [{ titulos: [g && (D.sinTildes(g).startsWith('congregacion') ? g : `Congregación ${g}`).toUpperCase(), encab].filter(Boolean), barra: mesLargo(mes), cabeza: ['Fecha', 'Día', ...cs.map(([, t]) => (area === 'av' ? `Encargado ${t}` : t))], anchos: [120, 110, ...cs.map(() => (area === 'av' ? 260 : 165))], verso: Sa.hojas(db())[kv],
      filas: P.reunionesDe(db(), mes).map((x) => ({ celdas: [barras(x.f), Sa.DIAS[Sa.diaDe(x.f)], ...cs.map(([id], i) => (x.hay ? nombre(P.quien(db(), x.l, `${x.r}.${id}`)) : i ? '' : `Sin reunión: ${sinReunion(x)}`))], gris: !x.hay })) }]; };
    const textoDia = (x) => [`*${titulo}*`, dia(x.f), '', ...roles.map((k) => [P.ROLES[k][0], ps(x).filter((p) => p.rol === k).map((p) => v(x, p)).filter(Boolean).join(' y ')]).filter(([k, t]) => t || +P.ajustesR(db())[k]).map(([k, t]) => `${k}: ${t || 'por asignar'}`)].join('\n');
    const verso = () => ventana({ titulo: 'Texto al pie', intro: 'Sale debajo de la tabla en la imagen y el PDF.', campos: [{ n: 'x', l: 'Texto', t: 'area', v: Sa.hojas(db())[kv] }], hacer: (y) => A.guardar('ajustes', { ...Sa.hojas(db()), [kv]: y.x }) });

    return (mes, tab) => {
      if (!/^\d{4}-\d\d$/.test(mes ?? '')) mes = D.hoy().slice(0, 7);
      if (!['dia', 'quien'].includes(tab)) tab = '';
      const xs = P.reunionesDe(db(), mes), cs = cols(), us = P.usos(db()), marcados = gente().some((x) => roles.some((k) => P.puede(x, k)));
      const base = [K.cabecera(titulo, h('details', { class: 'mostrar abajoder' }, h('summary', { class: 'btn' }, 'Más', icono('abajo')), h('div', { class: 'acciones', onclick: (e) => { e.currentTarget.parentElement.open = false; } }, boton('Volver a repartir', () => rehacer(mes)), boton('Texto al pie', verso), area === 'dep' && boton('Traer datos anteriores', () => traer('dep')))),
        boton('Imagen', () => bajar(() => hojaMes(mes), 'png', `${ruta}-${mes}`), '', 'bajar'), boton('PDF', () => bajar(() => hojaMes(mes), 'pdf', `${ruta}-${mes}`), '', 'bajar'), boton('Llenar el mes', () => llenar(mes, null), 'primario', 'varita')),
      pestanas(`${ruta}/${mes}`, [['', 'El mes'], ['dia', 'Por día'], ['quien', 'Quién puede']], tab), meses(mes, (m) => `${ruta}/${m}${tab ? `/${tab}` : ''}`)];
      if (!marcados && tab !== 'quien') return [...base, K.vacio('Todavía no hay nadie marcado para estos puestos.', h('a', { class: 'btn primario', href: `#${ruta}/${mes}/quien` }, 'Marcar quién puede'), area === 'dep' && boton('Traer datos anteriores', () => traer('dep')))];
      if (tab === 'quien') return [...base, matriz(roles.map((k) => [k, P.ROLES[k][0]]), (x, k) => P.puede(x, k), (x, k, si) => ({ ...x, asigna: { ...Object.fromEntries(Object.keys(P.ROLES).filter((q) => P.puede(x, q)).map((q) => [q, true])), [k]: si } }), 'Marca lo que cada uno puede hacer. Solo ellos entran en el reparto.'), listaAusencias(`${mes}-01`, `${mes}-31`)];
      if (tab === 'dia') {
        const x = xs.find((y) => y.f === verDia[area]) ?? xs.find((y) => y.f >= D.hoy()) ?? xs[0];
        return [...base, h('div', { class: 'diasmes', role: 'group', 'aria-label': 'Reunión' }, xs.map((y) => h('button', { type: 'button', class: 'btn', 'aria-pressed': String(y === x), onclick: () => { verDia[area] = y.f; K.pintar(); } }, h('small', null, Sa.DIAS[Sa.diaDe(y.f)].slice(0, 3)), h('b', null, String(+y.f.slice(8)))))),
          h('section', { class: `parteseccion ${area}` }, h('h3', null, dia(x.f)), x.hay ? [h('div', { class: 'casillas' }, ps(x).map((p) => R.casilla(x.l, p, us))), h('div', { class: 'herramientas' }, boton('Copiar para WhatsApp', () => R.copiar(textoDia(x), 'Copiado. Pégalo en el chat.')), boton('Marcar sin reunión', () => marcarSin(x), 'texto'))] : [h('p', { class: 'nada' }, `Sin reunión: ${sinReunion(x)}`), boton('Sí hay reunión', () => volver(x))])];
      }
      const cuenta = {}; for (const u of us) if (u.p.s === area && u.fecha.slice(0, 7) === mes) cuenta[u.hermano] = (cuenta[u.hermano] ?? 0) + 1;
      const rep = gente().filter((x) => cuenta[x.id] || roles.some((k) => P.puede(x, k))).map((x) => [x, cuenta[x.id] ?? 0]).sort((a, b) => b[1] - a[1]), max = Math.max(1, ...rep.map(([, n]) => n));
      return [...base, h('div', { class: 'tablon', tabindex: '0', role: 'region', 'aria-label': `${titulo}, ${mesLargo(mes)}` }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Fecha'), cs.map(([, t]) => h('th', null, t)))), h('tbody', null, xs.map((x) => {
        const th = h('th', { scope: 'row' }, h('a', { href: `#${ruta}/${mes}/dia`, onclick: () => { verDia[area] = x.f; } }, `${Sa.DIAS[Sa.diaDe(x.f)]} ${+x.f.slice(8)}`));
        if (!x.hay) return h('tr', { class: 'sin' }, th, h('td', { colspan: String(cs.length) }, `Sin reunión: ${sinReunion(x)}`));
        const mis = ps(x);
        return h('tr', { class: x.f < D.hoy() ? 'pasada' : '' }, th, cs.map(([id, t]) => { const p = mis.find((y) => y.id === `${x.r}.${id}`), q = P.quien(db(), x.l, p.id), av = q ? P.avisosDe(db(), us, x.l, p, q) : []; return h('td', { 'data-t': t }, h('button', { type: 'button', class: q ? '' : 'falta', 'aria-label': `${t}, ${fecha(x.f)}: ${nombre(q) || 'vacío'}`, onclick: () => R.elegirPersona(x.l, p) }, h('b', null, nombre(q) || 'Elegir', av.length > 0 && h('span', { class: 'ojo', title: av.join('. ') }, icono('aviso'))))); }));
      })))),
      h('section', { class: 'reparto' }, h('h2', null, 'Cuántas veces le toca a cada uno'), h('ul', null, rep.map(([x, n]) => h('li', null, h('span', null, x.nombre), h('meter', { min: '0', max: String(max), value: String(n), 'aria-label': x.nombre }), h('b', null, String(n))))))];
    };
  }
  return { departamentos: pantalla('dep'), av: pantalla('av'), traer, listaAusencias, matriz, pestanas, meses, bajar };
}
