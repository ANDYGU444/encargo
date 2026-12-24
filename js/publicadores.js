// Fichas de los publicadores e informes del mes.
import * as A from './almacen.js';
import * as D from './datos.js';
import * as P from './programa.js';
import { h, icono, boton, tostada, campo, valores, ventana, confirmar, fecha, dia, plural, mesLargo } from './ui.js';

const PESTANAS = [['datos', 'Datos'], ['congregacion', 'Congregación'], ['asignaciones', 'Asignaciones'], ['informe', 'Informe'], ['historial', 'Historial']];
const ESTADO = { '': 'Activo', inactivo: 'Inactivo', mudado: 'Se mudó' };
const f = { q: '', ver: 'todos' }, fi = { ver: 'todos' }; let ano = null;

export function crear(K, R) {
  const db = K.db, todos = () => D.lista(db(), 'hermanos').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const grupos = () => [...new Set(todos().map((p) => p.grupo).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const porGrupo = (xs) => Object.entries(xs.reduce((g, p) => { (g[p.grupo || 'Sin grupo'] ??= []).push(p); return g; }, {})).sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }));
  const cargo = (p) => [P.PRIV[p.privilegio ?? 'publicador'].replace(/^Publicador no bautizado$|^Publicador$/, (t) => (p.sexo === 'm' ? { Publicador: 'Publicadora' }[t] ?? 'Publicadora no bautizada' : t)), p.precursor && `${p.sexo === 'm' ? 'precursora' : 'precursor'} ${P.PREC[p.precursor].toLowerCase()}`, { sup: 'superintendente de grupo', aux: 'auxiliar de grupo' }[p.papel]].filter(Boolean).join(', ');

  async function nuevo() {
    const id = A.nuevoId();
    const r = await ventana({ titulo: 'Agregar publicador', ok: 'Agregar', campos: [{ n: 'nombre', l: 'Nombre', req: 1 }, { n: 'sexo', l: 'Es', t: 'select', op: [['h', 'Hermano'], ['m', 'Hermana']] }, { n: 'privilegio', l: 'Nombramiento', t: 'select', v: 'publicador', op: Object.entries(P.PRIV) }, { n: 'grupo', l: 'Grupo', lista: grupos() }, { n: 'usual', l: 'Marcar de una vez lo que suele hacer', t: 'check', v: true, ayuda: 'Después lo ajustas en la pestaña Asignaciones.' }],
      hacer: ({ usual, ...v }) => A.guardar('hermanos', { id, activo: true, notas: '', ...v, ...(usual && v.privilegio !== 'estudiante' ? { asigna: Object.fromEntries(P.USUAL(v).map((k) => [k, true])) } : {}) }) });
    if (r) K.ir(`p/${id}`);
  }
  const varios = () => ventana({ titulo: 'Agregar varios', intro: 'Un nombre por renglón. Si quieres, pon el grupo después de una coma.', ok: 'Agregar', campos: [{ n: 'x', l: 'Nombres', t: 'area', req: 1, ej: 'Nombre Apellido, Grupo 1' }],
    hacer: async (v) => {
      const ya = new Set(todos().map((p) => D.sinTildes(p.nombre))), xs = v.x.split(/\r?\n/).map((l) => l.split(/[,;\t]/).map((s) => s.trim())).filter(([n]) => n && !ya.has(D.sinTildes(n)) && ya.add(D.sinTildes(n)));
      if (!xs.length) throw new Error('Todos esos nombres ya están en la lista.');
      await A.guardar('hermanos', ...xs.map(([nombre, grupo = '']) => ({ id: A.nuevoId(), nombre, grupo, activo: true, notas: '' }))); tostada(`${plural(xs.length, 'publicador agregado', 'publicadores agregados')}. Falta abrir cada ficha y marcar qué puede hacer.`);
    } });

  function publicadores() {
    const lado = h('div');
    const pasa = { todos: (p) => P.esta(p), ancianos: (p) => P.esta(p) && ['anciano', 'siervo'].includes(p.privilegio), precursores: (p) => P.esta(p) && p.precursor, sin: (p) => P.esta(p) && !Object.values(p.asigna ?? {}).some(Boolean), fuera: (p) => !P.esta(p) };
    const listar = () => {
      const xs = todos().filter((p) => pasa[f.ver](p) && K.coincide(f.q, p.nombre, p.grupo, p.familia));
      lado.replaceChildren(...porGrupo(xs).map(([g, ps]) => h('section', null, h('h2', null, `${g} (${ps.length})`), h('ul', { class: 'filas' }, ps.map((p) => h('li', null, h('a', { href: `#p/${p.id}` }, h('span', null, h('b', null, p.nombre), h('small', null, cargo(p))), h('span', { class: 'dato' }, p.estado ? ESTADO[p.estado] : (p.ausencias ?? []).some((a) => a.desde <= D.hoy() && a.hasta >= D.hoy()) ? 'Está fuera' : ''))))))));
      if (!xs.length) lado.append(todos().length ? h('p', { class: 'nada' }, 'Nadie coincide.') : K.vacio('Agrega a los publicadores uno por uno o pega la lista de nombres.', boton('Agregar varios', varios, 'primario')));
    };
    listar();
    return [K.cabecera('Publicadores', boton('Agregar varios', varios), boton('Agregar', nuevo, 'primario', 'mas')), h('div', { class: 'filtros' }, K.buscador(f, listar), K.elegir(f, 'ver', 'Ver', [['todos', 'Todos'], ['ancianos', 'Ancianos y siervos'], ['precursores', 'Precursores'], ['sin', 'Sin asignaciones marcadas'], ['fuera', 'Inactivos o se mudaron']], listar)), h('div', { class: 'gruposp' }, lado)];
  }

  // ---- Ficha ----
  function ficha(id, pes = 'datos') {
    const p = db().hermanos[id];
    if (!p || p.del) return K.vacio('Esta ficha ya no existe.', h('a', { class: 'btn', href: '#publicadores' }, 'Ver publicadores'));
    const h1 = h('h1', null, p.nombre), sub = h('small', null, cargo(p)), guardado = h('span', { class: 'guardado', role: 'status' });
    const poner = (v) => { const y = db().hermanos[id]; K.callado(() => A.guardar('hermanos', { ...y, ...v })); h1.textContent = db().hermanos[id].nombre; sub.textContent = cargo(db().hermanos[id]); guardado.textContent = 'Guardado'; };
    const form = (campos) => { const e = h('form', { class: 'ficha', onsubmit: (ev) => ev.preventDefault(), onchange: () => { const v = valores(e); if ('nombre' in v && !v.nombre) { tostada('El nombre no puede quedar vacío.', true); return; } poner(v); } }, campos.map(campo)); return K.cuidar(e); };
    const T = {
      datos: () => [form([{ n: 'nombre', l: 'Nombre', v: p.nombre, req: 1 }, { n: 'sexo', l: 'Es', t: 'select', v: p.sexo ?? '', op: [['', 'Sin indicar'], ['h', 'Hermano'], ['m', 'Hermana']] }, { n: 'telefono', l: 'Teléfono', t: 'tel', v: p.telefono }, { n: 'correo', l: 'Correo', t: 'email', v: p.correo }, { n: 'direccion', l: 'Dirección', v: p.direccion }, { n: 'nacimiento', l: 'Fecha de nacimiento', t: 'date', v: p.nacimiento }, { n: 'familia', l: 'Familia', v: p.familia, ayuda: 'El mismo nombre en cada miembro. Así un esposo puede ser ayudante de su esposa sin que salga aviso.', lista: [...new Set(todos().map((x) => x.familia).filter(Boolean))] }, { n: 'emergencia', l: 'Contacto de emergencia', v: p.emergencia }, { n: 'notas', l: 'Notas', t: 'area', v: p.notas, ayuda: 'Anota solo lo necesario para organizar.' }]), ausencias(p)],
      congregacion: () => form([{ n: 'estado', l: 'Situación', t: 'select', v: p.estado ?? '', op: Object.entries(ESTADO), ayuda: 'Si está inactivo o se mudó, deja de salir en las listas para asignar.' }, { n: 'privilegio', l: 'Nombramiento', t: 'select', v: p.privilegio ?? 'publicador', op: Object.entries(P.PRIV) }, { n: 'grupo', l: 'Grupo', v: p.grupo, lista: grupos() }, { n: 'papel', l: 'En el grupo es', t: 'select', v: p.papel ?? '', op: [['', 'Miembro'], ['sup', 'Superintendente'], ['aux', 'Auxiliar']] }, { n: 'precursor', l: 'Precursor', t: 'select', v: p.precursor ?? '', op: Object.entries(P.PREC) }, { n: 'bautismo', l: 'Fecha de bautismo', t: 'date', v: p.bautismo }, { n: 'activo', l: 'Puede recibir territorios', t: 'check', v: p.activo }]),
      asignaciones: () => asigna(p, poner), informe: () => tarjeta(p), historial: () => historial(p),
    };
    if (!T[pes]) pes = 'datos';
    return [h('div', { class: 'cabeza' }, h('a', { class: 'btn icono', href: '#publicadores', 'aria-label': 'Volver a publicadores' }, icono('atras')), h('div', null, h1, sub), h('span', { class: 'sep' }), guardado, p.telefono && h('a', { class: 'btn', href: `tel:${p.telefono}` }, 'Llamar'), boton('Eliminar', () => eliminar(p), 'texto peligro')),
      h('nav', { class: 'pestanas', 'aria-label': 'Partes de la ficha' }, PESTANAS.map(([k, t]) => h('a', { href: `#p/${id}/${k}`, 'aria-current': k === pes ? 'page' : null }, t))), T[pes]()];
  }
  async function eliminar(p) {
    if (D.lista(db(), 'asignaciones').some((a) => a.hermano === p.id && !a.devuelto)) return tostada(`${p.nombre} todavía tiene un territorio. Devuélvelo primero.`, true);
    const inf = D.lista(db(), 'informes').filter((x) => x.hermano === p.id), as = D.lista(db(), 'asignados').filter((x) => x.hermano === p.id);
    if (!await confirmar(`Eliminar a ${p.nombre}`, `También se borran ${plural(inf.length, 'informe', 'informes')} y ${plural(as.length, 'asignación', 'asignaciones')} de reuniones. Si solo se mudó, mejor cambia su situación en Congregación.`, 'Eliminar')) return;
    const pr = D.lista(db(), 'predicacion').filter((x) => x.hid === p.id); if (pr.length) await A.guardar('predicacion', ...pr.map((x) => ({ ...x, hid: null, encargado: '' })));
    await A.borrar([['hermanos', p.id], ...inf.map((x) => ['informes', x.id]), ...as.map((x) => ['asignados', x.id])]); K.ir('publicadores');
  }
  function ausencias(p) {
    const xs = (p.ausencias ?? []).filter((a) => a.hasta >= D.hoy()).sort((a, b) => a.desde.localeCompare(b.desde)), g = (ausencias) => A.guardar('hermanos', { ...db().hermanos[p.id], ausencias });
    return h('section', { class: 'ausencias' }, h('h2', null, 'Cuándo va a estar fuera'), xs.length ? h('ul', { class: 'filas' }, xs.map((a) => h('li', null, h('span', { class: 'fila' }, h('span', null, h('b', null, a.desde === a.hasta ? fecha(a.desde) : `${fecha(a.desde)} al ${fecha(a.hasta)}`), h('small', null, a.x))), boton('Quitar', () => g(db().hermanos[p.id].ausencias.filter((y) => y.id !== a.id)))))) : h('p', { class: 'nada' }, 'Nada anotado. En esas fechas no se le reparte nada.'),
      boton('Anotar ausencia', () => ventana({ titulo: 'Anotar ausencia', campos: [{ n: 'desde', l: 'Desde', t: 'date', v: D.hoy(), req: 1 }, { n: 'hasta', l: 'Hasta', t: 'date', v: D.hoy(), req: 1 }, { n: 'x', l: 'Nota', ayuda: 'Opcional.' }], hacer: (v) => { if (v.hasta < v.desde) throw new Error('La segunda fecha no puede ser antes de la primera.'); return g([...(db().hermanos[p.id].ausencias ?? []), { id: A.nuevoId().slice(0, 8), ...v }]); } }), '', 'mas'));
  }
  function asigna(p, poner) {
    const puede = (k) => p.sexo !== 'm' || P.DE_MUJER.includes(k), form = h('form', { class: 'asigna', onsubmit: (e) => e.preventDefault(), onchange: (e) => { if (e.target.dataset.g) { form.querySelectorAll(`[data-de=${e.target.dataset.g}]`).forEach((x) => { x.checked = e.target.checked; }); } leer(); } });
    const leer = () => { const v = {}; let d = p.discursos ?? ''; for (const e of form.elements) if (e.name === 'discursos') d = e.value.trim(); else if (e.name) v[e.name] = e.checked; poner({ asigna: v, discursos: d }); todosG(); };
    const todosG = () => form.querySelectorAll('[data-g]').forEach((t) => { const xs = [...form.querySelectorAll(`[data-de=${t.dataset.g}]`)], n = xs.filter((x) => x.checked).length; t.checked = n === xs.length; t.indeterminate = n > 0 && n < xs.length; });
    const CL = { v: 'tesoros', m: 'maestros', c: 'vida', f: 'finde', d: 'dep', a: 'av', s: 'salidas' };
    form.append(...Object.entries(P.GRUPOS_ROL).map(([g, t]) => { const ks = Object.keys(P.ROLES).filter((k) => P.ROLES[k][1] === g && puede(k)); return ks.length ? h('fieldset', { class: `parteseccion ${CL[g]}` }, h('legend', null, h('label', null, h('input', { type: 'checkbox', 'data-g': g }), t)), ks.map((k) => h('label', { class: 'check' }, h('input', { type: 'checkbox', name: k, 'data-de': g, checked: P.puede(p, k) }), P.ROLES[k][0])), g === 'f' && puede('orador') && campo({ n: 'discursos', l: 'Discursos que tiene preparados', v: p.discursos, ej: '12, 64, 126' })) : null; }).filter(Boolean));
    todosG();
    const n = p.sexo === 'm' ? 'una hermana' : { anciano: 'un anciano', siervo: 'un siervo ministerial' }[p.privilegio] ?? 'un publicador';
    return [h('div', { class: 'herramientas' }, boton(`Marcar lo usual para ${n}`, () => { const u = P.USUAL(p); form.querySelectorAll('[data-de]').forEach((x) => { x.checked = u.includes(x.name); }); leer(); }), h('p', null, 'Solo lo marcado aquí entra en el reparto automático.')), K.cuidar(form)];
  }
  function historial(p) {
    const us = P.usos(db()).filter((u) => u.hermano === p.id).sort((a, b) => b.fecha.localeCompare(a.fecha)), h0 = D.hoy(), que = (u) => (u.p.parte ? `${u.p.parte.t}, ${u.p.etiqueta.toLowerCase()}` : u.p.etiqueta);
    const lista = (xs, prox) => h('ul', { class: 'filas' }, xs.map((u) => h('li', null, h('a', { href: P.AREAS[u.p.s] ? `#${u.p.s === 'av' ? 'av' : 'departamentos'}/${u.fecha.slice(0, 7)}` : `#${u.p.r === 'v' ? 'vida' : 'finde'}/${u.lunes}` }, h('span', null, h('b', null, que(u)), h('small', null, prox ? dia(u.fecha) : fecha(u.fecha)))), prox && boton('Copiar aviso', () => R.copiar(R.aviso(u), 'Aviso copiado.')))));
    const pr = us.filter((u) => u.fecha >= h0).reverse(), an = us.filter((u) => u.fecha < h0);
    return h('div', { class: 'dosreuniones' }, h('section', null, h('h2', null, 'Lo que viene'), pr.length ? lista(pr, true) : h('p', { class: 'nada' }, 'No tiene nada asignado.')), h('section', null, h('h2', null, 'Lo que ya hizo'), an.length ? lista(an.slice(0, 60)) : h('p', { class: 'nada' }, 'Todavía no hay historial.')));
  }

  // ---- Informes ----
  const conHoras = (p, x) => ['regular', 'especial', 'auxiliar'].includes(p.precursor) || x?.auxiliar;
  function filaInforme(p, mes, etiqueta, alCambiar) {
    const x = P.informe(db(), p.id, mes), e = (n, props) => h('input', { name: n, 'aria-label': `${n === 'cursos' ? 'Cursos bíblicos' : n === 'horas' ? 'Horas' : n === 'auxiliar' ? 'Precursor auxiliar este mes' : 'Notas'}, ${etiqueta}`, ...props });
    const s = h('select', { name: 'est', 'aria-label': `Informe, ${etiqueta}` }, [['', 'Pendiente'], ['si', 'Participó'], ['no', 'No participó']].map(([v, t]) => h('option', { value: v }, t))); s.value = x ? (x.participo ? 'si' : 'no') : '';
    const cursos = e('cursos', { type: 'number', min: '0', max: '99', value: x?.cursos ?? '', inputmode: 'numeric' }), horas = e('horas', { type: 'number', min: '0', max: '400', value: x?.horas ?? '', inputmode: 'numeric' }), aux = e('auxiliar', { type: 'checkbox', checked: !!x?.auxiliar }), notas = e('notas', { type: 'text', value: x?.notas ?? '' });
    const ver = () => { tr.className = s.value || 'pendiente'; horas.disabled = !conHoras(p, { auxiliar: aux.checked }); };
    const tr = h('tr', { onchange: (ev) => {
      if (ev.target !== s && !s.value) s.value = 'si';
      const id = `${p.id}|${mes}`; ver();
      K.callado(() => (s.value ? A.guardar('informes', { id, hermano: p.id, mes, participo: s.value === 'si', cursos: Math.max(0, +cursos.value || 0), auxiliar: aux.checked, horas: horas.disabled ? 0 : Math.max(0, +horas.value || 0), notas: notas.value.trim() }) : A.borrar([['informes', id]])));
      alCambiar();
    } }, h('td', { 'data-t': 'Informe' }, s), h('td', { 'data-t': 'Cursos' }, cursos), h('td', { 'data-t': 'Auxiliar' }, aux), h('td', { 'data-t': 'Horas' }, horas), h('td', { 'data-t': 'Notas' }, notas));
    ver(); return tr;
  }
  const encab = (primero) => h('thead', null, h('tr', null, [primero, 'Informe', 'Cursos', 'Auxiliar', 'Horas', 'Notas'].map((t) => h('th', null, t))));
  function informes(mes) {
    if (!/^\d{4}-\d\d$/.test(mes ?? '')) mes = P.mesAnterior();
    const ps = todos().filter(P.informa), cifras = h('dl', { class: 'cifras' }), ver = K.elegir(fi, 'ver', 'Ver', [['todos', 'Todos'], ['faltan', 'Solo los que faltan']], () => K.pintar());
    const de = (p) => P.informe(db(), p.id, mes), faltan = () => ps.filter((p) => !de(p));
    const totales = () => {
      const xs = ps.map((p) => [p, de(p)]).filter(([, x]) => x?.participo), g = { reg: xs.filter(([p]) => ['regular', 'especial'].includes(p.precursor)), aux: xs.filter(([p, x]) => !['regular', 'especial'].includes(p.precursor) && (p.precursor === 'auxiliar' || x.auxiliar)) }, resto = xs.filter(([p]) => ![...g.reg, ...g.aux].some(([q]) => q === p)), s = (ys, k) => ys.reduce((n, [, x]) => n + (x[k] || 0), 0);
      const cu = (ys) => plural(s(ys, 'cursos'), 'curso', 'cursos');
      cifras.replaceChildren(...[['Faltan por informar', faltan().length], ['Publicadores', resto.length, cu(resto)], ['Precursores auxiliares', g.aux.length, `${s(g.aux, 'horas')} horas, ${cu(g.aux)}`], ['Precursores regulares y especiales', g.reg.length, `${s(g.reg, 'horas')} horas, ${cu(g.reg)}`]].map(([t, n, x]) => h('div', null, h('dt', null, t), h('dd', null, h('b', null, String(n)), x && h('small', null, x)))));
    };
    totales();
    const xs = fi.ver === 'faltan' ? faltan() : ps;
    return [K.cabecera('Informes', boton('Copiar los que faltan', () => { const t = porGrupo(faltan()).map(([g, q]) => `*${g}*\n${q.map((p) => p.nombre).join('\n')}`).join('\n\n'); t ? R.copiar(`Informes pendientes de ${mesLargo(mes)}\n\n${t}`, 'Lista copiada, ordenada por grupo.') : tostada('Ya informaron todos.'); })),
      h('div', { class: 'opcionesprog' }, h('a', { class: 'btn icono', href: `#informes/${P.otroMes(mes, -1)}`, 'aria-label': 'Mes anterior' }, icono('atras')), h('b', null, mesLargo(mes)), h('a', { class: 'btn icono', href: `#informes/${P.otroMes(mes, 1)}`, 'aria-label': 'Mes siguiente' }, icono('adelante')), h('span', { class: 'sep' }), ver), cifras,
      xs.length ? K.cuidar(h('div', null, porGrupo(xs).map(([g, q]) => h('section', { class: 'tablon informes' }, h('h2', null, g), h('table', null, encab('Nombre'), h('tbody', null, q.map((p) => { const tr = filaInforme(p, mes, p.nombre, totales); tr.prepend(h('th', { scope: 'row' }, h('a', { href: `#p/${p.id}/informe` }, p.nombre), p.precursor && h('small', null, `Precursor ${P.PREC[p.precursor].toLowerCase()}`))); return tr; }))))))) : K.vacio(ps.length ? 'Ya informaron todos.' : 'Primero agrega a los publicadores.')];
  }
  function tarjeta(p) {
    const ini = ano ?? D.inicioAnoServicio().slice(0, 4), act = +D.inicioAnoServicio().slice(0, 4), meses = Array.from({ length: 12 }, (_, i) => P.otroMes(`${ini}-09`, i)), pie = h('tfoot');
    const sumar = () => { const xs = meses.map((m) => P.informe(db(), p.id, m)).filter(Boolean), s = (k) => xs.reduce((n, x) => n + (x[k] || 0), 0), pr = (k) => (xs.length ? (s(k) / xs.length).toFixed(1).replace('.', ',') : '0'); pie.replaceChildren(h('tr', null, h('th', null, 'Total'), h('td', null, `${xs.filter((x) => x.participo).length} meses`), h('td', null, String(s('cursos'))), h('td', null, String(xs.filter((x) => x.auxiliar).length)), h('td', null, String(s('horas'))), h('td')), h('tr', null, h('th', null, 'Promedio al mes'), h('td'), h('td', null, pr('cursos')), h('td'), h('td', null, pr('horas')), h('td'))); };
    sumar();
    const sel = h('select', { 'aria-label': 'Año de servicio', onchange: (e) => { ano = e.target.value; K.pintar(); } }, [act - 3, act - 2, act - 1, act].reverse().map((a) => h('option', { value: String(a) }, `Año de servicio ${a + 1}`))); sel.value = ini;
    return [h('div', { class: 'opcionesprog' }, sel), K.cuidar(h('div', { class: 'tablon informes' }, h('table', null, encab('Mes'), h('tbody', null, meses.map((m) => { const tr = filaInforme(p, m, mesLargo(m), sumar); tr.prepend(h('th', { scope: 'row' }, mesLargo(m))); return tr; })), pie)))];
  }
  return { publicadores, ficha, informes };
}
