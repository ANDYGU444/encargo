import * as A from './almacen.js';
import { S } from './almacen.js';
import * as D from './datos.js';
import { h, icono, boton, soloIcono, firma, tostada, campo, valores, ventana, confirmar, fecha, plural, hace } from './ui.js';
import * as M from './mapa.js';
import { datosDemo } from './demo.js';
import { direccionDe } from './lugares.js';
import { urlCalle, urlCalleDentro } from './google.js';
import { hoja } from './imprimir.js';
import { crear as crearReuniones } from './reuniones.js';
import { crear as crearPublicadores } from './publicadores.js';
import { crear as crearDepartamentos } from './departamentos.js';
import { crear as crearPredicacion } from './predicacion.js';

const raiz = document.getElementById('app');
const MIN = 12;
const ESTADO = { libre: 'Libre', entregado: 'Entregado', vencido: 'Vencido' };
const LUGAR = { 'no-visitar': 'No visitar', 'no-pasar': 'No pasar', nota: 'Nota', lugar: 'Solo ubicar' };
const CLASE = ['Casa', 'Apartamento', 'Edificio', 'Condominio', 'Negocio', 'Restaurante', 'Hotel', 'Escuela', 'Parque', 'Finca', 'Otro'];
// Menú: [sección, nombre, nombre de su primera pantalla, subsecciones]
const SECCIONES = [['panel', 'Panel'], ['territorios', 'Territorios', 'Mapa y lista', [['entregas', 'Entregas'], ['direcciones', 'Direcciones'], ['hermanos', 'Hermanos'], ['programas', 'Programas']]],
  ['admin', 'Administración', 'La semana', [['vida', 'Entre semana'], ['finde', 'Fin de semana'], ['departamentos', 'Departamentos'], ['av', 'Audio y video'], ['publicadores', 'Publicadores'], ['informes', 'Informes']]], ['ajustes', 'Ajustes']];
const DENTRO = { t: 'territorios', imprimir: 'territorios', p: 'publicadores' };
const filtros = { t: { q: '', estado: '', color: 'tipo', ocultos: new Set(), cerrados: new Set() }, e: { ver: 'abiertas', q: '' }, d: { q: '', estado: '' }, periodo: 'servicio', panel: '' };
const ver = { direcciones: true, dibujos: true, vecinos: true, sombra: true };
const TIEMPO = [[183, '#1f8a5b', 'Menos de 6 meses'], [365, '#b07a00', '6 a 12 meses'], [Infinity, '#d1401f', 'Más de un año o nunca']];
let callando = false, ocupado = false, pendiente = false, vistaMapa = null, vista;

const db = () => S.db;
const tipo = (t) => (db().tipos[t.tipo]?.del ? null : db().tipos[t.tipo]) ?? { nombre: 'Sin tipo', color: '#6b7075' };
const nombre = (id) => db().hermanos[id]?.nombre ?? 'Hermano eliminado';
const placa = (t, grande) => h('span', { class: `placa ${grande ? 'grande' : ''}`, style: { '--tipo': tipo(t).color }, title: tipo(t).nombre }, t.numero);
const chip = (e) => h('span', { class: `chip ${e}` }, ESTADO[e]);
const ir = (r) => { location.hash = r; };
const vacio = (texto, ...accion) => h('div', { class: 'vacio' }, h('p', null, texto), accion);
const coincide = (q, ...xs) => !q || D.sinTildes(xs.join(' ')).includes(D.sinTildes(q));
const intentar = async (f, bien) => { try { await f(); if (bien) tostada(bien); } catch (e) { tostada(e.message, true); } };

// ================= Entrada =================
async function entrada() {
  const hay = await A.hayBoveda();
  const caja = h('div', { class: 'puerta' });
  const marca = h('div', { class: 'marca' }, h('img', { src: 'icons/icono.svg', alt: '', width: 56, height: 56 }), h('h1', null, 'Encargo'));
  const poner = (...x) => caja.replaceChildren(marca, ...x, firma());
  const formulario = (campos, ok, hacer, volver) => {
    const error = h('p', { class: 'error', role: 'alert' }), b = h('button', { class: 'btn primario ancho' }, ok);
    return h('form', {
      onsubmit: async (ev) => {
        ev.preventDefault(); error.textContent = ''; b.disabled = true; b.textContent = 'Un momento…';
        try { await hacer(valores(ev.target)); iniciar(); } catch (e) { error.textContent = e.message; b.disabled = false; b.textContent = ok; }
      },
    }, campos.map(campo), error, b, volver && boton('Volver', volver, 'texto ancho'));
  };
  const probar = boton('Ver con datos de prueba', () => { A.demo(datosDemo()); iniciar(); }, 'texto ancho');
  const inicio = () => poner(h('p', null, 'Territorios, reuniones, publicadores e informes en un solo lugar, cifrados con tu contraseña.'),
    boton('Empezar de cero', nuevo, 'primario ancho'), boton('Entrar a unos datos que ya existen', unirme, 'ancho'), probar);
  const nuevo = () => poner(h('p', null, 'Esta contraseña cifra todo. Nadie puede recuperarla: guárdala en un lugar seguro.'), formulario([
    { n: 'persona', l: 'Tu nombre', req: 1, ayuda: 'Para saber quién hizo cada cambio.' },
    { n: 'c1', l: 'Contraseña', t: 'password', req: 1, minl: MIN, auto: 'new-password', ayuda: `Mínimo ${MIN} caracteres. Cuatro palabras al azar funcionan muy bien.` },
    { n: 'c2', l: 'Repite la contraseña', t: 'password', req: 1, auto: 'new-password' },
  ], 'Crear', async (v) => { if (v.c1 !== v.c2) throw new Error('Las contraseñas no coinciden.'); await A.crear(v.c1, v.persona); }, inicio));
  const unirme = () => poner(h('p', null, 'Pide estos datos a quien administra Encargo.'), formulario([
    { n: 'persona', l: 'Tu nombre', req: 1 },
    { n: 'repo', l: 'Repositorio privado', req: 1, ej: 'usuario/nombre', crudo: 1 },
    { n: 'llave', l: 'Llave de GitHub', t: 'password', req: 1 },
    { n: 'contrasena', l: 'Contraseña de los datos', t: 'password', req: 1, auto: 'current-password' },
  ], 'Entrar', (v) => A.unirse({ ...v, llave: v.llave.trim() }), inicio));
  if (!hay) inicio();
  else poner(formulario([{ n: 'c', l: 'Contraseña', t: 'password', req: 1, auto: 'current-password' }], 'Abrir', (v) => A.desbloquear(v.c)),
    boton('Olvidé la contraseña', async () => {
      if (await confirmar('Borrar los datos de este dispositivo', 'Sin la contraseña no se pueden abrir. Puedes borrarlos de aquí y volver a empezar. Lo que esté en GitHub no se toca.', 'Borrar de este dispositivo')) A.borrarDispositivo();
    }, 'texto ancho'), probar);
  raiz.className = 'entrada'; raiz.replaceChildren(caja);
  if (hay) caja.querySelector('input').focus();
}

