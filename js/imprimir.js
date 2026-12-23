// Hoja del territorio para imprimir o guardar como PDF (con el diálogo de impresión del navegador).
import qrcode from '../vendor/qrcode.js';
import * as M from './mapa.js';
import { h, icono, boton, fecha, campo } from './ui.js';

const PAPEL = { carta: [215.9, 279.4], a4: [210, 297] }, MARGEN = 12;
const POR_DEFECTO = { papel: 'carta', sentido: 'vertical', fondo: 'calles', visitas: false, entrega: true, etiquetas: true, notas: true, qr: true, direcciones: true, dibujos: true, sombra: true };

export function hoja({ id, S, A, D, tipo, nombre, LUGAR }) {
  const x = D.indice(S.db)[id];
  if (!x) return h('div', { class: 'vacio' }, h('p', null, 'Este territorio ya no existe.'), h('a', { class: 'btn', href: '#territorios' }, 'Ver territorios'));
  const { t } = x, o = { ...POR_DEFECTO, ...S.cfg.impresion }, a = x.abiertas[0], conMapa = t.limite?.length > 2;
  const dirs = D.lista(S.db, 'direcciones').filter((d) => d.territorio === id).sort((p, q) => p.texto.localeCompare(q.texto, 'es', { numeric: true }));
  const pagina = document.createElement('style'), cuerpo = h('div', { class: 'hoja' }), marco = h('div', { class: 'previa' }, cuerpo);
  let m;
  const imprimir = boton('Imprimir o guardar PDF', async () => { imprimir.disabled = true; if (m) await M.esperarFondo(m); imprimir.disabled = false; print(); }, 'primario', 'imprimir');

  function ajustar() { // que quepa en la pantalla sin cambiar el tamaño real de la hoja
    cuerpo.style.transform = 'none'; marco.style.height = '';
    const e = Math.min(1, marco.clientWidth / cuerpo.offsetWidth);
    cuerpo.style.transform = `scale(${e})`; marco.style.height = `${cuerpo.offsetHeight * e}px`;
  }
  function armar() {
    let [an, al] = PAPEL[o.papel]; if (o.sentido === 'horizontal') [an, al] = [al, an];
    pagina.textContent = `@page { size: ${an}mm ${al}mm; margin: ${MARGEN}mm; }`;
    const tabla = o.direcciones && dirs.length > 0, util = al - MARGEN * 2;
    const el = h('div', { class: 'mapa enhoja', style: { height: `${Math.round(util - (tabla ? Math.min(28 + 9 * dirs.length, util * 0.4) : 0) - 32 - (o.notas && t.notas ? 16 : 0))}mm` } });
    let qr = null;
    if (o.qr && conMapa) {
      const la = t.limite.map((p) => p[0]), ln = t.limite.map((p) => p[1]), medio = (v) => ((Math.min(...v) + Math.max(...v)) / 2).toFixed(5);
      const q = qrcode(0, 'M'); q.addData(M.googleMaps(medio(la), medio(ln))); q.make();
      qr = h('img', { src: q.createDataURL(4, 0), alt: 'Código para abrir la zona en Google Maps' });
    }
    cuerpo.style.width = `${an - MARGEN * 2}mm`;
    cuerpo.replaceChildren(
      h('header', null, h('span', { class: 'placa grande', style: { '--tipo': tipo(t).color } }, t.numero),
        h('div', null, h('h2', null, t.nombre), h('p', null, [tipo(t).nombre, o.etiquetas && t.etiquetas].filter(Boolean).join(', '))), h('span', { class: 'sep' }),
        o.entrega && a && h('div', { class: 'plazo' }, h('b', null, nombre(a.hermano)), h('p', null, `Entregado: ${fecha(a.entregado)}`), h('p', null, `Devolver antes del: ${fecha(x.vence)}`)), qr),
      ...(conMapa ? [el] : []), ...(o.notas && t.notas ? [h('p', { class: 'notas' }, h('b', null, 'Notas: '), t.notas)] : []),
      ...(tabla ? [h('table', null, h('thead', null, h('tr', null, ['Marca', 'Número', 'Dirección', 'Tipo', 'Notas', ...(o.visitas ? ['Visita'] : [])].map((c) => h('th', null, c)))),
        h('tbody', null, dirs.map((d) => h('tr', null, h('td', null, h('span', { class: `senal ${d.estado}` }), LUGAR[d.estado]), h('td', null, d.numero), h('td', null, d.texto), h('td', null, d.clase), h('td', null, d.notas), o.visitas && h('td', { class: 'anotar' })))))] : []));
    m?.remove(); m = null;
    ajustar();
    if (!conMapa) return;
    m = M.crearMapa(el, t.limite, { quieto: true, fondo: o.fondo });
    if (o.sombra) M.sombra(t.limite).addTo(m);
    M.area(t.limite, '#1c2b33', { fillOpacity: 0, interactive: false }).addTo(m);
    if (o.dibujos) (t.trazos ?? []).forEach((q) => M.trazo(q).addTo(m));
    if (o.direcciones) dirs.filter((d) => d.lat != null).forEach((d) => M.senal(d).addTo(m));
  }
  const ops = h('form', { class: 'opcioneshoja', onsubmit: (e) => e.preventDefault(), onchange: () => {
    for (const e of ops.elements) if (e.name) o[e.name] = e.type === 'checkbox' ? e.checked : e.value;
    A.guardarCfg({ impresion: { ...o } }); armar();
  } }, [
    { n: 'papel', l: 'Papel', t: 'select', op: [['carta', 'Carta'], ['a4', 'A4']] }, { n: 'sentido', l: 'Posición', t: 'select', op: [['vertical', 'Vertical'], ['horizontal', 'Horizontal']] },
    { n: 'fondo', l: 'Mapa', t: 'select', op: Object.entries(M.FONDOS).map(([k, [n]]) => [k, n]) },
    ...[['entrega', 'Quién lo tiene y fechas'], ['etiquetas', 'Etiquetas'], ['notas', 'Notas'], ['direcciones', 'Direcciones'], ['visitas', 'Columna para anotar visitas'], ['dibujos', 'Dibujos y letreros'], ['sombra', 'Oscurecer lo de afuera'], ['qr', 'Código QR a Google Maps']].map(([n, l]) => ({ n, l, t: 'check' })),
  ].map((c) => campo({ ...c, v: o[c.n] })), h('small', null, 'Puedes mover y acercar el mapa en la hoja antes de imprimir.'));
  requestAnimationFrame(() => { if (marco.isConnected) { armar(); const ro = new ResizeObserver(() => (marco.isConnected ? ajustar() : ro.disconnect())); ro.observe(marco.parentElement); } });
  return [pagina, h('div', { class: 'cabeza' }, h('a', { class: 'btn icono', href: `#t/${id}`, 'aria-label': 'Volver al territorio' }, icono('atras')), h('h1', null, `Imprimir territorio ${t.numero}`), h('span', { class: 'sep' }), imprimir), h('div', { class: 'imprimir' }, ops, h('div', { class: 'marcohoja' }, marco))];
}
