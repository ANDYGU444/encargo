// Google Maps opcional, con la llave de la persona. Solo se piden imágenes y un cuadro aislado para la calle:
// no se carga código de Google dentro de la app, así no puede tocar los datos.
const API = 'https://tile.googleapis.com/';
const sesiones = {};
const PEDIDO = {
  g_calles: { mapType: 'roadmap' }, g_satelite: { mapType: 'satellite' },
  g_hibrido: { mapType: 'satellite', layerTypes: ['layerRoadmap'] }, g_relieve: { mapType: 'terrain', layerTypes: ['layerRoadmap'] },
};
export const esGoogle = (id) => id in PEDIDO;
export function sesion(id, llave) {
  const k = `${id}|${llave}`, s = sesiones[k];
  if (s && s.hasta > Date.now()) return s.p;
  const p = (async () => {
    let r;
    try { r = await fetch(`${API}v1/createSession?key=${encodeURIComponent(llave)}`, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...PEDIDO[id], language: 'es-419', region: 'CR', scale: 'scaleFactor2x', highDpi: true }) }); } catch { throw new Error('No hay conexión con Google Maps.'); }
    if (!r.ok) throw new Error(r.status === 429 ? 'Se llegó al límite diario de Google Maps que pusiste.' : 'Google no aceptó la llave. Revisa que tenga activadas "Map Tiles API" y la facturación, y que permita esta página.');
    const j = await r.json(); sesiones[k].hasta = +j.expiry * 1000 - 3600000; return j.session;
  })();
  sesiones[k] = { p, hasta: Date.now() + 60000 };
  p.catch(() => delete sesiones[k]);
  return p;
}
export const urlTesela = (s, llave) => `${API}v1/2dtiles/{z}/{x}/{y}?session=${encodeURIComponent(s)}&key=${encodeURIComponent(llave)}`;
export async function creditos(m, s, llave) {
  const b = m.getBounds(), c = (v, t) => Math.max(-t, Math.min(t, v));
  const q = new URLSearchParams({ session: s, key: llave, zoom: Math.round(m.getZoom()), north: c(b.getNorth(), 89), south: c(b.getSouth(), 89), east: c(b.getEast(), 180), west: c(b.getWest(), 180) });
  const r = await fetch(`${API}tile/v1/viewport?${q}`, { credentials: 'omit' });
  return r.ok ? (await r.json()).copyright ?? '' : '';
}
export const urlCalle = (lat, lng) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
export const urlCalleDentro = (lat, lng, llave) => `https://www.google.com/maps/embed/v1/streetview?${new URLSearchParams({ key: llave, location: `${lat},${lng}`, source: 'outdoor', language: 'es' })}`;