// ================= Marco =================
let zona, botonSync;
function iniciar() {
  const enlace = ([id, t]) => h('a', { href: `#${id}`, 'data-nav': id }, h('span', null, t));
  const lateral = SECCIONES.map(([id, t, , subs]) => {
    const a = h('a', { href: `#${id}`, 'data-nav': id }, icono(id), h('span', null, t));
    if (!subs) return a;
    const b = h('button', { type: 'button', 'aria-label': `Desplegar ${t}`, 'aria-expanded': 'false', onclick: () => abrirRama(id, b.getAttribute('aria-expanded') !== 'true') }, icono('abajo'));
    return h('div', { class: 'rama', 'data-rama': id }, a, b, h('div', { class: 'sub', hidden: true }, subs.map(enlace)));
  });
  const inferior = SECCIONES.map(([id, t, uno, subs]) => (subs ? h('details', { 'data-rama': id, name: 'abajo' }, h('summary', null, icono(id), h('span', null, t)), h('div', { onclick: (e) => { e.currentTarget.parentElement.open = false; } }, [[id, uno], ...subs].map(enlace))) : h('a', { href: `#${id}`, 'data-nav': id }, icono(id), h('span', null, t))));
  zona = h('main', { id: 'zona', tabindex: '-1' });
  botonSync = h('button', { type: 'button', class: 'sync', onclick: tocarSync });
  raiz.className = 'marco';
  raiz.replaceChildren(
    h('aside', null, h('a', { class: 'logo', href: '#panel' }, h('img', { src: 'icons/icono.svg', alt: '', width: 34, height: 34 }), 'Encargo'),
      h('nav', { 'aria-label': 'Secciones' }, lateral), firma()),
    h('div', { class: 'columna' },
      h('header', { class: 'barra' }, h('a', { class: 'logo', href: '#panel' }, h('img', { src: 'icons/icono.svg', alt: '', width: 28, height: 28 }), 'Encargo'), botonSync, h('span', { class: 'sep' }),
        soloIcono('candado', S.modo === 'demo' ? 'Salir de la prueba' : 'Bloquear', A.bloquear)),
      zona),
    h('nav', { class: 'abajo', 'aria-label': 'Secciones' }, inferior));
  addEventListener('pointerdown', (e) => document.querySelectorAll('.abajo details[open], .mostrar[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }));
  M.pref.fondo = M.esFondo(S.cfg.fondo) ? S.cfg.fondo : 'hibrido'; M.pref.pedirLlave = formGoogle; M.pref.verCalle = verCalle; M.pref.alCambiar = (fondo) => A.guardarCfg({ fondo });
  A.alCambiar((q) => { pintarSync(); if (q !== 'sync') pintar(); });
  addEventListener('hashchange', () => { ocupado = false; vistaMapa = null; pintar(); scrollTo(0, 0); });
  pintarSync(); pintar();
  if (S.modo === 'real') { A.sincronizar(); vigilar(); }
}
function abrirRama(id, si) {
  document.querySelectorAll('aside .rama').forEach((r) => { const ab = r.dataset.rama === id && si; r.querySelector('.sub').hidden = !ab; r.querySelector('button').setAttribute('aria-expanded', ab); });
}
let rama = null;
function pintar() {
  if (callando) return;
  M.pref.llave = db().ajustes.google?.llave ?? '';
  if (ocupado) { pendiente = true; return; }
  pendiente = false;
  const [r, id, mas] = (location.hash.slice(1) || 'panel').split('/');
  vista = r === 'hoja' ? (id === 'f' ? 'finde' : 'vida') : DENTRO[r] ?? (VISTAS[r] ? r : 'panel');
  const act = document.activeElement, foco = act?.id === 'buscar' ? act.selectionStart : null;
  zona.replaceChildren(...[(VISTAS[r] ?? VISTAS.panel)(id, mas)].flat(Infinity).filter(Boolean));
  if (foco != null) { const b = document.getElementById('buscar'); b?.focus(); b?.setSelectionRange(foco, foco); }
  document.querySelectorAll('[data-nav]').forEach((a) => (a.dataset.nav === vista ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const nueva = SECCIONES.find(([s, , , subs]) => s === vista || subs?.some(([x]) => x === vista))?.[0];
  document.querySelectorAll('[data-rama]').forEach((x) => x.classList.toggle('dentro', x.dataset.rama === nueva));
  if (nueva !== rama) { rama = nueva; abrirRama(rama, true); }
}
// Guarda sin volver a dibujar la pantalla, para no quitarle el teclado a quien está escribiendo.
const callado = (f) => { callando = true; try { intentar(f); } finally { callando = false; } };
const CAMPO = 'input, select, textarea';
const cuidar = (el) => { el.addEventListener('focusin', (e) => { ocupado = e.target.matches(CAMPO); }); el.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (el.isConnected && !(el.contains(a) && a.matches(CAMPO)) && !document.querySelector('dialog[open]')) soltar(); }, 250)); return el; };
const soltar = () => { ocupado = false; if (pendiente) pintar(); };

function pintarSync() {
  const T = { demo: 'Datos de prueba', local: 'Solo en este dispositivo', pendiente: 'Por guardar', subiendo: 'Guardando…', listo: 'Guardado en GitHub', sinred: 'Sin conexión', error: 'No se pudo guardar', clave: 'Falta la contraseña nueva' };
  botonSync.className = `sync ${S.sync}`; botonSync.title = S.aviso || (S.hora ? `Última vez: ${S.hora.toLocaleTimeString('es-CR')}` : '');
  botonSync.replaceChildren(icono('nube'), h('span', null, T[S.sync]));
}
async function tocarSync() {
  if (S.modo === 'demo') return tostada('En la prueba nada se guarda: al salir se borra.');
  if (S.sync === 'local') return ir('ajustes');
  if (S.sync === 'clave') return ventana({ titulo: 'Contraseña nueva', intro: 'La contraseña cambió en otro dispositivo. Escríbela para seguir sincronizando.', ok: 'Continuar', campos: [{ n: 'c', l: 'Contraseña nueva', t: 'password', req: 1 }], hacer: async (v) => { await A.sincronizar(v.c); if (S.sync !== 'listo') throw new Error(S.aviso); } });
  await A.sincronizar();
  S.sync === 'listo' ? tostada('Todo está al día.') : S.aviso && tostada(S.aviso, true);
}
function vigilar() {
  let toque = Date.now();
  const revisar = () => { if (S.cfg.bloqueo && Date.now() - toque > S.cfg.bloqueo * 60000) { A.bloquear(); return true; } };
  for (const e of ['pointerdown', 'keydown', 'scroll']) addEventListener(e, () => { if (!revisar()) toque = Date.now(); }, { passive: true, capture: true });
  setInterval(revisar, 15000);
  setInterval(() => { if (!document.hidden) A.sincronizar(); }, 120000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !revisar()) A.sincronizar(); });
  addEventListener('online', () => A.sincronizar());
}
const cabecera = (t, ...acc) => h('div', { class: 'cabeza' }, h('h1', null, t), h('span', { class: 'sep' }), acc);
const buscador = (o, alEscribir) => h('input', { id: 'buscar', type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar', value: o.q, oninput: (e) => { o.q = e.target.value; alEscribir(); } });
const elegir = (o, k, etiqueta, op, cambio) => { const s = h('select', { 'aria-label': etiqueta, onchange: (e) => { o[k] = e.target.value; cambio(); } }, op.map(([v, t]) => h('option', { value: v }, t))); s.value = o[k]; return s; };

// ================= Google =================
async function formGoogle() {
  const g = db().ajustes.google;
  const r = await ventana({
    titulo: 'Google Maps dentro de Encargo', intro: 'Google pide una llave propia con facturación activada. Los pasos están en el README. Sin llave ya tienes satélite con calles, y la personita abre la vista de calle de Google en otra pestaña.', ok: 'Guardar llave',
    campos: [{ n: 'llave', l: 'Llave de Google Maps', t: 'password', v: g?.llave, req: 1, ayuda: 'Limítala a la dirección de esta página y ponle un tope diario. Se guarda cifrada y la comparten los encargados.' }],
    extra: g?.llave && { texto: 'Quitar llave', hacer: async () => { M.pref.fondo = 'hibrido'; M.pref.alCambiar('hibrido'); await A.guardar('ajustes', { id: 'google', llave: '' }); } },
    hacer: async (v) => { M.pref.llave = v.llave.trim(); const antes = ocupado; ocupado = true; await A.guardar('ajustes', { id: 'google', llave: M.pref.llave }); ocupado = antes; },
  });
  return !!r;
}
function verCalle(lat, lng) {
  if (!M.pref.llave) { if (!open(urlCalle(lat, lng), '_blank', 'noopener,noreferrer')) tostada('Se abrió la vista de calle en otra pestaña.'); return; }
  const marco = h('iframe', { src: urlCalleDentro(lat, lng, M.pref.llave), title: 'Vista de calle de Google', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' });
  const d = h('dialog', { class: 'calle', onclose: () => d.remove() }, h('div', null, h('header', null, h('h2', null, 'Vista de calle'), h('span', { class: 'sep' }), h('a', { class: 'btn', href: urlCalle(lat, lng), target: '_blank', rel: 'noopener noreferrer' }, 'Abrir en Google Maps'), soloIcono('cerrar', 'Cerrar', () => d.close())), marco));
  document.body.append(d); d.showModal();
}

// ================= Panel =================
function panel() {
  const ix = Object.values(D.indice(db())).sort((a, b) => D.porNumero(a.t, b.t));
  const reuniones = R.enPanel();
  if (!ix.length) return [cabecera('Panel'), reuniones, vacio('Todavía no hay territorios. Crea el primero y dibuja su límite en el mapa.', boton('Crear territorio', () => formTerritorio(), 'primario', 'mas'))];
  const cuenta = (e) => ix.filter((x) => x.estado === e).length;
  const conMapa = ix.filter((x) => x.t.limite?.length > 2);
  const el = h('div', { class: 'mapa maestro', role: 'region', 'aria-label': 'Mapa de todos los territorios' });
  const capas = [];
  const resaltar = () => {
    for (const c of capas) { const si = !filtros.panel || c.e === filtros.panel; c.p.setStyle({ opacity: si ? 1 : 0.25, fillOpacity: si ? 0.32 : 0.04 }); c.r.setOpacity(si ? 1 : 0.25); }
    leyenda.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.e === filtros.panel));
  };
  const leyenda = h('div', { class: 'leyenda', role: 'group', 'aria-label': 'Resaltar en el mapa' }, ['libre', 'entregado', 'vencido'].map((e) => h('button', { type: 'button', class: e, 'data-e': e, onclick: () => { filtros.panel = filtros.panel === e ? '' : e; resaltar(); } },
    h('b', null, String(cuenta(e))), { libre: 'Libres', entregado: 'Entregados', vencido: 'Vencidos' }[e])));
  requestAnimationFrame(() => {
    if (!el.isConnected) return;
    const m = M.crearMapa(el, conMapa.flatMap((x) => x.t.limite), { fondoEn: 'bottomleft' });
    for (const x of conMapa) {
      const p = M.area(x.t.limite, M.COLOR[x.estado]).addTo(m).on('click', () => { if (!m._viendoCalle) ir(`t/${x.t.id}`); }).bindTooltip(document.createTextNode(`${x.t.numero}. ${x.t.nombre}`), { sticky: true });
      capas.push({ p, r: M.rotulo(x.t.limite, x.t.numero, x.estado).addTo(m), e: x.estado });
    }
    resaltar();
  });

  const desde = { servicio: D.inicioAnoServicio(), 6: D.sumar(D.hoy(), -182), 12: D.sumar(D.hoy(), -365) }[filtros.periodo];
  const cuentan = ix.filter((x) => x.t.estadistica !== false);
  const trabajados = cuentan.filter((x) => x.ultimo && x.ultimo >= desde).length;
  const fila = (x, dato, accion) => h('li', null, h('a', { href: `#t/${x.t.id}` }, placa(x.t), h('span', null, h('b', null, x.t.nombre), h('small', null, dato))), accion);
  const venc = ix.filter((x) => x.estado === 'vencido').sort((a, b) => a.vence.localeCompare(b.vence));
  const pronto = ix.filter((x) => x.estado === 'entregado' && D.dias(D.hoy(), x.vence) <= 14).sort((a, b) => a.vence.localeCompare(b.vence));
  const libres = cuentan.filter((x) => x.estado === 'libre').sort((a, b) => b.sinTrabajar - a.sinTrabajar);
  const bloque = (t, xs, f, nada) => h('section', null, h('h2', null, t), xs.length ? h('ul', { class: 'filas' }, xs.slice(0, 6).map(f)) : h('p', { class: 'nada' }, nada));
  const dobles = ix.filter((x) => x.abiertas.length > 1);
  return [cabecera(db().ajustes.general.congregacion || 'Panel', boton('Entregar territorio', () => formEntregar(), 'primario', 'entregas')),
    dobles.length > 0 && h('p', { class: 'alerta' }, `Hay territorios entregados a dos personas a la vez: ${dobles.map((x) => x.t.numero).join(', ')}. Ábrelos y devuelve la entrega que sobra.`),
    h('div', { class: 'panel' },
      h('div', { class: 'principal' }, h('div', { class: 'conleyenda' }, el, leyenda),
        h('div', { class: 'avance' }, h('div', null, h('b', null, `${trabajados} de ${cuentan.length}`), ' trabajados'),
          elegir(filtros, 'periodo', 'Periodo', [['servicio', 'en este año de servicio'], ['6', 'en los últimos 6 meses'], ['12', 'en los últimos 12 meses']], pintar),
          h('progress', { max: cuentan.length || 1, value: trabajados, 'aria-label': 'Territorios trabajados' }))),
      h('div', { class: 'pendientes' }, reuniones,
        bloque('Vencidos', venc, (x) => fila(x, `${nombre(x.abiertas[0].hermano)}, venció hace ${plural(D.dias(x.vence), 'día', 'días')}`, boton('Copiar aviso', () => aviso(x))), 'Nadie tiene territorios vencidos.'),
        pronto.length > 0 && bloque('Vencen pronto', pronto, (x) => fila(x, `${nombre(x.abiertas[0].hermano)}, vence el ${fecha(x.vence)}`, boton('Copiar aviso', () => aviso(x))), ''),
        bloque('Toca trabajar', libres, (x) => fila(x, hace(x.sinTrabajar), boton('Entregar', () => formEntregar(x.t.id))), 'Todos los territorios están entregados.')))];
}
function aviso(x) {
  const a = x.abiertas[0];
  const txt = `Hola, ${nombre(a.hermano).split(' ')[0]}. Tienes el territorio ${x.t.numero} (${x.t.nombre}) desde el ${fecha(a.entregado)}. ${x.estado === 'vencido' ? 'Ya se cumplió el tiempo' : `El tiempo se cumple el ${fecha(x.vence)}`}. ¿Me avisas si lo terminaste o si necesitas más días? Gracias.`;
  intentar(() => navigator.clipboard.writeText(txt).catch(() => { throw new Error('El navegador no dejó copiar.'); }), 'Aviso copiado. Pégalo en el chat del hermano.');
}

// ================= Territorios =================
function territorios() {
  const f = filtros.t, ix = Object.values(D.indice(db())).sort((a, b) => D.porNumero(a.t, b.t));
  const lado = h('div', { class: 'capas' }), el = h('div', { class: 'mapa grande', role: 'region', 'aria-label': 'Mapa de territorios' }), pista = h('p', { class: 'pista', role: 'status' }), barra = h('div', { class: 'herramientas' });
  const tipos = [...D.lista(db(), 'tipos'), { id: '', nombre: 'Sin tipo', color: '#6b7075' }];
  const delTipo = (x) => (tipos.some((t) => t.id === x.t.tipo) ? x.t.tipo : '');
  const pasa = (x) => (!f.estado || x.estado === f.estado) && coincide(f.q, x.t.numero, x.t.nombre, x.t.etiquetas, x.t.salidas, x.abiertas.map((a) => nombre(a.hermano)));
  let m, capa;
  const pintarMapa = () => {
    if (!m) return;
    capa?.remove(); capa = M.grupo().addTo(m);
    for (const x of ix) {
      if (!(x.t.limite?.length > 2) || f.ocultos.has(delTipo(x)) || !pasa(x)) continue;
      const c = f.color === 'tipo' ? tipo(x.t).color : f.color === 'tiempo' ? TIEMPO.find(([n]) => x.sinTrabajar <= n)[1] : M.COLOR[x.estado];
      M.area(x.t.limite, c, { fillOpacity: 0.28 }).addTo(capa).on('click', () => { if (!ocupado && !m._viendoCalle) ir(`t/${x.t.id}`); }).bindTooltip(document.createTextNode(`${x.t.numero}. ${x.t.nombre}, ${ESTADO[x.estado].toLowerCase()}`), { sticky: true });
      M.rotulo(x.t.limite, x.t.numero, '', c).addTo(capa);
    }
  };
  const listar = () => {
    lado.replaceChildren(...tipos.map((t) => {
      const todos = ix.filter((x) => delTipo(x) === t.id), xs = todos.filter(pasa);
      if (!todos.length && !t.id) return null;
      const oculto = f.ocultos.has(t.id), ojo = soloIcono(oculto ? 'ojono' : 'ojo', `${oculto ? 'Mostrar' : 'Ocultar'} ${t.nombre} en el mapa`, () => { oculto ? f.ocultos.delete(t.id) : f.ocultos.add(t.id); listar(); });
      return h('div', { class: `grupo ${oculto ? 'apagado' : ''}` }, ojo, h('details', { open: !f.cerrados.has(t.id), ontoggle: (e) => (e.target.open ? f.cerrados.delete(t.id) : f.cerrados.add(t.id)) },
        h('summary', null, h('i', { style: { '--c': t.color } }), h('b', null, t.nombre), h('span', { class: 'dato' }, String(xs.length))),
        xs.length ? h('ul', { class: 'filas' }, xs.map((x) => h('li', null, h('a', { href: `#t/${x.t.id}` }, placa(x.t), h('span', null, h('b', null, x.t.nombre), h('small', null, x.estado === 'libre' ? hace(x.sinTrabajar) : `${nombre(x.abiertas[0].hermano)}, vence ${fecha(x.vence)}`)), chip(x.estado)))))
          : h('p', { class: 'nada' }, todos.length ? 'Ninguno coincide.' : 'Todavía no hay.')));
    }).filter(Boolean));
    pintarMapa();
  };
  const leyenda = h('span', { class: 'clave' }), clave = () => leyenda.replaceChildren(...(f.color === 'tiempo' ? TIEMPO.map(([, c, n]) => h('span', null, h('i', { style: { '--c': c } }), n)) : []));
  const normal = () => { clave(); pista.textContent = ''; barra.replaceChildren(boton('Dibujar territorio nuevo', nuevo, 'primario', 'lapiz'), elegir(f, 'color', 'Colores del mapa', [['tipo', 'Color por tipo'], ['estado', 'Color por estado'], ['tiempo', 'Color por última vez']], () => { pintarMapa(); clave(); }), leyenda, m ? M.botonUbicar(m) : ''); };
  function nuevo() {
    ocupado = true; if (m.getZoom() < 13) tostada('Acércate a la zona antes de dibujar, o búscala por nombre.');
    const ok = boton('Listo', async () => { if (await formTerritorio(null, ed.puntos(), () => { ed.cerrar(); ocupado = false; })) return; }, 'primario');
    const ed = M.editarLimite(m, [], '#1c2b33', (n) => { ok.disabled = n < 3; }, ix.flatMap((x) => x.t.limite ?? []));
    pista.textContent = 'Toca cada esquina del territorio. Los puntos se pegan a las esquinas de los vecinos.';
    barra.replaceChildren(ok, soloIcono('deshacer', 'Deshacer', () => ed.deshacer()), boton('Cancelar', () => { ed.cerrar(); normal(); soltar(); }));
  }
  requestAnimationFrame(() => {
    if (!el.isConnected) return;
    m = M.crearMapa(el, ix.flatMap((x) => x.t.limite ?? []), { buscar: true });
    if (vistaMapa?.id === 'todos') m.setView(vistaMapa.c, vistaMapa.z, { animate: false });
    m.on('moveend', () => { if (el.isConnected) vistaMapa = { id: 'todos', c: m.getCenter(), z: m.getZoom() }; });
    pintarMapa(); normal();
  });
  listar();
  return [cabecera('Territorios', boton('Nuevo sin mapa', () => formTerritorio(), '', 'mas')),
    h('div', { class: 'explorador' }, h('div', { class: 'lista' }, h('div', { class: 'filtros' }, buscador(f, listar), elegir(f, 'estado', 'Estado', [['', 'Todos'], ...Object.entries(ESTADO)], listar)), lado), h('div', { class: 'principal' }, el, pista, barra))];
}
async function formTerritorio(t, limite = [], antes) {
  const id = t?.id ?? A.nuevoId();
  const sigue = 1 + Math.max(0, ...D.lista(db(), 'territorios').map((x) => parseInt(x.numero, 10) || 0));
  const r = await ventana({
    titulo: t ? 'Editar territorio' : 'Nuevo territorio', ok: t ? 'Guardar' : 'Crear',
    campos: [{ n: 'numero', l: 'Número', v: t?.numero ?? sigue, req: 1 }, { n: 'nombre', l: 'Nombre', v: t?.nombre, req: 1 },
      { n: 'tipo', l: 'Tipo', t: 'select', v: t?.tipo, op: D.lista(db(), 'tipos').map((x) => [x.id, x.nombre]) },
      { n: 'etiquetas', l: 'Etiquetas', v: t?.etiquetas, ayuda: 'Separadas por coma. Por ejemplo: A pie, En carro.' },
      { n: 'salidas', l: 'Lugares de salida', v: t?.salidas, ayuda: 'Separados por coma. Se usarán en el programa de salidas.' },
      { n: 'notas', l: 'Notas', t: 'area', v: t?.notas },
      { n: 'estadistica', l: 'Contar en las estadísticas', t: 'check', v: t?.estadistica !== false }],
    extra: t && { texto: 'Eliminar', hacer: () => eliminarTerritorio(t) },
    hacer: async (v) => {
      if (D.lista(db(), 'territorios').some((x) => x.id !== id && D.sinTildes(x.numero) === D.sinTildes(v.numero))) throw new Error(`Ya existe un territorio con el número ${v.numero}.`);
      antes?.();
      await A.guardar('territorios', { limite, trazos: [], ...(db().territorios[id] ?? {}), id, ...v });
    },
  });
  if (r && !t) ir(`t/${id}`);
  return r;
}
async function eliminarTerritorio(t) {
  const de = (c) => D.lista(db(), c).filter((x) => x.territorio === t.id).map((x) => [c, x.id]);
  const as = de('asignaciones'), ds = de('direcciones');
  if (!await confirmar(`Eliminar el territorio ${t.numero}`, `También se eliminan su historial (${plural(as.length, 'entrega', 'entregas')}) y ${plural(ds.length, 'dirección', 'direcciones')}. No se puede deshacer.`, 'Eliminar')) return;
  await A.borrar([['territorios', t.id], ...as, ...ds]); ir('territorios'); tostada('Territorio eliminado');
}

function territorio(id) {
  const x = D.indice(db())[id];
  if (!x) return [vacio('Este territorio ya no existe.', h('a', { class: 'btn', href: '#territorios' }, 'Ver territorios'))];
  const { t } = x, dirs = D.lista(db(), 'direcciones').filter((d) => d.territorio === id).sort((a, b) => a.texto.localeCompare(b.texto, 'es', { numeric: true }));
  const el = h('div', { class: 'mapa', role: 'region', 'aria-label': `Mapa del territorio ${t.numero}` }), barra = h('div', { class: 'herramientas' }), pista = h('p', { class: 'pista', role: 'status' });
  let m;
  requestAnimationFrame(() => {
    if (!el.isConnected) return;
    const vecinos = D.lista(db(), 'territorios').filter((y) => y.id !== id && y.limite?.length > 2);
    const conLimite = t.limite?.length > 2;
    m = M.crearMapa(el, conLimite ? t.limite : vecinos.flatMap((y) => y.limite), { buscar: true });
    if (vistaMapa?.id === id) m.setView(vistaMapa.c, vistaMapa.z, { animate: false });
    m.on('moveend', () => { if (el.isConnected) vistaMapa = { id, c: m.getCenter(), z: m.getZoom() }; });
    const propia = conLimite ? M.area(t.limite, M.COLOR[x.estado], { interactive: false, fillOpacity: 0.06, weight: 4 }).addTo(m) : null;
    const G = {
      sombra: M.grupo(conLimite ? [M.sombra(t.limite)] : []),
      vecinos: M.grupo(vecinos.flatMap((y) => [M.area(y.limite, '#77858c', { weight: 1.5, fillOpacity: 0.05, interactive: false }), M.rotulo(y.limite, y.numero, 'vecino')])),
      dibujos: M.grupo((t.trazos ?? []).map((q) => M.trazo(q))),
      direcciones: M.grupo(dirs.filter((d) => d.lat != null).map((d) => M.senal(d).on('click', () => { if (!ocupado) formDireccion(d, marcar); }))),
    };
    const mostrar = () => { for (const k in G) ver[k] ? G[k].addTo(m) : G[k].remove(); };
    mostrar();
    const mostrador = () => h('details', { class: 'mostrar' }, h('summary', { class: 'btn' }, icono('ojo'), 'Mostrar'), h('div', null, [['direcciones', 'Direcciones'], ['dibujos', 'Dibujos y letreros'], ['vecinos', 'Territorios vecinos'], ['sombra', 'Oscurecer lo de afuera']].map(([k, n]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: ver[k], onchange: (e) => { ver[k] = e.target.checked; mostrar(); } }), n))));

    const nuevaDireccion = (p) => formDireccion({ territorio: id, lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) });
    const pedirTexto = async () => (await ventana({ titulo: 'Letrero en el mapa', ok: 'Poner', campos: [{ n: 'x', l: 'Texto', req: 1, ej: 'No trabajar esta calle' }] }))?.x;
    const normal = () => {
      pista.textContent = '';
      barra.replaceChildren(boton(conLimite ? 'Corregir límite' : 'Dibujar límite', limite, '', 'lapiz'), boton('Marcar casa', () => marcar(), '', 'pin'), boton('Dibujar', figuras, '', 'figuras'), mostrador(), M.botonUbicar(m));
    };
    const modo = (texto, ...b) => { ocupado = true; pista.textContent = texto; barra.replaceChildren(...b); };
    const fin = () => { normal(); soltar(); };
    function limite() {
      propia?.remove(); G.sombra.remove();
      const ok = boton('Guardar límite', async () => {
        const p = ed.puntos(); ed.cerrar(); ocupado = false;
        await intentar(() => A.guardar('territorios', { ...db().territorios[id], limite: p }), p.length ? 'Límite guardado' : 'Límite quitado');
      }, 'primario');
      const ed = M.editarLimite(m, t.limite ?? [], M.COLOR[x.estado], (n) => { ok.disabled = n > 0 && n < 3; }, vecinos.flatMap((y) => y.limite));
      modo('Toca el mapa para agregar puntos. Arrastra un punto para moverlo y tócalo para quitarlo.', ok, soloIcono('deshacer', 'Deshacer', () => ed.deshacer()), boton('Cancelar', () => { ed.cerrar(); propia?.addTo(m); mostrar(); fin(); }));
    }
    function marcar(d, punto) { // d: dirección que se está moviendo
      const p = punto ?? (d?.lat != null ? [d.lat, d.lng] : m.getCenter());
      if (m.getZoom() < 18) m.setView(p, 19, { animate: false });
      const k = M.mira(m, p), donde = () => { const q = k.donde(); return { lat: +q.lat.toFixed(6), lng: +q.lng.toFixed(6) }; };
      modo('Arrastra la marca hasta la casa, o toca la casa en el mapa.', boton('Aquí es', async () => {
        const q = donde(); k.cerrar();
        if (d) { ocupado = false; await intentar(() => A.guardar('direcciones', { ...db().direcciones[d.id], ...q }), 'Marca movida'); } else { fin(); nuevaDireccion(q); }
      }, 'primario', 'pin'), boton('Ver la calle', () => { const q = donde(); verCalle(q.lat, q.lng); }, '', 'persona'), boton('Cancelar', () => { k.cerrar(); fin(); }));
    }
    function figuras() {
      let color = '#d1401f'; G.dibujos.remove();
      const TOOLS = [['raya', 'Mano alzada', 'Dibuja con el dedo o el ratón. Para mover el mapa, elige Mover.'], ['linea', 'Línea', 'Toca cada punto de la línea y luego Terminar.'], ['area', 'Área', 'Toca cada esquina y luego Terminar.'], ['rect', 'Rectángulo', 'Arrastra de una esquina a la otra.'], ['circulo', 'Círculo', 'Arrastra desde el centro hacia afuera.'], ['texto', 'Letrero', 'Toca donde va el letrero.'], ['mover', 'Mover', 'Mueve el mapa con el dedo.'], ['borrar', 'Borrar', 'Toca la figura que quieres borrar.']];
      const acabar = boton('Terminar', () => ed.terminar());
      const ed = M.dibujar(m, t.trazos ?? [], { color: () => color, pedirTexto, alCambiar: (e) => { acabar.hidden = !e.enCurso; acabar.disabled = !e.listo; } });
      const tintas = h('span', { class: 'tintas', role: 'group', 'aria-label': 'Color' }, [['#d1401f', 'Rojo'], ['#1f8a5b', 'Verde'], ['#2f6fb5', 'Azul'], ['#1c2b33', 'Negro']].map(([c, n], i) => h('button', { type: 'button', style: { '--c': c }, 'aria-label': n, 'aria-pressed': String(!i), onclick: (e) => { color = c; tintas.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === e.currentTarget)); } })));
      const sel = h('div', { class: 'opciones', role: 'group', 'aria-label': 'Herramienta' }, TOOLS.map(([k, n, ayuda], i) => h('button', { type: 'button', 'aria-pressed': String(!i), onclick: (e) => { ed.usar(k); pista.textContent = ayuda; sel.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === e.currentTarget)); } }, n)));
      modo(TOOLS[0][2], sel, tintas, acabar, soloIcono('deshacer', 'Deshacer', ed.deshacer), boton('Guardar dibujo', async () => {
        const q = ed.figuras(); ed.cerrar(); ocupado = false;
        await intentar(() => A.guardar('territorios', { ...db().territorios[id], trazos: q }), 'Dibujo guardado');
      }, 'primario'), boton('Cancelar', () => { ed.cerrar(); mostrar(); fin(); }));
    }
    M.menu(m, (p) => !ocupado && [['Marcar casa aquí', () => marcar(null, p)], ['Ver la calle', () => verCalle(p.lat.toFixed(6), p.lng.toFixed(6))],
      ['Poner letrero aquí', async () => { const texto = await pedirTexto(); if (texto) await A.guardar('territorios', { ...db().territorios[id], trazos: [...(db().territorios[id].trazos ?? []), { k: 'texto', c: '#d1401f', p: [[+p.lat.toFixed(6), +p.lng.toFixed(6)]], x: texto }] }); }],
      ['Centrar aquí', () => m.panTo(p)], ['Ver todo el territorio', () => m.encuadrar()], ['Abrir en Google Maps', M.googleMaps(p.lat.toFixed(6), p.lng.toFixed(6))]]);
    mover = marcar; normal();
  });

  let mover; const moverDesdeLista = (d) => mover?.(d);
  const dato = (k, v) => v && [h('dt', null, k), h('dd', null, v)];
  return [h('div', { class: 'cabeza' }, h('a', { class: 'btn icono', href: '#territorios', 'aria-label': 'Volver a territorios' }, icono('atras')), placa(t, true), h('h1', null, t.nombre), chip(x.estado), h('span', { class: 'sep' }), h('a', { class: 'btn', href: `#imprimir/${id}` }, icono('imprimir'), 'Imprimir'), boton('Editar', () => formTerritorio(t), '', 'lapiz')),
    h('div', { class: 'detalle' }, h('div', { class: 'principal' }, el, pista, barra),
      h('div', { class: 'pendientes' },
        h('section', { class: `situacion ${x.estado}` }, x.abiertas.length
          ? x.abiertas.map((a) => h('div', null, h('p', null, 'Lo tiene ', h('b', null, nombre(a.hermano)), ` desde el ${fecha(a.entregado)}. ${x.estado === 'vencido' ? 'Venció' : 'Vence'} el ${fecha(D.sumar(a.entregado, db().ajustes.general.diasLimite))}.`), h('div', { class: 'botones' }, boton('Devolver', () => formDevolver(a), 'primario'), boton('Copiar aviso', () => aviso({ ...x, abiertas: [a] })))))
          : [h('p', null, `${hace(x.sinTrabajar)}.`), boton('Entregar', () => formEntregar(id), 'primario', 'entregas')]),
        (t.etiquetas || t.salidas || t.notas) && h('dl', null, dato('Tipo', tipo(t).nombre), dato('Etiquetas', t.etiquetas), dato('Lugares de salida', t.salidas), dato('Notas', t.notas)),
        h('section', null, h('div', { class: 'cabeza chica' }, h('h2', null, 'Direcciones'), h('span', { class: 'sep' }), boton('Agregar', () => formDireccion({ territorio: id }), '', 'mas')),
          dirs.length ? h('ul', { class: 'filas' }, dirs.map((d) => filaDireccion(d, false, moverDesdeLista))) : h('p', { class: 'nada' }, 'Ninguna dirección marcada.')),
        h('section', null, h('h2', null, 'Historial'), x.as.length ? h('ul', { class: 'filas' }, x.as.map((a) => filaHistorial(a))) : h('p', { class: 'nada' }, 'Todavía no se ha entregado.'))))];
}
const filaHistorial = (a, conT) => h('li', null, h('button', { type: 'button', class: 'fila', onclick: () => formCorregir(a) }, conT && placa(db().territorios[a.territorio]),
  h('span', null, h('b', null, nombre(a.hermano)), h('small', null, `${fecha(a.entregado)} a ${a.devuelto ? fecha(a.devuelto) : 'hoy'}${a.notas ? `. ${a.notas}` : ''}`)), h('span', { class: 'dato' }, !a.devuelto ? 'En uso' : a.trabajado ? 'Trabajado' : 'Sin terminar')));

