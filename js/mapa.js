// Mapa: Leaflet + OpenStreetMap, y las herramientas de dibujo.
import * as L from '../vendor/leaflet.js';
import { h, tostada, soloIcono, icono } from './ui.js';
import { buscar } from './lugares.js';
import * as G from './google.js';

export const COLOR = { libre: '#1f8a5b', entregado: '#2f6fb5', vencido: '#d1401f' };
const INICIO = [[9.75, -83.75], 8];

// ---- Fondos del mapa ----
const OSM = ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxNativeZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }];
const esri = (servicio, maxNativeZoom, credito) => [`https://server.arcgisonline.com/ArcGIS/rest/services/${servicio}/MapServer/tile/{z}/{y}/{x}`, { maxNativeZoom, attribution: credito }];
const FOTO = esri('World_Imagery', 18, 'Powered by <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> | Esri, Maxar, Earthstar Geographics, GIS User Community');
export const FONDOS = {
  calles: ['Calles', OSM],
  detalle: ['Calles con color', esri('World_Street_Map', 18, 'Powered by <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> | Esri, HERE, Garmin, USGS, © OpenStreetMap')],
  satelite: ['Satélite', FOTO],
  hibrido: ['Satélite con calles', FOTO, esri('Reference/World_Transportation', 18, ''), esri('Reference/World_Boundaries_and_Places', 18, '')],
  relieve: ['Relieve', esri('World_Topo_Map', 18, 'Powered by <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> | Esri, HERE, Garmin, USGS, © OpenStreetMap')],
  gris: ['Blanco y negro', [OSM[0], { ...OSM[1], className: 'engris' }]],
};
const GOOGLE = { g_calles: 'Google: calles', g_satelite: 'Google: satélite', g_hibrido: 'Google: satélite con calles', g_relieve: 'Google: relieve' };
export const esFondo = (id) => id in FONDOS || id in GOOGLE;
// La app pone aquí la llave y qué hacer cuando falta, para no mezclar el mapa con los datos.
export const pref = { fondo: 'hibrido', llave: '', alCambiar() {}, pedirLlave: async () => false, verCalle() {} };
export const googleMaps = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

