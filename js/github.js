// Lee y guarda UN archivo cifrado en un repositorio privado de GitHub.
import { aB64, deB64 } from './cripto.js';
const API = 'https://api.github.com';
const ARCHIVO = 'datos.json';

export class Choque extends Error {}

async function pedir(cfg, ruta, op = {}) {
  let r;
  try {
    r = await fetch(API + ruta, {
      ...op, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { Authorization: `Bearer ${cfg.llave}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(op.body && { 'Content-Type': 'application/json' }) },
    });
  } catch { const e = new Error('Sin conexión a GitHub. Los cambios quedan guardados aquí y se suben después.'); e.sinRed = true; throw e; }
  if (r.status === 401) throw new Error('GitHub rechazó la llave: venció o fue revocada. Crea otra y cámbiala en Ajustes.');
  if (r.status === 403 || r.status === 429) throw new Error('GitHub no dio permiso. Revisa que la llave tenga "Contents: Read and write", o espera unos minutos.');
  return r;
}
const base = (cfg) => `/repos/${cfg.repo.split('/').map(encodeURIComponent).join('/')}`;

export async function comprobar(cfg) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(cfg.repo)) throw new Error('Escribe el repositorio como usuario/nombre.');
  const r = await pedir(cfg, base(cfg));
  if (r.status === 404) throw new Error('No encuentro ese repositorio con esta llave. Revisa el nombre y que la llave lo incluya.');
  if (!r.ok) throw new Error(`GitHub respondió con el error ${r.status}.`);
  if ((await r.json()).private !== true) throw new Error('Ese repositorio es público. Encargo solo guarda datos en repositorios privados.');
}

export async function leer(cfg) {
  const r = await pedir(cfg, `${base(cfg)}/contents/${ARCHIVO}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub respondió con el error ${r.status}.`);
  let j = await r.json(); const sha = j.sha;
  if (!j.content) { // archivos de más de 1 MB vienen aparte
    const b = await pedir(cfg, `${base(cfg)}/git/blobs/${sha}`);
    if (!b.ok) throw new Error(`GitHub respondió con el error ${b.status}.`);
    j = await b.json();
  }
  return { sha, sobre: JSON.parse(new TextDecoder().decode(deB64(j.content))) };
}

export async function escribir(cfg, sobre, sha) {
  const r = await pedir(cfg, `${base(cfg)}/contents/${ARCHIVO}`, {
    method: 'PUT',
    body: JSON.stringify({ message: 'Actualizar', content: aB64(new TextEncoder().encode(JSON.stringify(sobre))), ...(sha && { sha }) }),
  });
  if (r.status === 409 || r.status === 422) throw new Choque();
  if (!r.ok) throw new Error(`GitHub no guardó los cambios (error ${r.status}).`);
}