// ================= Entregas =================
const activos = (incluye) => D.lista(db(), 'hermanos').filter((x) => (x.activo && !x.estado) || x.id === incluye).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
async function formEntregar(id) {
  const libres = Object.values(D.indice(db())).filter((x) => !x.abiertas.length).sort((a, b) => b.sinTrabajar - a.sinTrabajar || D.porNumero(a.t, b.t));
  if (!libres.length) return tostada('No hay territorios libres.', true);
  if (!activos().length) { tostada('Primero agrega a los hermanos que reciben territorios.', true); return ir('hermanos'); }
  const r = await ventana({
    titulo: 'Entregar territorio', ok: 'Entregar',
    campos: [{ n: 'territorio', l: 'Territorio', t: 'select', v: id ?? libres[0].t.id, op: libres.map((x) => [x.t.id, `${x.t.numero}. ${x.t.nombre} (${hace(x.sinTrabajar).toLowerCase()})`]), ayuda: 'Primero salen los que llevan más tiempo sin trabajarse.' },
      { n: 'hermano', l: 'Hermano', t: 'select', op: [['', 'Elige a quién'], ...activos().map((x) => [x.id, x.nombre])], req: 1 },
      { n: 'entregado', l: 'Fecha de entrega', t: 'date', v: D.hoy(), max: D.hoy(), req: 1 }, { n: 'notas', l: 'Notas', v: '' }],
    hacer: async (v) => {
      if (D.indice(db())[v.territorio]?.abiertas.length !== 0) throw new Error('Otra persona acaba de entregar este territorio. Elige otro.');
      await A.guardar('asignaciones', { id: A.nuevoId(), ...v, devuelto: null, trabajado: false });
    },
  });
  if (r) tostada('Territorio entregado');
}
async function formDevolver(a) {
  const r = await ventana({
    titulo: `Devolver el territorio ${db().territorios[a.territorio].numero}`, ok: 'Devolver',
    campos: [{ n: 'devuelto', l: 'Fecha de devolución', t: 'date', v: D.hoy(), min: a.entregado, max: D.hoy(), req: 1 },
      { n: 'trabajado', l: 'Se trabajó completo', t: 'check', v: true, ayuda: 'Si no, vuelve a quedar entre los que toca trabajar.' }, { n: 'notas', l: 'Notas', v: a.notas }],
    hacer: (v) => A.guardar('asignaciones', { ...a, ...v }),
  });
  if (r) tostada('Territorio devuelto');
}
const formCorregir = (a) => ventana({
  titulo: 'Corregir entrega', intro: a.por ? `Último cambio: ${a.por}.` : null,
  campos: [{ n: 'hermano', l: 'Hermano', t: 'select', v: a.hermano, op: activos(a.hermano).map((x) => [x.id, x.nombre]) }, { n: 'entregado', l: 'Entregado', t: 'date', v: a.entregado, max: D.hoy(), req: 1 },
    { n: 'devuelto', l: 'Devuelto', t: 'date', v: a.devuelto, max: D.hoy(), ayuda: 'Vacío si todavía lo tiene.' }, { n: 'trabajado', l: 'Se trabajó completo', t: 'check', v: a.trabajado }, { n: 'notas', l: 'Notas', v: a.notas }],
  extra: { texto: 'Eliminar', hacer: async () => { if (await confirmar('Eliminar esta entrega', 'Se quita del historial del territorio. No se puede deshacer.', 'Eliminar')) await A.borrar([['asignaciones', a.id]]); } },
  hacer: (v) => { if (v.devuelto && v.devuelto < v.entregado) throw new Error('La devolución no puede ser antes de la entrega.'); return A.guardar('asignaciones', { ...a, ...v, hermano: v.hermano || a.hermano, devuelto: v.devuelto || null }); },
});
function entregas() {
  const f = filtros.e, ix = D.indice(db()), ul = h('ul', { class: 'filas tabla' });
  const listar = () => {
    const ab = f.ver === 'abiertas';
    const xs = D.lista(db(), 'asignaciones').filter((a) => ix[a.territorio] && !a.devuelto === ab && coincide(f.q, nombre(a.hermano), ix[a.territorio].t.numero, ix[a.territorio].t.nombre))
      .sort((a, b) => (ab ? a.entregado.localeCompare(b.entregado) : b.devuelto.localeCompare(a.devuelto)));
    ul.replaceChildren(...xs.slice(0, 300).map((a) => {
      if (!ab) return filaHistorial(a, true);
      const x = ix[a.territorio], v = D.dias(D.hoy(), D.sumar(a.entregado, db().ajustes.general.diasLimite));
      return h('li', null, h('a', { href: `#t/${x.t.id}` }, placa(x.t), h('span', null, h('b', null, nombre(a.hermano)), h('small', null, `${x.t.nombre}, desde el ${fecha(a.entregado)}`)), h('span', { class: `dato ${v < 0 ? 'mal' : ''}` }, v < 0 ? `Venció hace ${plural(-v, 'día', 'días')}` : v ? `Faltan ${plural(v, 'día', 'días')}` : 'Vence hoy')), boton('Devolver', () => formDevolver(a)));
    }));
    if (!xs.length) ul.append(h('li', { class: 'nada' }, f.q ? 'Nada coincide con la búsqueda.' : ab ? 'No hay territorios entregados ahora.' : 'Todavía no hay entregas terminadas.'));
  };
  listar();
  return [cabecera('Entregas', boton('Entregar territorio', () => formEntregar(), 'primario', 'mas')), h('div', { class: 'filtros' }, buscador(f, listar), elegir(f, 'ver', 'Ver', [['abiertas', 'Entregados ahora'], ['historial', 'Historial']], listar)), ul];
}

