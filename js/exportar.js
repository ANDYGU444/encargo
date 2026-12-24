// Dibuja los programas como tabla (estilo hoja de cálculo) y los descarga como imagen o PDF, todo dentro del dispositivo.
import { h } from './ui.js';
const L = 'Overpass, Calibri, Arial, sans-serif', AZUL = '#9dc3e6', GRIS = '#d9d9d9';

// hoja: { titulos: [..], barra, cabeza: [..], anchos: [..], filas: [{ celdas, gris, une }], nota, verso }
export function dibujar(o) {
  const M = 28, TW = o.anchos.reduce((a, b) => a + b, 0), W = TW + M * 2, F = (g, z, b) => { g.font = `${b ? 700 : 400} ${z}px ${L}`; };
  const g0 = document.createElement('canvas').getContext('2d');
  const cortar = (t, z, b, w) => { F(g0, z, b); const out = []; for (const p of String(t ?? '').split('\n')) { let l = ''; for (const x of p.split(' ')) { const n = l ? `${l} ${x}` : x; if (g0.measureText(n).width > w && l) { out.push(l); l = x; } else l = n; } if (l) out.push(l); } return out; };
  const nota = cortar(o.nota, 16, 1, TW - 30), verso = cortar(o.verso, 17, 0, TW - 30), alto = o.filas.map((f) => Math.max(1, ...f.celdas.map((c, i) => cortar(c, 16, f.gris, o.anchos[i] * (f.une === i ? 1 + o.anchos[i + 1] / o.anchos[i] : 1) - 10).length)) * 20 + 12);
  const HH = Math.max(...o.cabeza.map((c, i) => cortar(c, 16, 1, o.anchos[i] - 10).length)) * 20 + 12;
  const HT = o.titulos.length * 32 + 14, H = M + HT + 36 + HH + alto.reduce((a, b) => a + b, 0) + (nota.length ? nota.length * 22 + 18 : 0) + (verso.length ? verso.length * 24 + 24 : 0) + M;
  const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const g = c.getContext('2d'); g.scale(2, 2);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = '#000'; g.lineWidth = 1;
  const caja = (x, y, w, al, t, { z = 16, b, f } = {}) => { if (f) { g.fillStyle = f; g.fillRect(x, y, w, al); } g.strokeRect(x, y, w, al); g.fillStyle = '#000'; F(g, z, b); const ls = cortar(t, z, b, w - 10); ls.forEach((l, i) => g.fillText(l, x + w / 2, y + al / 2 + (i - (ls.length - 1) / 2) * z * 1.25 + 1)); };
  let y = M; g.fillStyle = '#000';
  o.titulos.forEach((t) => { let z = 25; F(g, z, 1); while (g.measureText(t).width > TW && z > 12) F(g, --z, 1); g.fillText(t, W / 2, y + 16); y += 32; }); y += 14;
  caja(M, y, TW, 36, o.barra, { z: 20, b: 1, f: AZUL }); y += 36;
  const fila = (cs, al, op, une) => { let x = M; for (let i = 0; i < cs.length; i++) { const w = o.anchos[i] + (une === i ? o.anchos[i + 1] : 0); caja(x, y, w, al, cs[i], op); x += w; if (une === i) i++; } y += al; };
  fila(o.cabeza, HH, { b: 1, f: AZUL }); o.filas.forEach((f, i) => fila(f.celdas, alto[i], { b: f.gris, f: f.gris ? GRIS : null }, f.une));
  if (nota.length) { caja(M, y, TW, nota.length * 22 + 18, o.nota, { b: 1, f: GRIS }); y += nota.length * 22 + 18; }
  verso.forEach((l, i) => { F(g, 17); g.fillText(l, W / 2, y + 24 + i * 24); });
  return c;
}
const blob = (c, t, q) => new Promise((r) => c.toBlob(r, t, q));
async function pdf(cs) { // una página por hoja, con la imagen adentro
  const enc = new TextEncoder(), partes = [], pos = []; let n = 0;
  const pon = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; partes.push(b); n += b.length; }, obj = (i, ...x) => { pos[i] = n; pon(`${i} 0 obj\n`); x.forEach(pon); pon('\nendobj\n'); };
  pon('%PDF-1.4\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Kids [${cs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${cs.length} >>`);
  for (const [i, c] of cs.entries()) {
    const ancho = c.width > c.height, [pw, ph] = ancho ? [792, 612] : [612, 792], e = Math.min((pw - 48) / c.width, (ph - 48) / c.height), w = c.width * e, al = c.height * e, k = 3 + i * 3, j = new Uint8Array(await (await blob(c, 'image/jpeg', 0.93)).arrayBuffer()), t = `q ${w.toFixed(2)} 0 0 ${al.toFixed(2)} ${((pw - w) / 2).toFixed(2)} ${(ph - 24 - al).toFixed(2)} cm /I Do Q`;
    obj(k, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /I ${k + 1} 0 R >> >> /Contents ${k + 2} 0 R >>`);
    obj(k + 1, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.length} >>\nstream\n`, j, '\nendstream'); obj(k + 2, `<< /Length ${t.length} >>\nstream\n${t}\nendstream`);
  }
  const x = n; pon(`xref\n0 ${pos.length}\n0000000000 65535 f \n${pos.slice(1).map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${pos.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  return new Blob(partes, { type: 'application/pdf' });
}
export async function descargar(hojas, tipo, nombre) {
  await Promise.all(['400 16px Overpass', '700 16px Overpass'].map((f) => document.fonts.load(f)));
  const cs = hojas.map(dibujar); let b;
  if (tipo === 'pdf') b = await pdf(cs);
  else { const c = document.createElement('canvas'); c.width = Math.max(...cs.map((x) => x.width)); c.height = cs.reduce((a, x) => a + x.height, 0); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); let y = 0; for (const x of cs) { g.drawImage(x, 0, y); y += x.height; } b = await blob(c, 'image/png'); }
  const u = URL.createObjectURL(b); h('a', { href: u, download: `${nombre}.${tipo}` }).click(); setTimeout(() => URL.revokeObjectURL(u), 10000);
}