function capaTeselas(m, capas) { m._fondo?.remove(); m._fondo = L.layerGroup(capas.map(([u, o]) => L.tileLayer(u, { maxZoom: 21, ...o }))).addTo(m); }
function ponerFondo(m, id) {
  m._quitarGoogle?.(); m._quitarGoogle = null; m._id = id;
  if (!G.esGoogle(id)) { capaTeselas(m, FONDOS[id].slice(1)); return Promise.resolve(); }
  return G.sesion(id, pref.llave).then((ses) => {
    if (m._id !== id) return;
    capaTeselas(m, [[G.urlTesela(ses, pref.llave), { maxNativeZoom: 21, referrerPolicy: 'strict-origin-when-cross-origin' }]]);
    const logo = control(m, 'bottomleft', h('span', { class: `logogoogle ${id === 'g_calles' || id === 'g_relieve' ? '' : 'claro'}`, 'aria-label': 'Google Maps' }, 'Google Maps'));
    let previo = '', reloj;
    const pedir = () => { clearTimeout(reloj); reloj = setTimeout(async () => {
      const c = await G.creditos(m, ses, pref.llave).catch(() => ''); if (m._id !== id) return;
      if (previo) m.attributionControl.removeAttribution(previo); previo = h('i', null, c).innerHTML; if (previo) m.attributionControl.addAttribution(previo);
    }, 600); };
    m.on('moveend', pedir); pedir();
    m._quitarGoogle = () => { clearTimeout(reloj); m.off('moveend', pedir); logo.remove(); if (previo) m.attributionControl.removeAttribution(previo); };
  });
}
async function conReserva(m, id) { // si Google falla, el mapa no se queda en blanco
  try { await ponerFondo(m, id); return id; } catch (e) { tostada(e.message, true); await ponerFondo(m, 'hibrido'); return 'hibrido'; }
}
export function selectorFondo(m) {
  const grupo = (label, xs) => { const g = h('optgroup'); g.label = label; g.append(...xs.map(([v, t]) => h('option', { value: v }, t))); return g; };
  const s = h('select', { class: 'fondo', 'aria-label': 'Tipo de mapa', onchange: async () => {
    const id = s.value;
    if (G.esGoogle(id) && !pref.llave && !(await pref.pedirLlave())) { s.value = pref.fondo; return; }
    s.value = await conReserva(m, id); pref.alCambiar(pref.fondo = s.value);
  } }, grupo('Sin llave', Object.entries(FONDOS).map(([k, [n]]) => [k, n])), grupo('Google Maps', Object.entries(GOOGLE)));
  return s;
}
// La "personita": se arrastra hasta la calle, o se toca y luego se toca la calle.
function personita(m) {
  const b = soloIcono('persona', 'Ver la calle: arrastra a la persona hasta el mapa', () => {}); b.classList.add('personita');
  let copia = null, desde = null, esperando = false;
  const listo = () => { esperando = false; b.classList.remove('activa'); m.off('click', tocar); m._viendoCalle = false; m.getContainer().classList.remove('apuntando'); };
  const tocar = (e) => { setTimeout(listo); pref.verCalle(e.latlng.lat.toFixed(6), e.latlng.lng.toFixed(6)); };
  b.addEventListener('pointerdown', (e) => { desde = [e.clientX, e.clientY]; b.setPointerCapture(e.pointerId); e.preventDefault(); });
  b.addEventListener('pointermove', (e) => {
    if (!desde || (!copia && Math.hypot(e.clientX - desde[0], e.clientY - desde[1]) < 8)) return;
    if (!copia) { copia = h('span', { class: 'personavolando' }, icono('persona')); document.body.append(copia); }
    copia.style.left = `${e.clientX}px`; copia.style.top = `${e.clientY}px`;
  });
  b.addEventListener('pointercancel', () => { copia?.remove(); copia = desde = null; });
  b.addEventListener('pointerup', (e) => {
    if (!desde) return; const volo = copia; copia?.remove(); copia = desde = null;
    if (volo) {
      const r = m.getContainer().getBoundingClientRect(), d = b.getBoundingClientRect(), en = (q) => e.clientX > q.left && e.clientX < q.right && e.clientY > q.top && e.clientY < q.bottom;
      if (en(r) && !en(d)) { const p = m.mouseEventToLatLng(e); pref.verCalle(p.lat.toFixed(6), p.lng.toFixed(6)); }
    } else alternar();
  });
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); } });
  function alternar() { if (esperando) return listo(); esperando = true; m._viendoCalle = true; b.classList.add('activa'); m.getContainer().classList.add('apuntando'); m.on('click', tocar); tostada('Toca la calle que quieres ver.'); }
  return b;
}
function control(m, position, el) {
  const c = new L.Control({ position }); c.onAdd = () => { L.DomEvent.disableClickPropagation(el); L.DomEvent.disableScrollPropagation(el); return el; }; return c.addTo(m);
}
function buscador(m) {
  const res = h('ul'), q = h('input', { type: 'search', placeholder: 'Buscar calle o lugar', 'aria-label': 'Buscar calle o lugar en el mapa', enterkeyhint: 'search' });
  let marca;
  const f = h('form', { class: 'lugares', onsubmit: async (e) => {
    e.preventDefault(); if (!q.value.trim()) return;
    res.replaceChildren(h('li', null, 'Buscando…'));
    try {
      const xs = await buscar(q.value.trim(), m.getBounds().toBBoxString());
      res.replaceChildren(...(xs.length ? xs.map((x) => h('li', null, h('button', { type: 'button', onclick: () => {
        res.replaceChildren(); marca?.remove(); marca = L.circleMarker([x.lat, x.lng], { radius: 9, color: '#1c2b33', weight: 3, fillColor: '#f7c325', fillOpacity: 1, interactive: false }).addTo(m);
        m.setView([x.lat, x.lng], 17);
      } }, x.nombre))) : [h('li', null, 'No encontré ese lugar.')]));
    } catch (er) { res.replaceChildren(h('li', null, er.message)); }
  } }, h('div', null, q, h('button', { class: 'btn icono', 'aria-label': 'Buscar', title: 'Buscar' }, icono('lupa'))), res);
  q.addEventListener('input', () => { if (!q.value) { res.replaceChildren(); marca?.remove(); } });
  return f;
}

