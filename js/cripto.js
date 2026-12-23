// Cifrado: contraseña -> PBKDF2-SHA256 -> AES-GCM de 256 bits. Todo ocurre en el dispositivo.
export const ITER = 600000;
const enc = new TextEncoder(), dec = new TextDecoder();

export const aB64 = (buf) => {
  const b = new Uint8Array(buf); let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
};
export const deB64 = (s) => Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0));
export const azar = (n) => crypto.getRandomValues(new Uint8Array(n));

export async function derivar(contrasena, salt = aB64(azar(16))) {
  const base = await crypto.subtle.importKey('raw', enc.encode(contrasena.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: deB64(salt), iterations: ITER },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { key, salt };
}

export async function cifrar(clave, objeto) {
  const iv = azar(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave.key, enc.encode(JSON.stringify(objeto)));
  return { f: 'encargo-1', iter: ITER, salt: clave.salt, iv: aB64(iv), ct: aB64(ct) };
}

export function revisarSobre(s) {
  if (!s || s.f !== 'encargo-1' || s.iter !== ITER || !s.salt || !s.iv || !s.ct) throw new Error('Este archivo no es una copia válida de Encargo.');
  return s;
}

export async function descifrar(clave, sobre) {
  revisarSobre(sobre);
  try {
    const t = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(sobre.iv) }, clave.key, deB64(sobre.ct));
    return JSON.parse(dec.decode(t));
  } catch { throw new Error('La contraseña no es correcta.'); }
}