// ================= Direcciones =================
const filaDireccion = (d, conT, mover) => h('li', null, h('button', { type: 'button', class: 'fila', onclick: () => formDireccion(d, mover) }, h('span', { class: `senal ${d.estado}` }),
  h('span', null, h('b', null, [d.numero, d.texto].filter(Boolean).join(', ')), h('small', null, [LUGAR[d.estado], d.clase, conT && `territorio ${db().territorios[d.territorio]?.numero ?? 'sin asignar'}`, d.notas].filter(Boolean).join(', '))), h('span', { class: 'dato' }, d.visitas?.length ? `${d.visitas[0].r}, ${fecha(d.visitas[0].f)}` : fecha(d.fecha))));
const VISITA = ['Visitada', 'No había nadie', 'Pendiente', 'Comentario'];
async function formVisita(id) {
  const d = db().direcciones[id];
  await ventana({ titulo: 'Visitas y comentarios', intro: d.visitas?.length ? h('span', { class: 'visitas' }, d.visitas.map((v) => h('span', null, h('b', null, `${v.r}, ${fecha(v.f)}`), v.x && ` ${v.x}`, h('small', null, v.por)))) : 'Todavía no hay nada anotado.', ok: 'Agregar',
    campos: [{ n: 'r', l: 'Qué anotar', t: 'select', op: VISITA.map((v) => [v, v]) }, { n: 'f', l: 'Fecha', t: 'date', v: D.hoy(), max: D.hoy(), req: 1 }, { n: 'x', l: 'Comentario', t: 'area', ayuda: 'Sobre el lugar, no sobre las personas. Por ejemplo: la entrada es por atrás.' }],
    extra: d.visitas?.length && { texto: 'Borrar la última', hacer: () => A.guardar('direcciones', { ...db().direcciones[id], visitas: db().direcciones[id].visitas.slice(1) }) },
    hacer: (v) => { const x = db().direcciones[id]; return A.guardar('direcciones', { ...x, visitas: [{ ...v, por: S.cfg.persona }, ...(x.visitas ?? [])].sort((a, b) => b.f.localeCompare(a.f)) }); } });
}
function formDireccion(d, mover) {
  const cerrarY = (f) => async (form) => { form.closest('dialog').close(); f(); };
  return ventana({
    titulo: d.id ? 'Editar dirección' : 'Agregar dirección', intro: 'Anota solo lo necesario para ubicar el lugar. Evita nombres y datos personales.',
    campos: [d.id && { t: 'accion', l: 'Visitas y comentarios', ayuda: d.visitas?.length ? `Última: ${d.visitas[0].r.toLowerCase()}, ${fecha(d.visitas[0].f)}.` : 'Nada anotado todavía.', hacer: cerrarY(() => formVisita(d.id)) },
      d.id && mover && { t: 'accion', l: d.lat != null ? 'Mover la marca' : 'Ponerla en el mapa', hacer: cerrarY(() => mover(d)) },
      d.lat != null && { t: 'accion', l: 'Sugerir la dirección de este punto', ayuda: 'Le pregunta a OpenStreetMap qué hay en ese punto. Es opcional.', hacer: async (f) => { const r = await direccionDe(d.lat, d.lng); f.elements.texto.value = r.texto; f.elements.numero.value = r.numero; } },
      { n: 'clase', l: 'Tipo de lugar', t: 'select', v: d.clase ?? 'Casa', op: CLASE.map((c) => [c, c]) }, { n: 'numero', l: 'Número', v: d.numero, ayuda: 'De casa, apartamento o local, si tiene.' },
      { n: 'texto', l: 'Dirección o señas', v: d.texto, req: 1 }, { n: 'estado', l: 'Marca', t: 'select', v: d.estado ?? 'no-visitar', op: Object.entries(LUGAR) },
      { n: 'territorio', l: 'Territorio', t: 'select', v: d.territorio, op: D.lista(db(), 'territorios').sort(D.porNumero).map((t) => [t.id, `${t.numero}. ${t.nombre}`]) },
      { n: 'fecha', l: 'Fecha', t: 'date', v: d.fecha ?? D.hoy(), req: 1 }, { n: 'notas', l: 'Notas', v: d.notas }],
    extra: d.id && { texto: 'Eliminar', hacer: async () => { if (await confirmar('Eliminar dirección', `Se quita "${d.texto}" del mapa y de la lista.`, 'Eliminar')) await A.borrar([['direcciones', d.id]]); } },
    hacer: (v) => A.guardar('direcciones', { lat: null, lng: null, ...d, id: d.id ?? A.nuevoId(), ...v }),
  });
}
function direcciones() {
  const f = filtros.d, ul = h('ul', { class: 'filas tabla' }), todas = D.lista(db(), 'direcciones').sort((a, b) => a.fecha.localeCompare(b.fecha));
  const listar = () => {
    const xs = todas.filter((d) => (!f.estado || d.estado === f.estado) && coincide(f.q, d.numero, d.clase, d.texto, d.notas, db().territorios[d.territorio]?.numero, db().territorios[d.territorio]?.nombre));
    ul.replaceChildren(...xs.map((d) => filaDireccion(d, true)));
    if (!xs.length) ul.append(h('li', { class: 'nada' }, 'Ninguna dirección coincide con la búsqueda.'));
  };
  listar();
  const hayT = D.lista(db(), 'territorios').length;
  return [cabecera('Direcciones', hayT > 0 && boton('Agregar', () => formDireccion({}), 'primario', 'mas')),
    ...(todas.length ? [h('div', { class: 'filtros' }, buscador(f, listar), elegir(f, 'estado', 'Marca', [['', 'Todas las marcas'], ...Object.entries(LUGAR)], listar)), h('p', { class: 'nada' }, 'Primero las más antiguas, para revisarlas de vez en cuando.'), ul]
      : [vacio(hayT ? 'Aquí van las casas donde pidieron no visitar y los lugares donde no se puede pasar.' : 'Primero crea un territorio; después puedes marcar direcciones en él.')])];
}

