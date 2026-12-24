// Pantallas de las reuniones: la semana, entre semana, fin de semana y la hoja para imprimir.
import * as A from './almacen.js';
import * as D from './datos.js';
import * as P from './programa.js';
import { h, icono, boton, soloIcono, tostada, campo, valores, ventana, confirmar, dialogo, fecha, dia, eldia, plural, rango, mesLargo } from './ui.js';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((d, i) => [String(i), d]);
const NOMBRE = { v: 'Entre semana', f: 'Fin de semana' }, RUTA = { v: 'vida', f: 'finde' };
const TITULO_S = { inicio: 'Apertura', ...P.SECCION, fin: 'Cierre', finde: 'Reunión pública', dep: 'Departamentos', av: 'Audio y video' };

const TODOS = [...P.AREAS.dep, ...P.AREAS.av];
export function crear(K) {
  const db = K.db, nombre = (id) => db().hermanos[id]?.nombre ?? '';
  const orador = (l) => nombre(P.quien(db(), l, 'f.orador')) || P.finde(db(), l).visitante;
  const valor = (l, p) => (p.id === 'f.orador' ? orador(l) : nombre(P.quien(db(), l, p.id) ?? (p.id === 'v.conclusion' ? P.quien(db(), l, 'v.presidente') : null)));
  const guardarA = (l, puesto, hermano) => { const id = `${l}|${puesto}`; return hermano ? A.guardar('asignados', { id, lunes: l, puesto, hermano }) : A.borrar([['asignados', id]]); };
  const copiar = (t, bien) => K.intentar(() => navigator.clipboard.writeText(t).catch(() => { throw new Error('El navegador no dejó copiar.'); }), bien);
  const hora = (l, r) => P.cuando(db(), l, r).hora;

  // ---- Elegir a una persona ----
  function elegirPersona(l, p) {
    const us = P.usos(db()), actual = P.quien(db(), l, p.id), ul = h('ul', { class: 'filas candidatos' }), o = { q: '', todos: false };
    const listar = () => {
      const cs = P.candidatos(db(), us, l, p, o.todos).filter((c) => K.coincide(o.q, c.x.nombre));
      ul.replaceChildren(...cs.map((c) => h('li', null, h('button', { type: 'button', class: 'fila', 'aria-current': c.x.id === actual ? 'true' : null, onclick: async () => { d.close(); if (c.cambia && c.x.id !== actual) { actual ? await A.guardar('asignados', { id: `${l}|${c.cambia.p.id}`, lunes: l, puesto: c.cambia.p.id, hermano: actual }) : await A.borrar([['asignados', `${l}|${c.cambia.p.id}`]]); } await guardarA(l, p.id, c.x.id); } },
        h('span', null, h('b', null, c.x.nombre), c.avisos.length > 0 && h('small', { class: 'ojo' }, icono('aviso'), c.avisos.join('. '))), h('span', { class: 'dato' }, c.ultima ? fecha(c.ultima) : 'Nunca')))));
      if (!cs.length) ul.append(h('li', { class: 'nada' }, o.q ? 'Nadie coincide con la búsqueda.' : 'Nadie está marcado para esto. Márcalo en su ficha, pestaña Asignaciones, o usa "Ver a todos".'));
    };
    const d = dialogo(p.parte ? p.parte.t : p.etiqueta, [h('p', null, `${p.parte ? `${p.etiqueta}, ` : ''}${eldia(P.fechaDe(db(), l, p.r))}. Arriba sale quien ${P.AREAS[p.s] ? 'menos veces ha servido este mes' : 'lleva más tiempo sin hacerlo'}.`),
      h('input', { type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar', oninput: (e) => { o.q = e.target.value; listar(); } }),
      h('p', { class: 'titulos' }, h('span', null, 'Nombre'), h('span', null, 'Última vez')), ul],
    [actual && boton(p.id === 'v.conclusion' ? 'Que las dé el presidente' : 'Dejar vacío', async () => { d.close(); await guardarA(l, p.id, null); }, 'texto peligro'), h('span', { class: 'sep' }), h('label', { class: 'check corto' }, h('input', { type: 'checkbox', onchange: (e) => { o.todos = e.target.checked; listar(); } }), 'Ver a todos'), boton('Cerrar', () => d.close())]);
    listar();
  }

  // ---- Orador y discurso ----
  function elegirOrador(l) {
    const f = P.finde(db(), l), us = P.usos(db()), p = P.puestos(db(), l, 'f').find((x) => x.id === 'f.orador'), local = P.quien(db(), l, 'f.orador'), ult = P.ultimoDiscurso(db(), l), F = P.fechaDe(db(), l, 'f');
    const cs = P.candidatos(db(), us, l, p), vis = D.lista(db(), 'visitantes').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    if (local && !cs.some((c) => c.x.id === local)) cs.unshift({ x: db().hermanos[local], avisos: [], ultima: null });
    const o = { de: f.visitante ? 'visita' : 'local', q: '' }, ul = h('ul', { class: 'filas candidatos temas' });
    const e = (n) => form.elements[n], sabe = () => { const x = o.de === 'local' ? db().hermanos[e('local').value] : vis.find((v) => D.sinTildes(v.nombre) === D.sinTildes(e('visitante').value)); return new Set(String(x?.discursos ?? '').split(/[\s,;]+/).filter(Boolean)); };
    const listar = () => {
      const s = sabe(), xs = D.lista(db(), 'discursos').filter((t) => K.coincide(o.q, t.numero, t.titulo)).sort((a, b) => s.has(b.numero) - s.has(a.numero) || a.numero - b.numero);
      ul.replaceChildren(...xs.map((t) => { const u = ult[t.numero], n = u ? Math.abs(D.dias(u, l)) : Infinity;
        return h('li', { class: n < 365 ? 'reciente' : n < 1095 ? 'medio' : '' }, h('button', { type: 'button', class: 'fila', 'aria-current': t.numero === e('numero').value ? 'true' : null, onclick: () => { e('numero').value = t.numero; e('titulo').value = t.titulo; listar(); } },
          h('b', { class: 'num' }, t.numero), h('span', null, h('b', null, t.titulo), s.has(t.numero) && h('small', null, 'Lo tiene preparado')), h('span', { class: 'dato' }, u ? fecha(P.fechaDe(db(), u, 'f')) : 'Nunca'))); }));
      if (!xs.length) ul.append(h('li', { class: 'nada' }, o.q ? 'Ningún discurso coincide.' : 'Todavía no hay lista de discursos. Escribe el número y el título aquí abajo, o pega la lista completa en Ajustes.'));
    };
    const bloqueL = h('div', null, campo({ n: 'local', l: 'Hermano', t: 'select', v: local ?? '', op: [['', 'Elige quién'], ...cs.map((c) => [c.x.id, [c.x.nombre, c.ultima ? `último: ${fecha(c.ultima)}` : 'nunca', ...c.avisos].join(', ')])], ayuda: cs.length ? null : 'Nadie está marcado para dar discursos. Márcalo en su ficha.' }));
    const bloqueV = h('div', null, campo({ n: 'visitante', l: 'Nombre del visitante', v: f.visitante, lista: vis.map((v) => v.nombre), ayuda: 'Si ya vino antes, escoge su nombre y se llena lo demás.' }), campo({ n: 'congregacion', l: 'Congregación', v: f.congregacion, lista: [...new Set(vis.map((v) => v.congregacion).filter(Boolean))] }), campo({ n: 'telefono', l: 'Teléfono', t: 'tel', v: vis.find((v) => v.nombre === f.visitante)?.telefono }), campo({ n: 'puede', l: 'Discursos que tiene', v: vis.find((v) => v.nombre === f.visitante)?.discursos, ej: '12, 64, 126' }));
    const cual = () => { bloqueL.hidden = o.de !== 'local'; bloqueV.hidden = o.de === 'local'; ops.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === o.de)); };
    const ops = h('div', { class: 'opciones', role: 'group', 'aria-label': 'De dónde es el orador' }, [['local', 'De la congregación'], ['visita', 'Visitante']].map(([v, t]) => h('button', { type: 'button', 'data-v': v, onclick: () => { o.de = v; cual(); listar(); } }, t)));
    const form = h('form', { id: 'forador', onsubmit: async (ev) => {
      ev.preventDefault(); const v = valores(form), esL = o.de === 'local', titulo = v.titulo || db().discursos[`n${+v.numero}`]?.titulo || '';
      d.close();
      await A.guardar('finde', { ...P.finde(db(), l), visitante: esL ? '' : v.visitante, congregacion: esL ? '' : v.congregacion, numero: v.numero, titulo, cancion: v.cancion, confirmado: v.confirmado });
      if ((esL ? v.local : '') !== (local ?? '')) await guardarA(l, 'f.orador', esL ? v.local : null);
      if (v.numero && titulo && !db().discursos[`n${+v.numero}`]?.titulo) await A.guardar('discursos', { id: `n${+v.numero}`, numero: String(+v.numero), titulo });
      if (!esL && v.visitante) { const x = vis.find((y) => D.sinTildes(y.nombre) === D.sinTildes(v.visitante)); await A.guardar('visitantes', { ...x, id: x?.id ?? A.nuevoId(), nombre: v.visitante, congregacion: v.congregacion, telefono: v.telefono, discursos: v.puede }); }
    } }, ops, bloqueL, bloqueV, h('h3', null, 'Discurso'), h('input', { type: 'search', placeholder: 'Buscar por número o título', 'aria-label': 'Buscar discurso', oninput: (ev) => { o.q = ev.target.value; listar(); }, onkeydown: (ev) => ev.key === 'Enter' && ev.preventDefault() }),
    h('p', { class: 'titulos' }, h('span', null, 'En rojo, los que se dieron hace menos de un año'), h('span', null, 'Última vez')), ul,
    h('div', { class: 'dos corta' }, campo({ n: 'numero', l: 'Número', t: 'number', min: 1, max: 999, v: f.numero }), campo({ n: 'titulo', l: 'Título', v: f.titulo })), campo({ n: 'cancion', l: 'Canción', t: 'number', min: 1, max: 999, v: f.cancion }), campo({ n: 'confirmado', l: 'Ya confirmó', t: 'check', v: f.confirmado }));
    const d = dialogo(`Discurso del ${eldia(F)}`, form, [h('span', { class: 'sep' }), boton('Cancelar', () => d.close()), h('button', { class: 'btn primario', form: 'forador' }, 'Guardar')]);
    e('visitante').addEventListener('change', () => { const v = vis.find((x) => D.sinTildes(x.nombre) === D.sinTildes(e('visitante').value)); if (v) { e('congregacion').value = v.congregacion ?? ''; e('telefono').value = v.telefono ?? ''; e('puede').value = v.discursos ?? ''; } listar(); });
    e('local').addEventListener('change', listar);
    cual(); listar();
  }
  const tocar = (l, p) => (p.id === 'f.orador' ? elegirOrador(l) : elegirPersona(l, p));

  // ---- Piezas ----
  function casilla(l, p, us) {
    const v = valor(l, p), id = P.quien(db(), l, p.id), av = id ? P.avisosDe(db(), us, l, p, id) : [], f = p.id === 'f.orador' && P.finde(db(), l);
    return h('button', { type: 'button', class: `casilla ${v ? '' : p.opcional ? 'libre' : 'falta'}`, onclick: () => tocar(l, p) }, h('small', null, p.etiqueta), h('b', null, v || (p.id === 'v.conclusion' ? 'El presidente' : p.opcional ? 'Opcional' : 'Elegir')),
      f && f.visitante && h('small', null, f.congregacion), av.length > 0 && h('small', { class: 'ojo' }, icono('aviso'), av.join('. ')));
  }
  const quitarParte = async (l, x) => { const w = P.semana(db(), l); await A.guardar('semanas', { ...w, partes: w.partes.filter((y) => y.id !== x.id) }); await A.borrar(D.lista(db(), 'asignados').filter((a) => a.lunes === l && a.puesto.startsWith(`v.${x.id}.`)).map((a) => ['asignados', a.id])); };
  const cambiarParte = (l, x) => {
    const suyas = P.semana(db(), l).partes.filter((y) => y.s === x.s), n0 = P.semana(db(), l).partes.indexOf(suyas[0]) + 1;
    return ventana({
      titulo: P.titulo(x), campos: [{ n: 'k', l: 'Quién la presenta', t: 'select', v: x.k, op: P.CLASES[x.s] }, { n: 'pos', l: 'Número que lleva', t: 'select', v: String(suyas.findIndex((y) => y.id === x.id)), op: suyas.map((_, i) => [String(i), String(n0 + i)]) }],
      extra: { texto: 'Quitar esta parte', hacer: () => quitarParte(l, x) },
      hacer: (v) => { const w = P.semana(db(), l), otras = w.partes.filter((y) => y.s === x.s && y.id !== x.id); otras.splice(+v.pos, 0, { ...w.partes.find((y) => y.id === x.id), k: v.k }); return A.guardar('semanas', { ...w, partes: Object.keys(P.SECCION).flatMap((s) => (s === x.s ? otras : w.partes.filter((y) => y.s === s))) }); },
    });
  };
  async function agregarParte(l, s) { // en Nuestra vida cristiana entra antes del estudio bíblico, que siempre queda de último
    const w = P.semana(db(), l), x = { id: A.nuevoId().slice(0, 8), s, t: '', ...(s === 'vida' ? { m: 5, k: 'parte' } : { m: 3, k: 'demo' }) }, est = s === 'vida' ? w.partes.findIndex((y) => y.k === 'estudio') : -1, i = est >= 0 ? est : w.partes.findLastIndex((y) => y.s === s) + 1 || w.partes.length;
    K.soltar(); await A.guardar('semanas', { ...w, partes: w.partes.toSpliced(i, 0, x) }); document.getElementById(`parte-${x.id}`)?.focus();
  }
  // Renglones que se escriben o se pegan ahí mismo y se guardan solos.
  const callarSemana = (l, f) => K.callado(() => A.guardar('semanas', { ...P.semana(db(), l), ...f(P.semana(db(), l)) }));
  const renglon = (etiqueta, v, ej, guardar, id) => { const e = h('textarea', { id, rows: '1', class: 'renglon', 'aria-label': etiqueta, placeholder: ej, value: v, onkeydown: (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); e.blur(); } }, onchange: () => { e.value = guardar(e.value); } }); return e; };
  const cancion = (l, i, t) => h('label', { class: 'cancion' }, h('span', null, t), renglon(t, P.semana(db(), l).canciones[i], 'Número y título', (x) => { const c = P.conTitulo(db(), P.leerCancion(x)); callarSemana(l, (w) => ({ canciones: w.canciones.map((y, j) => (j === i ? c : y)) })); return c; }));
  function temaParte(l, x, n) {
    const min = h('input', { type: 'number', min: '1', max: '60', value: String(x.m), 'aria-label': `Minutos de la parte ${n}`, onchange: () => poner({ m: Math.max(1, +min.value || 1) }) });
    const poner = (v) => callarSemana(l, (w) => ({ partes: w.partes.map((y) => (y.id === x.id ? { ...y, ...v } : y)) }));
    return h('div', { class: 'temaparte' }, h('b', null, `${n}.`), renglon(`Tema de la parte ${n}`, x.t, { tesoros: 'Título del discurso', demo: 'Título de la asignación', discursoE: 'Título de la asignación' }[x.k] ?? 'Título de la parte', (y) => { const r = P.leerTema(y); if (r.m) min.value = r.m; poner({ t: r.t, ...(r.m ? { m: r.m } : {}) }); return r.t; }, `parte-${x.id}`), h('label', { class: 'min' }, min, 'min'), x.s !== 'tesoros' && soloIcono('lapiz', `Opciones de la parte ${n}`, () => cambiarParte(l, P.semana(db(), l).partes.find((y) => y.id === x.id))));
  }
  const otroDia = (l, r) => { const R = r.toUpperCase(), c = P.cuando(db(), l, r), w = P.semana(db(), l); return ventana({ titulo: 'Otro día solo esta semana', intro: `Para la semana del ${rango(l)}. Las demás semanas no cambian.`, campos: [{ n: 'd', l: 'Día', t: 'select', v: String(c.dia), op: DIAS }, { n: 'h', l: 'Hora', t: 'time', v: c.hora, req: 1 }], extra: c.suelto && { texto: 'Volver al día normal', hacer: () => { const { [`dia${R}`]: _, [`hora${R}`]: __, ...y } = w; return A.guardar('semanas', y); } }, hacer: (v) => A.guardar('semanas', { ...w, [`dia${R}`]: +v.d, [`hora${R}`]: v.h }) }); };
  const pegar = (l) => ventana({
    titulo: 'Pegar el programa', intro: `Abre en jw.org o en la Biblioteca en línea la Guía de actividades de la semana del ${rango(l)}, copia toda la página y pégala aquí. Se llenan los títulos, los minutos y las canciones.`, ok: 'Leer y poner',
    campos: [{ n: 'x', l: 'Texto de la semana', t: 'area', req: 1 }],
    hacer: async (v) => { const r = P.leerPrograma(v.x); await A.guardar('semanas', { ...P.semana(db(), l), ...r }); tostada(`Listo: ${plural(r.partes.length, 'parte', 'partes')}. Revisa que cada una esté bien.`); },
  });
  async function llenar(ls, r) {
    const antes = [], todos = []; let sin = 0;
    // Una semana a la vez, contando lo que se acaba de repartir en la anterior.
    const copia = { ...db(), asignados: { ...db().asignados } };
    for (const l of ls) { const x = P.repartir(copia, l, r); sin += x.sin; for (const a of x.nuevos) { copia.asignados[a.id] = a; todos.push(a); antes.push(['asignados', a.id]); } }
    if (todos.length) await A.guardar('asignados', ...todos);
    const falta = sin ? ` ${plural(sin, 'quedó vacío', 'quedaron vacíos')} porque no hay a quién poner.` : '';
    tostada(todos.length ? `${plural(todos.length, 'asignación puesta', 'asignaciones puestas')}.${falta}` : falta.trim() || 'No había nada vacío.', !todos.length && sin > 0, todos.length && ['Deshacer', () => A.borrar(antes)]);
  }
  const vaciar = async (l, r) => {
    const xs = D.lista(db(), 'asignados').filter((a) => a.lunes === l && a.puesto[0] === r && !a.puesto.startsWith(`${r}.t.`));
    if (xs.length && await confirmar('Vaciar esta reunión', `Se quitan ${plural(xs.length, 'asignación', 'asignaciones')} del ${eldia(P.fechaDe(db(), l, r))}. Las partes y los títulos se quedan.`, 'Vaciar')) await A.borrar(xs.map((a) => ['asignados', a.id]));
  };
  const opcionesLlenar = (l, r) => ventana({ titulo: 'Repartir lo que falta', intro: 'Pone en cada espacio vacío a quien lleva más tiempo sin hacerlo. Respeta lo que ya está puesto, las ausencias y lo que cada uno puede hacer. Después puedes cambiar lo que quieras.', ok: 'Repartir', campos: [{ n: 'n', l: 'Cuánto', t: 'select', op: [['1', 'Solo esta semana'], ['4', 'Esta y las 3 siguientes'], ['8', 'Esta y las 7 siguientes']] }], hacer: (v) => { const n = +v.n; setTimeout(() => llenar(Array.from({ length: n }, (_, i) => D.sumar(l, 7 * i)), r)); } });

  // ---- Avance de una semana ----
  function estado(l, r) {
    const w = P.semana(db(), l), ps = P.puestos(db(), l, r).filter((p) => !p.opcional), n = ps.filter((p) => P.lleno(db(), l, p)).length;
    return P.hayReunion(w.tipo, r) ? { n, de: ps.length, clase: n === ps.length ? 'lista' : n ? 'media' : 'vacia', texto: n === ps.length ? 'Completa' : n ? `Faltan ${ps.length - n}` : 'Sin empezar' } : { n: 0, de: 0, clase: 'no', texto: 'Sin reunión' };
  }
  function listaSemanas(l, r) {
    const hoyL = P.lunesDe(D.hoy()), desde = l < D.sumar(hoyL, -28) ? l : D.sumar(hoyL, -28), hasta = l > D.sumar(hoyL, 140) ? l : D.sumar(hoyL, 140), meses = {};
    for (let x = desde; x <= hasta; x = D.sumar(x, 7)) (meses[P.fechaDe(db(), x, r).slice(0, 7)] ??= []).push(x);
    const abre = P.fechaDe(db(), l, r).slice(0, 7), ya = hoyL.slice(0, 7);
    return h('div', { class: 'semanas' }, Object.entries(meses).map(([m, xs]) => h('details', { open: m === abre || m === ya || m === P.otroMes(ya, 1) }, h('summary', null, h('b', null, mesLargo(m)), icono('abajo')),
      h('ul', null, xs.map((x) => { const e = estado(x, r); return h('li', null, h('a', { href: `#${RUTA[r]}/${x}`, 'aria-current': x === l ? 'page' : null }, h('span', null, rango(x, true), x === hoyL && h('small', null, 'Esta semana')), h('span', { class: `avancito ${e.clase}` }, e.texto))); })))));
  }
  const pasos = (l, ruta) => h('div', { class: 'pasos' }, h('a', { class: 'btn icono', href: `#${ruta}/${D.sumar(l, -7)}`, 'aria-label': 'Semana anterior' }, icono('atras')), h('h2', null, rango(l)), h('a', { class: 'btn icono', href: `#${ruta}/${D.sumar(l, 7)}`, 'aria-label': 'Semana siguiente' }, icono('adelante')));
  const tipoSemana = (l) => { const s = h('select', { 'aria-label': 'Tipo de semana', onchange: (e) => A.guardar('semanas', { ...P.semana(db(), l), tipo: e.target.value }) }, Object.entries(P.SEMANA).map(([v, t]) => h('option', { value: v }, t))); s.value = P.semana(db(), l).tipo; return s; };
  const mas = (...xs) => h('details', { class: 'mostrar abajoder' }, h('summary', { class: 'btn' }, 'Más', icono('abajo')), h('div', { class: 'acciones', onclick: (e) => { e.currentTarget.parentElement.open = false; } }, xs.filter(Boolean)));

  function cuerpo(l, r) {
    const ps = P.puestos(db(), l, r), w = P.semana(db(), l), us = P.usos(db()), f = P.finde(db(), l);
    if (!ps.length) return K.vacio(`${P.SEMANA[w.tipo]}. No hay nada que asignar.`);
    const seccion = (s, ...x) => h('section', { class: `parteseccion ${s}` }, h('h3', null, TITULO_S[s]), x), de = (s) => ps.filter((p) => p.s === s);
    const suelta = (s) => de(s).length > 0 && seccion(s, h('div', { class: 'casillas' }, de(s).map((p) => casilla(l, p, us))));
    if (r === 'f') return [seccion('finde', h('button', { type: 'button', class: 'tema', onclick: () => (w.tipo === 'visita' ? temaVisita(l) : elegirOrador(l)) }, h('b', null, f.titulo ? `${f.numero ? `${f.numero}. ` : ''}${f.titulo}` : 'Elegir el discurso'), h('small', null, [w.tipo === 'visita' && 'Lo da el superintendente de circuito', f.cancion && `Canción ${f.cancion}`, orador(l) && w.tipo !== 'visita' && (f.confirmado ? 'Orador confirmado' : 'Orador sin confirmar')].filter(Boolean).join(', '))),
      h('div', { class: 'casillas' }, de('finde').map((p) => casilla(l, p, us))))];
    return [seccion('inicio', h('div', { class: 'renglones' }, h('label', { class: 'cancion' }, h('span', null, 'Lectura de la semana'), renglon('Lectura de la semana', w.lectura, 'Libro y capítulos', (x) => { const t = x.replace(/\s+/g, ' ').trim(); callarSemana(l, () => ({ lectura: t })); return t; })), cancion(l, 0, 'Canción inicial')), h('div', { class: 'casillas' }, de('inicio').map((p) => casilla(l, p, us)))), ...Object.keys(P.SECCION).map((s) => seccion(s, s === 'vida' && cancion(l, 1, 'Canción'), w.partes.filter((x) => x.s === s).map((x) => {
      const suyas = ps.filter((p) => p.parte?.id === x.id), B = suyas.filter((p) => p.sala);
      return h('div', { class: 'parte' }, temaParte(l, x, w.partes.indexOf(x) + 1),
        suyas.length ? [h('div', { class: 'casillas' }, suyas.filter((p) => !p.sala).map((p) => casilla(l, p, us))), B.length > 0 && h('div', { class: 'casillas salab' }, h('small', null, 'Sala auxiliar'), B.map((p) => casilla(l, p, us)))] : h('p', { class: 'nada' }, 'Discurso de servicio del superintendente de circuito (30 min)'));
    }), s !== 'tesoros' && boton('Agregar parte', () => agregarParte(l, s), 'texto', 'mas'))), seccion('fin', cancion(l, 2, 'Canción final'), h('div', { class: 'casillas' }, de('fin').map((p) => casilla(l, p, us))))];
  }
  const temaVisita = (l) => { const f = P.finde(db(), l); return ventana({ titulo: 'Discurso del superintendente', campos: [{ n: 'titulo', l: 'Título', v: f.titulo }, { n: 'cancion', l: 'Canción', t: 'number', v: f.cancion, min: 1, max: 999 }], hacer: (v) => A.guardar('finde', { ...f, ...v, numero: '' }) }); };

  function editor(l, r) {
    const e = estado(l, r), w = P.semana(db(), l), mes = P.fechaDe(db(), l, r).slice(0, 7);
    return [K.cabecera(NOMBRE[r], r === 'f' && h('a', { class: 'btn', href: '#finde' }, 'Ver la tabla'), h('a', { class: 'btn', href: `#hoja/${r}/${mes}` }, icono('imprimir'), 'Imprimir')),
      h('div', { class: 'reunion' }, listaSemanas(l, r), h('div', { class: 'editor' },
        h('div', { class: 'encabezado' }, pasos(l, RUTA[r]), h('p', null, h('b', null, `${dia(P.fechaDe(db(), l, r))}, ${hora(l, r)}`), h('span', { class: `avancito ${e.clase}` }, e.texto)),
          h('div', { class: 'herramientas' }, e.de > 0 && boton('Repartir lo que falta', () => opcionesLlenar(l, r), 'primario', 'varita'), r === 'v' && e.de > 0 && boton('Pegar programa', () => pegar(l), '', 'pegar'), tipoSemana(l),
            e.de > 0 && mas(boton('Copiar para WhatsApp', () => copiar(texto(l, r), 'Programa copiado. Pégalo en el chat.')), boton('Otro día solo esta semana', () => otroDia(l, r)), boton('Vaciar asignaciones', () => vaciar(l, r), 'peligro texto')))),
        r === 'v' ? K.cuidar(h('div', { class: 'editor' }, cuerpo(l, r))) : cuerpo(l, r)))];
  }

  // ---- Textos para compartir ----
  function lineas(l, r, turnos) { // [sección, [[parte, personas]]]
    const ps = P.puestos(db(), l, r), w = P.semana(db(), l), f = P.finde(db(), l), v = (p) => valor(l, p) || '', out = [], una = (s) => ps.filter((p) => p.s === s).map((p) => [p.etiqueta, v(p)]).filter(([, x]) => x);
    if (r === 'f') out.push(['finde', [...(f.titulo ? [[f.numero ? `Discurso ${f.numero}` : 'Discurso', f.titulo]] : []), ...ps.filter((p) => p.s === 'finde').map((p) => [p.etiqueta, `${v(p)}${p.id === 'f.orador' && f.congregacion ? ` (${f.congregacion})` : ''}`]).filter(([, x]) => x)]]);
    else {
      const can = (i) => (w.canciones[i] ? [[`Canción ${w.canciones[i]}`, null]] : []);
      out.push(['inicio', [...can(0), ...una('inicio')]]);
      for (const s of Object.keys(P.SECCION)) out.push([s, [...(s === 'vida' ? can(1) : []), ...w.partes.filter((x) => x.s === s).map((x) => {
        const de = (b) => ps.filter((p) => p.parte?.id === x.id && !!p.sala === b).map(v).filter(Boolean).join(' / '), B = de(true);
        return [`${w.partes.indexOf(x) + 1}. ${P.titulo(x)} (${x.m} min)`, w.tipo === 'visita' && x.k === 'estudio' ? 'Superintendente de circuito' : de(false) + (B ? `. Sala auxiliar: ${B}` : '')];
      })]]);
      const fin = una('fin'), k = fin.findIndex(([t]) => t.startsWith('Oración')); out.push(['fin', [...fin.slice(0, k < 0 ? fin.length : k), ...can(2), ...(k < 0 ? [] : fin.slice(k))]]);
    }
    if (turnos) for (const s in P.AREAS) out.push([s, Object.entries(P.puestos(db(), l, r, s).reduce((g, p) => { if (v(p)) (g[P.ROLES[p.rol][0]] ??= []).push(v(p)); return g; }, {})).map(([k, xs]) => [k, xs.join(', ')])]);
    return out.filter(([, xs]) => xs.length);
  }
  const texto = (l, r) => [`*Reunión ${r === 'v' ? 'de entre semana' : 'del fin de semana'}*`, `${dia(P.fechaDe(db(), l, r))}, ${hora(l, r)}`, ...(r === 'v' && P.semana(db(), l).lectura ? [P.semana(db(), l).lectura] : []), ...lineas(l, r).flatMap(([s, xs]) => ['', `*${TITULO_S[s]}*`, ...xs.map(([a, b]) => (b === null ? a : `${a}: ${b || 'por asignar'}`))])].join('\n');
  const aviso = (u) => `Hola, ${nombre(u.hermano).split(' ')[0]}. Tienes esta asignación el ${eldia(u.fecha)} a las ${hora(u.lunes, u.p.r)}: ${u.p.parte ? `${u.p.parte.t} (${u.p.parte.m} min), como ${u.p.etiqueta.toLowerCase()}${u.p.sala ? ', en la sala auxiliar' : ''}` : u.p.etiqueta.toLowerCase()}${u.p.par && P.quien(db(), u.lunes, u.p.par) ? `, con ${nombre(P.quien(db(), u.lunes, u.p.par))}` : ''}. ¿Me confirmas si puedes? Gracias.`;

  // ---- Pantallas ----
  const valido = (l) => (/^\d{4}-\d\d-\d\d$/.test(l ?? '') ? P.lunesDe(l) : P.lunesDe(D.hoy()));
  function admin(id) {
    const l = valido(id), us = P.usos(db()).filter((u) => u.lunes === l);
    const reunion = (r) => { const e = estado(l, r); return h('section', { class: 'resumen' }, h('header', null, h('div', null, h('h2', null, NOMBRE[r]), h('p', null, `${dia(P.fechaDe(db(), l, r))}, ${hora(l, r)}`)), h('span', { class: 'sep' }), h('span', { class: `avancito ${e.clase}` }, e.texto)),
      e.de ? lineas(l, r, true).map(([s, xs]) => h('div', { class: `parteseccion ${s}` }, h('h3', null, TITULO_S[s]), h('dl', null, xs.map(([a, b]) => (b === null ? h('dt', { class: 'solo' }, a) : [h('dt', null, a), h('dd', { class: b ? '' : 'falta' }, b || 'Por asignar')]))))) : h('p', { class: 'nada' }, P.SEMANA[P.semana(db(), l).tipo]),
      e.de > 0 && h('div', { class: 'botones' }, h('a', { class: 'btn primario', href: `#${RUTA[r]}/${l}` }, icono('lapiz'), 'Editar'), boton('Copiar para WhatsApp', () => copiar(texto(l, r), 'Programa copiado. Pégalo en el chat.')))); };
    const porAvisar = Object.values(us.reduce((g, u) => { (g[u.hermano] ??= []).push(u); return g; }, {})).sort((a, b) => nombre(a[0].hermano).localeCompare(nombre(b[0].hermano), 'es'));
    return [K.cabecera('Administración', l !== P.lunesDe(D.hoy()) && h('a', { class: 'btn', href: '#admin' }, 'Ir a esta semana')), pasos(l, 'admin'), h('div', { class: 'dosreuniones' }, reunion('v'), reunion('f')),
      porAvisar.length > 0 && h('section', { class: 'avisar' }, h('h2', null, 'Avisar a cada uno'), h('p', { class: 'nada' }, 'Copia el mensaje ya escrito y pégalo en su chat.'), h('ul', { class: 'filas' }, porAvisar.map((g) => h('li', null, h('a', { href: `#p/${g[0].hermano}/historial` }, h('span', null, h('b', null, nombre(g[0].hermano)), h('small', null, g.map((u) => u.p.parte?.t ?? u.p.etiqueta).join(', ')))), boton('Copiar aviso', () => copiar(g.map(aviso).join('\n\n'), 'Aviso copiado.'))))))];
  }
  const vida = (id) => editor(valido(id), 'v');
  function finde(id) {
    if (id) return editor(valido(id), 'f');
    const hoyL = P.lunesDe(D.hoy()), ls = Array.from({ length: 26 }, (_, i) => D.sumar(hoyL, 7 * (i - 4))), us = P.usos(db()), cols = [['f.orador', 'Orador y discurso'], ['f.presidente', 'Presidente'], ['f.lector', 'Lector'], ['f.oracion', 'Oración final'], ['f.hospitalidad', 'Hospitalidad']];
    return [K.cabecera('Fin de semana', h('a', { class: 'btn', href: `#hoja/f/${D.hoy().slice(0, 7)}` }, icono('imprimir'), 'Imprimir'), boton('Repartir lo que falta', () => opcionesLlenar(hoyL, 'f'), 'primario', 'varita')),
      h('div', { class: 'tablon', tabindex: '0', role: 'region', 'aria-label': 'Reuniones del fin de semana' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Fecha'), cols.map(([, t]) => h('th', null, t)))),
        h('tbody', null, ls.map((l) => {
          const ps = P.puestos(db(), l, 'f'), f = P.finde(db(), l), w = P.semana(db(), l), F = P.fechaDe(db(), l, 'f'), cuando = h('th', { scope: 'row' }, h('a', { href: `#finde/${l}` }, fecha(F)), l === hoyL && h('small', null, 'Esta semana'));
          if (!ps.length) return h('tr', { class: 'sin' }, cuando, h('td', { colspan: '5' }, P.SEMANA[w.tipo]));
          return h('tr', { class: F < D.hoy() ? 'pasada' : l === hoyL ? 'ahora' : '' }, cuando, cols.map(([k, t]) => {
            const p = ps.find((x) => x.id === k);
            if (!p) return h('td', { 'data-t': t }, h('button', { type: 'button', onclick: () => temaVisita(l) }, h('b', null, 'Superintendente de circuito'), h('small', null, f.titulo || 'Poner el título')));
            const v = valor(l, p), id = P.quien(db(), l, k), av = id ? P.avisosDe(db(), us, l, p, id) : [];
            return h('td', { 'data-t': t }, h('button', { type: 'button', class: v ? '' : p.opcional ? 'nadaqui' : 'falta', 'aria-label': `${t}, ${fecha(F)}: ${v || 'vacío'}`, onclick: () => tocar(l, p) }, h('b', null, v || (p.opcional ? '' : 'Elegir'), av.length > 0 && h('span', { class: 'ojo', title: av.join('. ') }, icono('aviso'))),
              k === 'f.orador' && (f.titulo || f.congregacion) && h('small', null, [f.congregacion, f.titulo && `${f.numero ? `${f.numero}. ` : ''}${f.titulo}`].filter(Boolean).join(', '))));
          }));
        })))), h('p', { class: 'nada' }, 'Los acomodadores, micrófonos y demás están en Departamentos; el sonido, en Audio y video.')];
  }
  function hoja(r, mes) {
    if (!NOMBRE[r]) r = 'v'; if (!/^\d{4}-\d\d$/.test(mes ?? '')) mes = D.hoy().slice(0, 7);
    const ls = []; for (let l = D.sumar(P.lunesDe(`${mes}-01`), -7); l.slice(0, 7) <= mes; l = D.sumar(l, 7)) if (P.fechaDe(db(), l, r).slice(0, 7) === mes) ls.push(l);
    const cong = db().ajustes.general.congregacion;
    return [h('style', null, '@page { size: letter portrait; margin: 12mm; }'), h('div', { class: 'cabeza' }, h('a', { class: 'btn icono', href: `#${RUTA[r]}`, 'aria-label': 'Volver' }, icono('atras')), h('h1', null, `Imprimir ${NOMBRE[r].toLowerCase()}`), h('span', { class: 'sep' }), boton('Imprimir o guardar PDF', () => print(), 'primario', 'imprimir')),
      h('div', { class: 'opcionesprog' }, h('a', { class: 'btn icono', href: `#hoja/${r}/${P.otroMes(mes, -1)}`, 'aria-label': 'Mes anterior' }, icono('atras')), h('b', null, mesLargo(mes)), h('a', { class: 'btn icono', href: `#hoja/${r}/${P.otroMes(mes, 1)}`, 'aria-label': 'Mes siguiente' }, icono('adelante'))),
      h('div', { class: 'marcohoja' }, h('div', { class: 'programa' }, h('header', null, h('h2', null, `Reunión ${r === 'v' ? 'Vida y Ministerio Cristianos' : 'del fin de semana'}`), h('p', null, [cong, mesLargo(mes)].filter(Boolean).join(', '))),
        ls.map((l) => { const w = P.semana(db(), l); return h('article', null, h('h3', null, h('span', null, dia(P.fechaDe(db(), l, r))), r === 'v' && w.lectura && h('span', null, w.lectura)), P.hayReunion(w.tipo, r) ? h('div', { class: r === 'v' ? 'columnas' : '' }, lineas(l, r).map(([s, xs]) => h('div', { class: `parteseccion ${s}` }, h('h4', null, TITULO_S[s]), h('dl', null, xs.map(([a, b]) => (b === null ? h('dt', { class: 'solo' }, a) : [h('dt', null, a), h('dd', null, b)])))))) : h('p', null, P.SEMANA[w.tipo])); })))];
  }

  // ---- Aviso en el panel y ajustes ----
  function enPanel() {
    if (!D.lista(db(), 'hermanos').some((p) => p.asigna) && !D.lista(db(), 'asignados').length) return null;
    const l = P.lunesDe(D.hoy()), xs = [0, 7, 14].flatMap((n) => ['v', 'f'].map((r) => ({ l: D.sumar(l, n), r }))).map((x) => ({ ...x, f: P.fechaDe(db(), x.l, x.r), e: estado(x.l, x.r) })).filter((x) => x.f >= D.hoy() && x.e.de).slice(0, 4);
    return h('section', null, h('h2', null, 'Próximas reuniones'), h('ul', { class: 'filas' }, xs.map((x) => h('li', null, h('a', { href: `#${RUTA[x.r]}/${x.l}` }, h('span', null, h('b', null, dia(x.f)), h('small', null, NOMBRE[x.r])), h('span', { class: `avancito ${x.e.clase}` }, x.e.texto))))));
  }
  function enAjustes(bloque) {
    const c = P.ajustesR(db()), hs = P.horarios(db()), l0 = P.lunesDe(D.hoy()), actual = hs.filter((x) => x.desde <= l0).at(-1), g = (cambios) => A.guardar('ajustes', { ...P.ajustesR(db()), cambios });
    const decir = (x) => `${DIAS[x.diaV][1]} a las ${x.horaV} y ${DIAS[x.diaF][1].toLowerCase()} a las ${x.horaF}`;
    const formDias = (x, nuevo) => ventana({
      titulo: nuevo ? 'Programar cambio de días' : 'Días de reunión', intro: nuevo ? 'Todo lo que sigue desde esa fecha pasa al día nuevo, con los oradores incluidos. Lo anterior no se toca.' : 'Corrige este horario. Si las reuniones van a cambiar más adelante, mejor usa "Programar cambio".',
      campos: [(nuevo || x.desde) && { n: 'desde', l: 'A partir de', t: 'date', v: nuevo ? `${+D.hoy().slice(0, 4) + 1}-01-01` : x.desde, req: 1, ayuda: 'Cuenta desde el lunes de esa semana.' }, { n: 'diaV', l: 'Reunión de entre semana', t: 'select', v: String(x.diaV), op: DIAS.slice(0, 5) }, { n: 'horaV', l: 'Hora', t: 'time', v: x.horaV, req: 1 }, { n: 'diaF', l: 'Reunión del fin de semana', t: 'select', v: String(x.diaF), op: DIAS.slice(5) }, { n: 'horaF', l: 'Hora', t: 'time', v: x.horaF, req: 1 }],
      extra: !nuevo && x.desde && { texto: 'Quitar este cambio', hacer: () => g(hs.slice(1).filter((y) => y.desde !== x.desde)) },
      hacer: (v) => {
        const y = { diaV: +v.diaV, horaV: v.horaV, diaF: +v.diaF, horaF: v.horaF };
        if (!nuevo && !x.desde) return A.guardar('ajustes', { ...P.ajustesR(db()), ...y });
        const desde = P.lunesDe(v.desde), otros = hs.slice(1).filter((z) => nuevo || z.desde !== x.desde);
        if (otros.some((z) => z.desde === desde)) throw new Error('Ya hay un cambio programado para esa semana.');
        return g([...otros, { desde, ...y }]);
      },
    });
    return [bloque('Días de reunión', h('ul', { class: 'filas horarios' }, hs.map((x) => h('li', null, h('span', { class: 'fila' }, h('span', null, h('b', null, decir(x)), h('small', null, x === actual ? 'Horario actual' : x.desde > l0 ? `Desde el ${fecha(x.desde)}` : 'Horario anterior'))), boton('Cambiar', () => formDias(x))))), boton('Programar cambio', () => formDias(hs.at(-1), true), 'primario', 'mas')),
    bloque('Sala auxiliar y puestos', h('p', null, `${c.salaB ? 'Con' : 'Sin'} sala auxiliar. ${plural(TODOS.reduce((n, k) => n + +c[k], 0), 'puesto', 'puestos')} por reunión entre Departamentos y Audio y video.`), boton('Cambiar', () => ventana({
      titulo: 'Sala auxiliar y puestos', campos: [{ n: 'salaB', l: 'Hay sala auxiliar', t: 'check', v: c.salaB }, ...TODOS.map((k) => ({ n: k, l: `${P.ROLES[k][0]}: cuántos por reunión`, t: 'number', min: 0, max: 6, v: c[k], req: 1 }))],
      hacer: (v) => A.guardar('ajustes', { ...P.ajustesR(db()), ...v }),
    }))),
    bloque('Lista de discursos públicos', h('p', null, `${plural(D.lista(db(), 'discursos').length, 'discurso', 'discursos')} en la lista. También se van guardando solos los que escribes en el programa.`), boton('Pegar lista', () => ventana({
      titulo: 'Pegar lista de discursos', intro: 'Un discurso por renglón: primero el número y después el título.', campos: [{ n: 'x', l: 'Lista', t: 'area', req: 1 }],
      hacer: async (v) => { const xs = P.leerDiscursos(v.x); if (!xs.length) throw new Error('No encontré renglones con número y título.'); await A.guardar('discursos', ...xs); tostada(`${plural(xs.length, 'discurso guardado', 'discursos guardados')}.`); },
    })))];
  }
  return { admin, vida, finde, hoja, enPanel, enAjustes, aviso, copiar, casilla, elegirPersona };
}