export function crearMapa(el, bordes, op = {}) {
  const m = L.map(el, { zoomControl: false, maxZoom: 21, zoomSnap: 0.25 });
  m.attributionControl.setPrefix(false);
  if (!op.quieto) L.control.zoom({ position: 'bottomright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(m);
  const sel = op.quieto ? null : selectorFondo(m), pide = op.fondo ?? pref.fondo, id = G.esGoogle(pide) && !pref.llave ? 'hibrido' : pide;
  if (sel) { sel.value = id; control(m, op.fondoEn ?? 'topright', sel); control(m, 'bottomright', personita(m)); }
  conReserva(m, id).then((r) => { if (sel) sel.value = r; });
  if (op.buscar) control(m, 'topleft', buscador(m));
  const encuadrar = () => (bordes?.length ? m.fitBounds(L.latLngBounds(bordes), { padding: [14, 14], maxZoom: 17, animate: false }) : m.setView(...INICIO));
  encuadrar();
  // El contenedor puede no tener tamaño todavía, o cambiarlo al girar el teléfono.
  let primera = true;
  const ro = new ResizeObserver(() => { if (!el.isConnected) { ro.disconnect(); return; } m.invalidateSize(false); if (primera && el.offsetWidth) { primera = false; encuadrar(); } });
  ro.observe(el);
  m.encuadrar = encuadrar;
  return m;
}

export function botonUbicar(m) {
  let punto;
  m.on('locationfound', (e) => { punto?.remove(); punto = L.circleMarker(e.latlng, { radius: 8, color: '#fff', weight: 3, fillColor: '#1c2b33', fillOpacity: 1 }).addTo(m); m.setView(e.latlng, 17); });
  m.on('locationerror', () => tostada('No pude ver tu ubicación. Revisa el permiso del navegador.', true));
  return soloIcono('ubicar', 'Ir a mi ubicación', () => m.locate({ enableHighAccuracy: true, timeout: 10000 }));
}

export const area = (pts, color, op = {}) => L.polygon(pts, { color, weight: 3, fillColor: color, fillOpacity: 0.22, ...op });
export const placa = (texto, clase = '', color) => L.divIcon({ className: '', html: h('span', { class: `placa enmapa ${clase}`, style: color && { '--tipo': color } }, String(texto)), iconSize: null });
export const rotulo = (pts, texto, clase, color) => L.marker(L.latLngBounds(pts).getCenter(), { icon: placa(texto, clase, color), interactive: false, keyboard: false });
export const senal = (d) => L.marker([d.lat, d.lng], { title: [d.numero, d.texto].filter(Boolean).join(', '), icon: L.divIcon({ className: '', iconSize: [26, 26], html: h('span', null, h('span', { class: `senal enmapa ${d.estado}` }), d.numero && h('span', { class: 'numcasa' }, d.numero)) }) });
// Marca que se puede correr hasta quedar justo encima de la casa.
export function mira(m, p) {
  const k = L.marker(p, { draggable: true, autoPan: true, zIndexOffset: 1000, title: 'Arrástrala hasta la casa', icon: L.divIcon({ className: 'mira', iconSize: [44, 44], iconAnchor: [22, 44] }) }).addTo(m);
  const tocar = (e) => { if (!m._viendoCalle) k.setLatLng(e.latlng); }; m.on('click', tocar);
  return { donde: () => k.getLatLng(), cerrar: () => { m.off('click', tocar); k.remove(); } };
}

// Todo lo de afuera del territorio se oscurece, para que resalte lo que toca.
export const sombra = (pts) => L.polygon([[[-89, -400], [-89, 400], [89, 400], [89, -400]], pts], { stroke: false, fillColor: '#1c2b33', fillOpacity: 0.34, interactive: false });

// ---- Figuras: { k: tipo, c: color, p: puntos, r: radio, x: texto } ----
export function trazo(t, op = {}) {
  const o = { color: t.c, weight: 5, opacity: 0.85, interactive: false, ...op };
  if (t.k === 'circulo') return L.circle(t.p[0], { ...o, weight: 3, fillOpacity: 0.2, radius: t.r });
  if (t.k === 'area') return L.polygon(t.p, { ...o, weight: 3, fillOpacity: 0.2 });
  if (t.k === 'texto') return L.marker(t.p[0], { keyboard: false, interactive: !!op.interactive, icon: L.divIcon({ className: '', iconSize: null, html: h('span', { class: 'letrero', style: { '--c': t.c } }, t.x) }) });
  return L.polyline(t.p, o);
}

// Dibujar o corregir el límite: tocar agrega, arrastrar mueve, tocar un punto lo quita.
export function editarLimite(m, inicial, color, alCambiar, vecinos = []) {
  let pts = inicial.map((p) => [...p]); const previos = [];
  const capa = L.layerGroup().addTo(m), forma = area([], color, { dashArray: '6 6', interactive: false }).addTo(m);
  const guardar = () => previos.push(pts.map((p) => [...p]));
  // Imán: si el punto cae cerca de la esquina de un vecino, se pega para no dejar huecos.
  const iman = (ll) => {
    const a = m.latLngToContainerPoint(ll); let mejor = null, d = 14;
    for (const v of vecinos) { const x = a.distanceTo(m.latLngToContainerPoint(v)); if (x < d) { d = x; mejor = v; } }
    return mejor ? [...mejor] : [ll.lat, ll.lng];
  };
  const mano = (ll, clase, quees) => L.marker(ll, { draggable: true, icon: L.divIcon({ className: `mano ${clase}`, iconSize: [28, 28] }), title: quees });
  function pintar() {
    capa.clearLayers(); forma.setLatLngs(pts); alCambiar(pts.length);
    pts.forEach((p, i) => {
      mano(p, '', 'Arrastra para mover, toca para quitar').addTo(capa)
        .on('dragstart', guardar)
        .on('drag', (e) => { pts[i] = iman(e.latlng); forma.setLatLngs(pts); })
        .on('dragend', pintar)
        .on('click', () => { guardar(); pts.splice(i, 1); pintar(); });
      if (pts.length < 3) return;
      const q = pts[(i + 1) % pts.length];
      mano([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], 'medio', 'Arrastra para agregar un punto').addTo(capa)
        .on('dragstart', () => { guardar(); pts.splice(i + 1, 0, [0, 0]); })
        .on('drag', (e) => { pts[i + 1] = iman(e.latlng); forma.setLatLngs(pts); })
        .on('dragend', pintar);
    });
  }
  const tocar = (e) => { guardar(); pts.push(iman(e.latlng)); pintar(); };
  m.on('click', tocar); m.doubleClickZoom.disable(); pintar();
  return {
    puntos: () => pts.map(([a, b]) => [+a.toFixed(6), +b.toFixed(6)]),
    deshacer: () => { if (previos.length) { pts = previos.pop(); pintar(); } },
    cerrar: () => { m.off('click', tocar); m.doubleClickZoom.enable(); capa.remove(); forma.remove(); },
  };
}

// Dibujar figuras. raya, rectángulo y círculo se arrastran; línea, área y texto se hacen tocando.
const ARRASTRE = ['raya', 'rect', 'circulo'];
export function dibujar(m, inicial, { color, pedirTexto, alCambiar }) {
  let figs = inicial.map((t) => ({ ...t })), herr = 'raya', actual = null, previa = null, dedo = null, ultimo = null;
  const previos = [], capa = L.layerGroup().addTo(m), c = m.getContainer();
  const r6 = (p) => [+p.lat.toFixed(6), +p.lng.toFixed(6)], ll = (e) => m.mouseEventToLatLng(e);
  const anotar = () => previos.push([...figs]);
  const agregar = (f) => { anotar(); figs.push(f); };
  function pintar() {
    capa.clearLayers(); previa = null; const borra = herr === 'borrar';
    figs.forEach((f) => { const g = trazo(f, { interactive: borra }).addTo(capa); if (borra) g.on('click', (e) => { L.DomEvent.stop(e); anotar(); figs = figs.filter((x) => x !== f); pintar(); }); });
    if (actual?.p) { previa = trazo(actual.p.length > 1 ? actual : { ...actual, k: 'linea' }).addTo(capa); actual.p.forEach((p) => L.circleMarker(p, { radius: 5, color: actual.c, fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(capa)); }
    alCambiar?.({ enCurso: !!actual?.p, listo: actual?.p?.length >= (actual?.k === 'area' ? 3 : 2) });
  }
  const terminar = () => { const f = actual; actual = null; if (f?.p?.length >= (f?.k === 'area' ? 3 : 2)) agregar(f); pintar(); };

  const figura = (a, b) => herr === 'circulo' ? { k: 'circulo', c: color(), p: [r6(a)], r: Math.round(m.distance(a, b)) }
    : { k: 'area', c: color(), p: [r6(a), r6({ lat: a.lat, lng: b.lng }), r6(b), r6({ lat: b.lat, lng: a.lng })] };
  let inicio = null, linea = null;
  const baja = (e) => {
    if (!ARRASTRE.includes(herr) || dedo !== null || e.button || e.target.closest('.leaflet-control')) return;
    dedo = e.pointerId; c.setPointerCapture(dedo); inicio = ll(e); ultimo = [e.clientX, e.clientY];
    if (herr === 'raya') linea = trazo({ c: color(), p: [r6(inicio)] }).addTo(capa);
  };
  const mueve = (e) => {
    if (e.pointerId !== dedo || Math.hypot(e.clientX - ultimo[0], e.clientY - ultimo[1]) < 4) return;
    ultimo = [e.clientX, e.clientY];
    if (linea) linea.addLatLng(r6(ll(e))); else { previa?.remove(); previa = trazo(figura(inicio, ll(e))).addTo(capa); }
  };
  const sube = (e) => {
    if (e.pointerId !== dedo) return;
    if (linea) { const p = linea.getLatLngs().map((x) => [x.lat, x.lng]); if (p.length > 1) agregar({ k: 'raya', c: linea.options.color, p }); } else if (previa && e.type === 'pointerup') agregar(figura(inicio, ll(e)));
    dedo = null; linea = null; pintar();
  };
  const tocar = async (e) => {
    if (herr === 'texto') { const x = await pedirTexto(); if (x) { agregar({ k: 'texto', c: color(), p: [r6(e.latlng)], x }); pintar(); } return; }
    if (herr !== 'linea' && herr !== 'area') return;
    actual ??= { k: herr, c: color(), p: [] }; actual.p.push(r6(e.latlng)); pintar();
  };
  const ev = [['pointerdown', baja], ['pointermove', mueve], ['pointerup', sube], ['pointercancel', sube]];
  ev.forEach(([k, f]) => c.addEventListener(k, f)); m.on('click', tocar); m.doubleClickZoom.disable();
  function usar(k) {
    terminar(); herr = k; const arr = ARRASTRE.includes(k);
    m.dragging[arr ? 'disable' : 'enable'](); m.touchZoom[arr ? 'disable' : 'enable'](); c.classList.toggle('rayando', arr); pintar();
  }
  usar('raya');
  return {
    usar, terminar, figuras: () => { terminar(); return figs; },
    deshacer: () => { if (actual?.p) { actual.p.pop(); if (!actual.p.length) actual = null; } else if (previos.length) figs = previos.pop(); pintar(); },
    cerrar: () => { ev.forEach(([k, f]) => c.removeEventListener(k, f)); m.off('click', tocar); m.dragging.enable(); m.touchZoom.enable(); m.doubleClickZoom.enable(); c.classList.remove('rayando'); capa.remove(); },
  };
}

// Menú con clic derecho, o dejando el dedo puesto.
export function menu(m, opciones) {
  m.on('contextmenu', (e) => {
    const ops = opciones(e.latlng); if (!ops) return;
    const pop = L.popup({ closeButton: false, className: 'menumapa', offset: [0, 4] }).setLatLng(e.latlng)
      .setContent(h('div', null, ops.map(([t, f]) => (typeof f === 'string' ? h('a', { href: f, target: '_blank', rel: 'noopener noreferrer' }, t) : h('button', { type: 'button', onclick: () => { pop.remove(); f(); } }, t)))));
    pop.openOn(m);
  });
}
export const grupo = (xs = []) => L.layerGroup(xs);
export const esperarFondo = (m, ms = 8000) => new Promise((si) => {
  const cap = m._fondo.getLayers(), fin = Date.now() + ms;
  (function ver() { if (Date.now() > fin || cap.every((x) => !x.isLoading())) si(); else setTimeout(ver, 150); })();
});