// ================= Hermanos =================
async function formHermano(p) {
  await ventana({
    titulo: p ? 'Editar hermano' : 'Agregar hermano', ok: p ? 'Guardar' : 'Agregar',
    campos: [p && { t: 'accion', l: 'Abrir su ficha completa', ayuda: 'Datos, asignaciones, informes e historial.', hacer: (f) => { f.closest('dialog').close(); ir(`p/${p.id}`); } }, { n: 'nombre', l: 'Nombre', v: p?.nombre, req: 1 }, { n: 'grupo', l: 'Grupo', v: p?.grupo, ej: 'Grupo 1' }, { n: 'activo', l: 'Puede recibir territorios', t: 'check', v: p?.activo ?? true }, { n: 'notas', l: 'Notas', v: p?.notas }],
    extra: p && { texto: 'Eliminar', hacer: async () => {
      if (D.lista(db(), 'asignaciones').some((a) => a.hermano === p.id && !a.devuelto)) return tostada(`${p.nombre} todavía tiene un territorio. Devuélvelo primero.`, true);
      if (await confirmar(`Eliminar a ${p.nombre}`, 'En el historial aparecerá como "Hermano eliminado". Si solo dejó de recibir territorios, mejor desmárcalo.', 'Eliminar')) await A.borrar([['hermanos', p.id]]);
    } },
    hacer: (v) => A.guardar('hermanos', { ...p, id: p?.id ?? A.nuevoId(), ...v }),
  });
}
function hermanos() {
  const ab = D.lista(db(), 'asignaciones').filter((a) => !a.devuelto), grupos = Object.groupBy ? Object.groupBy(D.lista(db(), 'hermanos'), (x) => x.grupo || 'Sin grupo') : D.lista(db(), 'hermanos').reduce((g, x) => ((g[x.grupo || 'Sin grupo'] ??= []).push(x), g), {});
  const ks = Object.keys(grupos).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  return [cabecera('Hermanos', boton('Agregar', () => formHermano(), 'primario', 'mas')), ...(ks.length ? ks.map((g) => h('section', null, h('h2', null, g), h('ul', { class: 'filas tabla' }, grupos[g].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((p) => {
    const suyos = ab.filter((a) => a.hermano === p.id && db().territorios[a.territorio]?.numero);
    return h('li', { class: p.activo ? '' : 'apagado' }, h('button', { type: 'button', class: 'fila', onclick: () => formHermano(p) }, h('span', null, h('b', null, p.nombre), h('small', null, p.activo ? p.notas : 'No recibe territorios')), h('span', { class: 'placas' }, suyos.map((a) => placa(db().territorios[a.territorio])))));
  })))) : [vacio('Agrega a quienes reciben territorios. Basta con el nombre.')])];
}

