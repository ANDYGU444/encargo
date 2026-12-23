// Buscar lugares en OpenStreetMap (Nominatim). Solo se usa cuando la persona lo pide con un botón o Enter:
// así no sale nada sin querer, y se respeta su límite de una consulta por segundo.
const BASE = 'https://nominatim.openstreetmap.org/';
const guardado = new Map();
let turno = Promise.resolve();
function pedir(ruta) {
  if (guardado.has(ruta)) return Promise.resolve(guardado.get(ruta));
  const r = turno.then(async () => {
    let res;
    try { res = await fetch(BASE + ruta, { credentials: 'omit' }); } catch { throw new Error('No hay conexión con el buscador de lugares.'); }
    if (!res.ok) throw new Error('El buscador de lugares está ocupado. Intenta en un momento.');
    const j = await res.json(); guardado.set(ruta, j); return j;
  });
  turno = r.catch(() => {}).then(() => new Promise((s) => setTimeout(s, 1100)));
  return r;
}
export async function buscar(texto, caja) {
  const p = new URLSearchParams({ format: 'jsonv2', limit: '5', 'accept-language': 'es', viewbox: caja, q: texto });
  return (await pedir(`search?${p}`)).map((x) => ({ nombre: x.display_name, lat: +x.lat, lng: +x.lon, caja: x.boundingbox?.map(Number) }));
}
export async function direccionDe(lat, lng) {
  const j = await pedir(`reverse?${new URLSearchParams({ format: 'jsonv2', zoom: '18', 'accept-language': 'es', lat, lon: lng })}`);
  if (j.error || !j.display_name) throw new Error('No hay una dirección registrada en ese punto. Escríbela a mano.');
  return { numero: j.address?.house_number ?? '', texto: j.display_name.split(', ').slice(0, 4).join(', ') };
}
