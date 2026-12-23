// Piezas de pantalla. Todo texto entra como texto (nunca como HTML), así un dato no puede ejecutar código.
export function h(tag, props, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'style') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...hijos.flat(Infinity).filter((x) => x != null && x !== false));
  return e;
}

const TRAZOS = {
  panel: 'M4 5l5-2 6 2 5-2v16l-5 2-6-2-5 2zM9 3v16M15 5v16',
  territorios: 'M4 8l7-4 9 5-3 10-10 1z',
  entregas: 'M4 8h13l-4-4M20 16H7l4 4',
  direcciones: 'M12 21c5-6 7-8.5 7-12a7 7 0 0 0-14 0c0 3.5 2 6 7 12zM9.5 9h5',
  hermanos: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5c2.300.8 3.5 2.700 3.5 5.5',
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  candado: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  mas: 'M12 5v14M5 12h14', atras: 'M15 5l-7 7 7 7', cerrar: 'M6 6l12 12M18 6L6 18',
  lapiz: 'M4 20l1-4L16 5l3 3L8 19z', nube: 'M7 18a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10.5 1.5A3.300 3.300 0 0 1 17 18z',
  pin: 'M12 21c5-6 7-8.5 7-12a7 7 0 0 0-14 0c0 3.5 2 6 7 12zM12 6v6M9 9h6',
  persona: 'M12 3a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2zM8 10h8v6h-2v5h-4v-5H8z',
  lupa: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21',
  ojo: 'M2 12c3-5 6.5-7 10-7s7 2 10 7c-3 5-6.5 7-10 7s-7-2-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  ojono: 'M4 4l16 16M9.5 5.3A9 9 0 0 1 12 5c3.5 0 7 2 10 7-.9 1.5-1.9 2.7-3 3.7M6 7.5C4.5 8.6 3.2 10.2 2 12c3 5 6.5 7 10 7 1.7 0 3.3-.4 4.8-1.3',
  imprimir: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z', figuras: 'M4 4h8v8H4zM16 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  deshacer: 'M9 6L4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3', ubicar: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v4M12 18v4M2 12h4M18 12h4',
};
export function icono(n) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', TRAZOS[n]); s.append(p); return s;
}
export const boton = (texto, onclick, clase = '', ico) => h('button', { type: 'button', class: `btn ${clase}`, onclick }, ico && icono(ico), texto);
export const soloIcono = (ico, etiqueta, onclick) => h('button', { type: 'button', class: 'btn icono', 'aria-label': etiqueta, title: etiqueta, onclick }, icono(ico));

export function firma() {
  return h('p', { class: 'firma' }, 'Hecho por ', h('a', { href: 'https://rfcreativestudio.com/', target: '_blank', rel: 'noopener', title: 'RF Creative Studio' }, 'RF'));
}

export function tostada(texto, mal) {
  document.querySelector('.tostada')?.remove();
  const t = h('div', { class: `tostada ${mal ? 'mal' : ''}`, role: mal ? 'alert' : 'status' }, texto);
  (document.querySelector('dialog[open]') ?? document.body).append(t);
  setTimeout(() => t.remove(), mal ? 6000 : 3200);
}

let n = 0;
export function campo(c) {
  if (c.t === 'accion') {
    const b = boton(c.l, async () => { b.disabled = true; nota.textContent = c.ayuda ?? ''; try { await c.hacer(b.form); } catch (e) { nota.textContent = e.message; } finally { b.disabled = false; } }), nota = h('small', { role: 'status' }, c.ayuda);
    return h('div', { class: 'campo' }, b, nota);
  }
  const id = `c${++n}`, com = { id, name: c.n, required: c.req, 'aria-describedby': c.ayuda && `${id}a` };
  let e;
  if (c.t === 'select') { e = h('select', com, c.op.map(([v, t]) => h('option', { value: v }, t))); if (c.v != null) e.value = c.v; }
  else if (c.t === 'area') e = h('textarea', { ...com, rows: '3', value: c.v ?? '' });
  else if (c.t === 'check') return h('label', { class: 'check' }, h('input', { id, name: c.n, type: 'checkbox', checked: !!c.v }), h('span', null, c.l, c.ayuda && h('small', null, c.ayuda)));
  else e = h('input', { ...com, type: c.t ?? 'text', value: String(c.v ?? ''), min: c.min, max: c.max, minlength: c.minl, placeholder: c.ej, autocomplete: c.auto ?? 'off', autocapitalize: c.t === 'password' ? 'none' : null, spellcheck: c.crudo ? 'false' : null });
  return h('div', { class: 'campo' }, h('label', { for: id }, c.l), e, c.ayuda && h('small', { id: `${id}a` }, c.ayuda));
}
export const valores = (form) => Object.fromEntries([...form.elements].filter((e) => e.name).map((e) => [e.name, e.type === 'checkbox' ? e.checked : e.type === 'password' ? e.value : e.value.trim()]));

// Ventana con formulario. `hacer(valores)` puede lanzar un error: se muestra y la ventana sigue abierta.
export function ventana({ titulo, intro, campos = [], ok = 'Guardar', peligro, hacer, extra }) {
  return new Promise((fin) => {
    let res = null;
    const error = h('p', { class: 'error', role: 'alert' });
    const btn = h('button', { class: `btn ${peligro ? 'peligro' : 'primario'}` }, ok);
    const form = h('form', {
      onsubmit: async (ev) => {
        ev.preventDefault(); error.textContent = ''; btn.disabled = true;
        try { const v = valores(form); await hacer?.(v); res = v; d.close(); }
        catch (e) { error.textContent = e.message; } finally { btn.disabled = false; }
      },
    }, h('header', null, h('h2', null, titulo), soloIcono('cerrar', 'Cerrar', () => d.close())),
    h('div', { class: 'cuerpo' }, intro && h('p', null, intro), campos.filter(Boolean).map(campo), error),
    h('footer', null, extra && boton(extra.texto, async () => { d.close(); await extra.hacer(); }, 'texto peligro'), h('span', { class: 'sep' }), boton('Cancelar', () => d.close()), btn));
    const d = h('dialog', { onclose: () => { d.remove(); fin(res); } }, form);
    document.body.append(d); d.showModal();
    form.querySelector('.cuerpo input, .cuerpo select, .cuerpo textarea')?.focus();
  });
}
export const confirmar = (titulo, intro, ok) => ventana({ titulo, intro, ok, peligro: true });

const F = new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const fecha = (s) => (s ? F.format(new Date(`${s}T00:00:00Z`)) : '');
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export function hace(d) {
  if (d === Infinity) return 'Sin registro de trabajo';
  if (d <= 0) return 'Trabajado hoy';
  if (d < 60) return `Trabajado hace ${plural(d, 'día', 'días')}`;
  return `Trabajado hace ${plural(Math.round(d / 30.44), 'mes', 'meses')}`;
}