// ================= Ajustes =================
function ajustes() {
  const g = db().ajustes.general, real = S.modo === 'real';
  const bloque = (t, ...x) => h('section', { class: 'ajuste' }, h('h2', null, t), x);
  const cambiarG = () => ventana({ titulo: 'Congregación', campos: [{ n: 'congregacion', l: 'Nombre', v: g.congregacion }, { n: 'diasLimite', l: 'Días para devolver un territorio', t: 'number', v: g.diasLimite, min: 1, max: 730, req: 1 }], hacer: (v) => A.guardar('ajustes', { ...g, congregacion: v.congregacion, diasLimite: +v.diasLimite }) });
  const formTipo = (t) => ventana({
    titulo: t ? 'Editar tipo' : 'Nuevo tipo', campos: [{ n: 'nombre', l: 'Nombre', v: t?.nombre, req: 1 }, { n: 'color', l: 'Color', t: 'color', v: t?.color ?? '#8a4fa3' }],
    extra: t && { texto: 'Eliminar', hacer: () => (D.lista(db(), 'territorios').some((x) => x.tipo === t.id) ? tostada('Hay territorios de este tipo. Cámbialos primero.', true) : A.borrar([['tipos', t.id]])) },
    hacer: (v) => A.guardar('tipos', { id: t?.id ?? A.nuevoId(), ...v }),
  });
  const conectar = async () => {
    const r = await ventana({
      titulo: 'Conectar con GitHub', intro: 'El repositorio tiene que ser privado. La llave se guarda cifrada en este dispositivo.', ok: 'Conectar',
      campos: [{ n: 'repo', l: 'Repositorio privado', v: S.cfg.repo, req: 1, ej: 'usuario/nombre', crudo: 1 }, { n: 'llave', l: 'Llave de GitHub', t: 'password', req: 1, ayuda: 'Limitada a ese repositorio, con permiso "Contents: Read and write" y fecha de vencimiento.' }],
      hacer: (v) => A.conectar(v.repo, v.llave.trim()),
    });
    if (r) { pintar(); S.sync === 'listo' ? tostada('Conectado. Los datos ya están en GitHub, cifrados.') : tocarSync(); }
  };
  const bajar = () => intentar(async () => {
    const u = URL.createObjectURL(new Blob([JSON.stringify(await A.copia())], { type: 'application/json' }));
    h('a', { href: u, download: `copia-${D.hoy()}.encargo.json` }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  }, 'Copia descargada');
  const subir = () => { const i = h('input', { type: 'file', accept: '.json', onchange: () => ventana({ titulo: 'Restaurar copia', intro: 'Se une con lo que hay ahora: en cada dato queda el cambio más reciente.', ok: 'Restaurar', campos: [{ n: 'c', l: 'Contraseña de la copia', t: 'password', req: 1 }], hacer: async (v) => { let s; try { s = JSON.parse(await i.files[0].text()); } catch { throw new Error('Este archivo no es una copia válida de Encargo.'); } tostada(await A.restaurar(s, v.c) ? 'Copia restaurada' : 'La copia no tenía nada más reciente.'); } }) }); i.click(); };
  return [cabecera('Ajustes'), h('div', { class: 'ajustes' },
    bloque('Congregación', h('p', null, `${g.congregacion || 'Sin nombre'}. Los territorios se devuelven en ${plural(g.diasLimite, 'día', 'días')}.`), boton('Cambiar', cambiarG)),
    R.enAjustes(bloque),
    bloque('Google Maps', h('p', null, M.pref.llave ? 'Con llave: los mapas de Google y la vista de calle se abren dentro de la app.' : 'Opcional. Ya puedes usar el satélite sin llave.'), boton(M.pref.llave ? 'Cambiar llave' : 'Poner llave', formGoogle)),
    bloque('Tipos de territorio', h('div', { class: 'tipos' }, D.lista(db(), 'tipos').map((t) => h('button', { type: 'button', class: 'btn', onclick: () => formTipo(t) }, h('i', { style: { '--c': t.color } }), t.nombre)), boton('Nuevo', () => formTipo(), '', 'mas'))),
    real ? [
      bloque('GitHub', h('p', null, S.cfg.llave ? `Conectado a ${S.cfg.repo}. ${S.aviso}` : 'Los datos están solo en este dispositivo. Conéctalo para compartirlos con los otros encargados y no perderlos.'),
        h('div', { class: 'botones' }, boton(S.cfg.llave ? 'Cambiar llave' : 'Conectar', conectar, S.cfg.llave ? '' : 'primario'), S.cfg.llave && boton('Desconectar', async () => { if (await confirmar('Desconectar GitHub', 'Este dispositivo deja de sincronizar y olvida la llave. Los datos siguen aquí y en GitHub.', 'Desconectar')) A.desconectar(); }))),
      bloque('Seguridad', h('label', { class: 'enlinea' }, 'Bloquear sin uso después de ', (() => { const s = h('select', { onchange: (e) => A.guardarCfg({ bloqueo: +e.target.value }) }, [[5, '5 minutos'], [10, '10 minutos'], [30, '30 minutos'], [60, '1 hora']].map(([v, t]) => h('option', { value: String(v) }, t))); s.value = String(S.cfg.bloqueo); return s; })()),
        h('div', { class: 'botones' }, boton('Cambiar contraseña', () => ventana({
          titulo: 'Cambiar contraseña', intro: 'Los otros dispositivos van a pedir la nueva. Las versiones viejas en el historial de GitHub siguen abriéndose con la anterior.',
          campos: [{ n: 'a', l: 'Contraseña actual', t: 'password', req: 1 }, { n: 'b', l: 'Contraseña nueva', t: 'password', req: 1, minl: MIN, auto: 'new-password' }, { n: 'c', l: 'Repite la nueva', t: 'password', req: 1, auto: 'new-password' }],
          hacer: async (v) => { if (v.b !== v.c) throw new Error('Las contraseñas no coinciden.'); await A.cambiarContrasena(v.a, v.b); tostada('Contraseña cambiada'); },
        })), boton('Bloquear ahora', A.bloquear, '', 'candado'))),
      bloque('Copias de seguridad', h('p', null, 'El archivo sale cifrado con tu contraseña actual.'), h('div', { class: 'botones' }, boton('Descargar copia', bajar), boton('Restaurar copia', subir))),
      bloque('Este dispositivo', h('p', null, `Tus cambios se firman como ${S.cfg.persona}.`), h('div', { class: 'botones' }, boton('Cambiar nombre', () => ventana({ titulo: 'Tu nombre', campos: [{ n: 'persona', l: 'Nombre', v: S.cfg.persona, req: 1 }], hacer: (v) => A.guardarCfg(v) }).then(pintar)),
        boton('Borrar datos de aquí', async () => { if (await confirmar('Borrar los datos de este dispositivo', S.cfg.llave && S.sync === 'listo' ? 'Se borran los datos y la llave de aquí. Lo que está en GitHub no se toca.' : 'Hay datos que no están en GitHub. Descarga una copia antes, porque aquí se pierden.', 'Borrar')) A.borrarDispositivo(); }, 'texto peligro'))),
    ] : bloque('Datos de prueba', h('p', null, 'Aquí puedes tocar todo sin miedo: nada se guarda. Para usar datos de verdad, sal y crea una contraseña.'), boton('Salir de la prueba', A.bloquear))), firma()];
}

const K = { db, ir, cabecera, buscador, elegir, vacio, coincide, intentar, pintar, callado, cuidar, soltar: () => { ocupado = false; } };
const R = crearReuniones(K), Pu = crearPublicadores(K, R), De = crearDepartamentos(K, R), programas = crearPredicacion(K, De);
const VISTAS = { imprimir: (id) => hoja({ id, S, A, D, tipo, nombre, LUGAR }), panel, territorios, t: territorio, entregas, direcciones, hermanos, ajustes, admin: R.admin, vida: R.vida, finde: R.finde, hoja: R.hoja, publicadores: Pu.publicadores, p: Pu.ficha, informes: Pu.informes, departamentos: De.departamentos, av: De.av, programas };

entrada().catch((e) => { raiz.textContent = `No se pudo abrir Encargo: ${e.message}`; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
