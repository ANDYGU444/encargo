// Pantallas de las reuniones: la semana, entre semana, fin de semana y la hoja para imprimir.
import * as A from './almacen.js';
import * as D from './datos.js';
import * as P from './programa.js';
import { h, icono, boton, soloIcono, tostada, campo, valores, ventana, confirmar, dialogo, fecha, dia, eldia, plural, rango, mesLargo } from './ui.js';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((d, i) => [String(i), d]);
const NOMBRE = { v: 'Entre semana', f: 'Fin de semana' }, RUTA = { v: 'vida', f: 'finde' };
const TITULO_S = { inicio: 'Apertura', ...P.SECCION, fin: 'Cierre', finde: 'Reunión pública', turnos: 'Turnos de apoyo' };
const conTurnos = { si: true };

export function crear(K) {
  const db = K.db, nombre = (id) => db().hermanos[id]?.nombre ?? '';
  const orador = (l) => nombre(P.quien(db(), l, 'f.orador')) || P.finde(db(), l).visitante;
  const valor = (l, p) => (p.id === 'f.orador' ? orador(l) : nombre(P.quien(db(), l, p.id)));
  const guardarA = (l, puesto, hermano) => { const id = `${l}|${puesto}`; return hermano ? A.guardar('asignados', { id, lunes: l, puesto, hermano }) : A.borrar([['asignados', id]]); };
  const copiar = (t, bien) => K.intentar(() => navigator.clipboard.writeText(t).catch(() => { throw new Error('El navegador no dejó copiar.'); }), bien);
  const hora = (r) => P.ajustesR(db())[r === 'v' ? 'horaV' : 'horaF'];

  // ---- Elegir a una persona ----
  function elegirPersona(l, p) {
    const us = P.usos(db()), actual = P.quien(db(), l, p.id), ul = h('ul', { class: 'filas candidatos' }), o = { q: '', todos: false };
    const listar = () => {
      const cs = P.candidatos(db(), us, l, p, o.todos).filter((c) => K.coincide(o.q, c.x.nombre));
      ul.replaceChildren(...cs.map((c) => h('li', null, h('button', { type: 'button', class: 'fila', 'aria-current': c.x.id === actual ? 'true' : null, onclick: async () => { d.close(); await guardarA(l, p.id, c.x.id); } },
        h('span', null, h('b', null, c.x.nombre), c.avisos.length > 0 && h('small', { class: 'ojo' }, icono('aviso'), c.avisos.join('. '))), h('span', { class: 'dato' }, c.ultima ? fecha(c.ultima) : 'Nunca')))));
      if (!cs.length) ul.append(h('li', { class: 'nada' }, o.q ? 'Nadie coincide con la búsqueda.' : 'Nadie está marcado para esto. Márcalo en su ficha, pestaña Asignaciones, o usa "Ver a todos".'));
    };
    const d = dialogo(p.parte ? p.parte.t : p.etiqueta, [h('p', null, `${p.parte ? `${p.etiqueta}, ` : ''}${eldia(P.fechaDe(db(), l, p.r))}. Arriba sale quien lleva más tiempo sin hacerlo.`),
      h('input', { type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar', oninput: (e) => { o.q = e.target.value; listar(); } }),
      h('p', { class: 'titulos' }, h('span', null, 'Nombre'), h('span', null, 'Última vez')), ul],
    [actual && boton('Dejar vacío', async () => { d.close(); await guardarA(l, p.id, null); }, 'texto peligro'), h('span', { class: 'sep' }), h('label', { class: 'check corto' }, h('input', { type: 'checkbox', onchange: (e) => { o.todos = e.target.checked; listar(); } }), 'Ver a todos'), boton('Cerrar', () => d.close())]);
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
    return h('button', { type: 'button', class: `casilla ${v ? '' : p.opcional ? 'libre' : 'falta'}`, onclick: () => tocar(l, p) }, h('small', null, p.etiqueta), h('b', null, v || (p.opcional ? 'Opcional' : 'Elegir')),
      f && f.visitante && h('small', null, f.congregacion), av.length > 0 && h('small', { class: 'ojo' }, icono('aviso'), av.join('. ')));
  }
  const cambiarParte = (l, s, parte) => ventana({
    titulo: parte ? 'Editar parte' : 'Agregar parte',
    campos: [{ n: 't', l: 'Título', v: parte?.t, req: 1 }, { n: 'm', l: 'Minutos', t: 'number', v: parte?.m || 5, min: 1, max: 60, req: 1 }, { n: 'k', l: 'Cómo se presenta', t: 'select', v: parte?.k, op: P.CLASES[s] }],
    extra: parte && { texto: 'Quitar parte', hacer: async () => { const w = P.semana(db(), l); await A.guardar('semanas', { ...w, partes: w.partes.filter((x) => x.id !== parte.id) }); await A.borrar(D.lista(db(), 'asignados').filter((a) => a.lunes === l && a.puesto.startsWith(`v.${parte.id}.`)).map((a) => ['asignados', a.id])); } },
    hacer: (v) => {
      const w = P.semana(db(), l), x = { id: parte?.id ?? A.nuevoId().slice(0, 8), s, t: v.t, m: +v.m, k: v.k }, orden = Object.keys(P.SECCION);
      return A.guardar('semanas', { ...w, partes: (parte ? w.partes.map((y) => (y.id === x.id ? x : y)) : [...w.partes, x]).sort((a, b) => orden.indexOf(a.s) - orden.indexOf(b.s)) });
    },
  });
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
    const xs = D.lista(db(), 'asignados').filter((a) => a.lunes === l && a.puesto[0] === r);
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
      h('div', { class: 'casillas' }, de('finde').map((p) => casilla(l, p, us)))), suelta('turnos')];
    return [suelta('inicio'), ...Object.keys(P.SECCION).map((s) => seccion(s, w.partes.filter((x) => x.s === s).map((x) => {
      const suyas = ps.filter((p) => p.parte?.id === x.id), B = suyas.filter((p) => p.sala);
      return h('div', { class: 'parte' }, h('button', { type: 'button', class: 'tema', onclick: () => cambiarParte(l, s, x) }, h('b', null, `${w.partes.indexOf(x) + 1}. ${x.t}`), h('small', null, `${x.m} min`)),
        suyas.length ? [h('div', { class: 'casillas' }, suyas.filter((p) => !p.sala).map((p) => casilla(l, p, us))), B.length > 0 && h('div', { class: 'casillas salab' }, h('small', null, 'Sala auxiliar'), B.map((p) => casilla(l, p, us)))] : h('p', { class: 'nada' }, 'Discurso de servicio del superintendente de circuito (30 min)'));
    }), boton('Agregar parte', () => cambiarParte(l, s), 'texto', 'mas'))), suelta('fin'), suelta('turnos')];
  }
  const temaVisita = (l) => { const f = P.finde(db(), l); return ventana({ titulo: 'Discurso del superintendente', campos: [{ n: 'titulo', l: 'Título', v: f.titulo }, { n: 'cancion', l: 'Canción', t: 'number', v: f.cancion, min: 1, max: 999 }], hacer: (v) => A.guardar('finde', { ...f, ...v, numero: '' }) }); };

  function editor(l, r) {
    const e = estado(l, r), w = P.semana(db(), l), mes = P.fechaDe(db(), l, r).slice(0, 7);
    return [K.cabecera(NOMBRE[r], r === 'f' && h('a', { class: 'btn', href: '#finde' }, 'Ver la tabla'), h('a', { class: 'btn', href: `#hoja/${r}/${mes}` }, icono('imprimir'), 'Imprimir')),
      h('div', { class: 'reunion' }, listaSemanas(l, r), h('div', { class: 'editor' },
        h('div', { class: 'encabezado' }, pasos(l, RUTA[r]), h('p', null, h('b', null, `${dia(P.fechaDe(db(), l, r))}, ${hora(r)}`), h('span', { class: `avancito ${e.clase}` }, e.texto)),
          r === 'v' && P.hayReunion(w.tipo, 'v') && (w.lectura || w.canciones.some(Boolean)) && h('p', null, [w.lectura, w.canciones.some(Boolean) && `Canciones ${w.canciones.filter(Boolean).join(', ')}`].filter(Boolean).join('. ')),
          h('div', { class: 'herramientas' }, e.de > 0 && boton('Repartir lo que falta', () => opcionesLlenar(l, r), 'primario', 'varita'), r === 'v' && e.de > 0 && boton('Pegar programa', () => pegar(l), '', 'pegar'), tipoSemana(l),
            e.de > 0 && mas(boton('Copiar para WhatsApp', () => copiar(texto(l, r), 'Programa copiado. Pégalo en el chat.')), r === 'v' && boton('Lectura y canciones', () => ventana({ titulo: 'Lectura y canciones', campos: [{ n: 'lectura', l: 'Lectura de la semana', v: w.lectura }, ...['Canción inicial', 'Canción intermedia', 'Canción final'].map((t, i) => ({ n: `c${i}`, l: t, t: 'number', v: w.canciones[i], min: 1, max: 999 }))], hacer: (v) => A.guardar('semanas', { ...P.semana(db(), l), lectura: v.lectura, canciones: [v.c0, v.c1, v.c2] }) })), boton('Vaciar asignaciones', () => vaciar(l, r), 'peligro texto')))),
        cuerpo(l, r)))];
  }

  // ---- Textos para compartir ----
  function lineas(l, r, turnos = true) { // [sección, [[parte, personas]]]
    const ps = P.puestos(db(), l, r), w = P.semana(db(), l), f = P.finde(db(), l), v = (p) => valor(l, p) || '', out = [], una = (s) => ps.filter((p) => p.s === s).map((p) => [p.etiqueta, v(p)]).filter(([, x]) => x);
    if (r === 'f') out.push(['finde', [...(f.titulo ? [[f.numero ? `Discurso ${f.numero}` : 'Discurso', f.titulo]] : []), ...ps.filter((p) => p.s === 'finde').map((p) => [p.etiqueta, `${v(p)}${p.id === 'f.orador' && f.congregacion ? ` (${f.congregacion})` : ''}`]).filter(([, x]) => x)]]);
    else {
      out.push(['inicio', una('inicio')]);
      for (const s of Object.keys(P.SECCION)) out.push([s, w.partes.filter((x) => x.s === s).map((x) => {
        const de = (b) => ps.filter((p) => p.parte?.id === x.id && !!p.sala === b).map(v).filter(Boolean).join(' / '), B = de(true);
        return [`${w.partes.indexOf(x) + 1}. ${x.t} (${x.m} min)`, w.tipo === 'visita' && x.k === 'estudio' ? 'Superintendente de circuito' : de(false) + (B ? `. Sala auxiliar: ${B}` : '')];
      })]);
      out.push(['fin', una('fin')]);
    }
    if (turnos) out.push(['turnos', Object.entries(ps.filter((p) => p.s === 'turnos').reduce((g, p) => { if (v(p)) (g[P.ROLES[p.rol][0]] ??= []).push(v(p)); return g; }, {})).map(([k, xs]) => [k, xs.join(', ')])]);
    return out.filter(([, xs]) => xs.length);
  }
  const texto = (l, r) => [`*Reunión ${r === 'v' ? 'de entre semana' : 'del fin de semana'}*`, `${dia(P.fechaDe(db(), l, r))}, ${hora(r)}`, ...lineas(l, r).flatMap(([s, xs]) => ['', `*${TITULO_S[s]}*`, ...xs.map(([a, b]) => `${a}: ${b || 'por asignar'}`)])].join('\n');
  const aviso = (u) => `Hola, ${nombre(u.hermano).split(' ')[0]}. Tienes esta asignación el ${eldia(u.fecha)} a las ${hora(u.p.r)}: ${u.p.parte ? `${u.p.parte.t} (${u.p.parte.m} min), como ${u.p.etiqueta.toLowerCase()}${u.p.sala ? ', en la sala auxiliar' : ''}` : u.p.etiqueta.toLowerCase()}${u.p.par && P.quien(db(), u.lunes, u.p.par) ? `, con ${nombre(P.quien(db(), u.lunes, u.p.par))}` : ''}. ¿Me confirmas si puedes? Gracias.`;

  // ---- Pantallas ----
  const valido = (l) => (/^\d{4}-\d\d-\d\d$/.test(l ?? '') ? P.lunesDe(l) : P.lunesDe(D.hoy()));
  function admin(id) {
    const l = valido(id), us = P.usos(db()).filter((u) => u.lunes === l);
    const reunion = (r) => { const e = estado(l, r); return h('section', { class: 'resumen' }, h('header', null, h('div', null, h('h2', null, NOMBRE[r]), h('p', null, `${dia(P.fechaDe(db(), l, r))}, ${hora(r)}`)), h('span', { class: 'sep' }), h('span', { class: `avancito ${e.clase}` }, e.texto)),
      e.de ? lineas(l, r).map(([s, xs]) => h('div', { class: `parteseccion ${s}` }, h('h3', null, TITULO_S[s]), h('dl', null, xs.map(([a, b]) => [h('dt', null, a), h('dd', { class: b ? '' : 'falta' }, b || 'Por asignar')])))) : h('p', { class: 'nada' }, P.SEMANA[P.semana(db(), l).tipo]),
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
        })))), h('p', { class: 'nada' }, 'Toca una fecha para ver también los turnos de apoyo de ese día.')];
  }
  function hoja(r, mes) {
    if (!NOMBRE[r]) r = 'v'; if (!/^\d{4}-\d\d$/.test(mes ?? '')) mes = D.hoy().slice(0, 7);
    const ls = []; for (let l = D.sumar(P.lunesDe(`${mes}-01`), -7); l.slice(0, 7) <= mes; l = D.sumar(l, 7)) if (P.fechaDe(db(), l, r).slice(0, 7) === mes) ls.push(l);
    const cong = db().ajustes.general.congregacion;
    return [h('style', null, '@page { size: letter portrait; margin: 12mm; }'), h('div', { class: 'cabeza' }, h('a', { class: 'btn icono', href: `#${RUTA[r]}`, 'aria-label': 'Volver' }, icono('atras')), h('h1', null, `Imprimir ${NOMBRE[r].toLowerCase()}`), h('span', { class: 'sep' }), boton('Imprimir o guardar PDF', () => print(), 'primario', 'imprimir')),
      h('div', { class: 'opcionesprog' }, h('a', { class: 'btn icono', href: `#hoja/${r}/${P.otroMes(mes, -1)}`, 'aria-label': 'Mes anterior' }, icono('atras')), h('b', null, mesLargo(mes)), h('a', { class: 'btn icono', href: `#hoja/${r}/${P.otroMes(mes, 1)}`, 'aria-label': 'Mes siguiente' }, icono('adelante')),
        h('label', { class: 'check corto' }, h('input', { type: 'checkbox', checked: conTurnos.si, onchange: (e) => { conTurnos.si = e.target.checked; K.pintar(); } }), 'Con turnos de apoyo')),
      h('div', { class: 'marcohoja' }, h('div', { class: 'programa' }, h('header', null, h('h2', null, `Reunión ${r === 'v' ? 'Vida y Ministerio Cristianos' : 'del fin de semana'}`), h('p', null, [cong, mesLargo(mes)].filter(Boolean).join(', '))),
        ls.map((l) => { const w = P.semana(db(), l); return h('article', null, h('h3', null, h('span', null, dia(P.fechaDe(db(), l, r))), r === 'v' && w.lectura && h('span', null, w.lectura)), P.hayReunion(w.tipo, r) ? h('div', { class: r === 'v' ? 'columnas' : '' }, lineas(l, r, conTurnos.si).map(([s, xs]) => h('div', { class: `parteseccion ${s}` }, h('h4', null, TITULO_S[s]), h('dl', null, xs.map(([a, b]) => [h('dt', null, a), h('dd', null, b)]))))) : h('p', null, P.SEMANA[w.tipo])); })))];
  }

  // ---- Aviso en el panel y ajustes ----
  function enPanel() {
    if (!D.lista(db(), 'hermanos').some((p) => p.asigna) && !D.lista(db(), 'asignados').length) return null;
    const l = P.lunesDe(D.hoy()), xs = [0, 7, 14].flatMap((n) => ['v', 'f'].map((r) => ({ l: D.sumar(l, n), r }))).map((x) => ({ ...x, f: P.fechaDe(db(), x.l, x.r), e: estado(x.l, x.r) })).filter((x) => x.f >= D.hoy() && x.e.de).slice(0, 4);
    return h('section', null, h('h2', null, 'Próximas reuniones'), h('ul', { class: 'filas' }, xs.map((x) => h('li', null, h('a', { href: `#${RUTA[x.r]}/${x.l}` }, h('span', null, h('b', null, dia(x.f)), h('small', null, NOMBRE[x.r])), h('span', { class: `avancito ${x.e.clase}` }, x.e.texto))))));
  }
  function enAjustes(bloque) {
    const c = P.ajustesR(db()), dd = (i) => DIAS[+i][1].toLowerCase();
    return [bloque('Reuniones', h('p', null, `Entre semana: ${dd(c.diaV)}, ${c.horaV}. Fin de semana: ${dd(c.diaF)}, ${c.horaF}. ${c.salaB ? 'Con' : 'Sin'} sala auxiliar.`), boton('Cambiar', () => ventana({
      titulo: 'Reuniones', campos: [{ n: 'diaV', l: 'Día de entre semana', t: 'select', v: String(c.diaV), op: DIAS.slice(0, 5) }, { n: 'horaV', l: 'Hora', t: 'time', v: c.horaV, req: 1 }, { n: 'diaF', l: 'Día del fin de semana', t: 'select', v: String(c.diaF), op: DIAS.slice(5) }, { n: 'horaF', l: 'Hora', t: 'time', v: c.horaF, req: 1 }, { n: 'salaB', l: 'Hay sala auxiliar', t: 'check', v: c.salaB },
        ...['acomodador', 'microfonos', 'audio', 'video', 'plataforma'].map((k) => ({ n: k, l: `${P.ROLES[k][0]}: cuántos por reunión`, t: 'number', min: 0, max: 6, v: c[k], req: 1 }))],
      hacer: (v) => A.guardar('ajustes', { ...c, ...v, diaV: +v.diaV, diaF: +v.diaF }),
    }))),
    bloque('Lista de discursos públicos', h('p', null, `${plural(D.lista(db(), 'discursos').length, 'discurso', 'discursos')} en la lista. También se van guardando solos los que escribes en el programa.`), boton('Pegar lista', () => ventana({
      titulo: 'Pegar lista de discursos', intro: 'Un discurso por renglón: primero el número y después el título.', campos: [{ n: 'x', l: 'Lista', t: 'area', req: 1 }],
      hacer: async (v) => { const xs = P.leerDiscursos(v.x); if (!xs.length) throw new Error('No encontré renglones con número y título.'); await A.guardar('discursos', ...xs); tostada(`${plural(xs.length, 'discurso guardado', 'discursos guardados')}.`); },
    })))];
  }
  return { admin, vida, finde, hoja, enPanel, enAjustes, aviso, copiar };
}
