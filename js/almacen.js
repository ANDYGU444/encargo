// Estado de la app, guardado cifrado en el dispositivo y sincronización.
import { derivar, cifrar, descifrar, revisarSobre } from './cripto.js';
import { vacia, unir, COLS } from './datos.js';
import * as gh from './github.js';

export const S = { modo: null, db: null, clave: null, cfg: null, sync: 'local', aviso: '', hora: null };
let avisar = () => {};
export const alCambiar = (f) => { avisar = f; };
const NUEVA_CFG = () => ({ persona: '', repo: '', llave: '', bloqueo: 10, fondo: 'hibrido', impresion: {} });

// ---- IndexedDB ----
const abrir = () => new Promise((si, no) => {
  const r = indexedDB.open('encargo', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => si(r.result); r.onerror = () => no(r.error);
});
async function kv(modo, f) {
  const d = await abrir();
  try {
    return await new Promise((si, no) => {
      const tx = d.transaction('kv', modo), q = f(tx.objectStore('kv'));
      tx.oncomplete = () => si(q?.result); tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { d.close(); }
}
export const hayBoveda = async () => !!(await kv('readonly', (s) => s.get('datos')));

const canal = 'BroadcastChannel' in self ? new BroadcastChannel('encargo') : null;
canal?.addEventListener('message', async () => { // otra pestaña guardó algo
  if (S.modo !== 'real') return;
  const sobre = await kv('readonly', (s) => s.get('datos'));
  if (!sobre) return location.reload();
  if (sobre.salt !== S.clave.salt) return bloquear();
  if (unir(S.db, await descifrar(S.clave, sobre)).cambioLocal) avisar();
});

let cola = Promise.resolve();
function persistir() {
  if (S.modo !== 'real') return Promise.resolve();
  const { clave, db, cfg } = S;
  const tarea = cola.then(async () => {
    const [a, b] = [await cifrar(clave, db), await cifrar(clave, cfg)];
    await kv('readwrite', (s) => { s.put(a, 'datos'); s.put(b, 'cfg'); });
    canal?.postMessage(1);
  });
  cola = tarea.catch(() => {});
  return tarea;
}

// ---- Entrar y salir ----
function entrar(clave, db, cfg) { for (const c of COLS) db[c] ??= {}; Object.assign(S, { modo: 'real', clave, db, cfg, sync: cfg.llave ? 'pendiente' : 'local', aviso: '' }); }

export async function crear(contrasena, persona) {
  entrar(await derivar(contrasena), vacia(), { ...NUEVA_CFG(), persona });
  await persistir(); navigator.storage?.persist?.();
}
export async function unirse({ repo, llave, contrasena, persona }) {
  const cfg = { ...NUEVA_CFG(), persona, repo, llave };
  await gh.comprobar(cfg);
  const r = await gh.leer(cfg);
  if (!r) throw new Error('Ese repositorio todavía no tiene datos de Encargo. Elige "Empezar de cero" y conéctalo en Ajustes.');
  const clave = await derivar(contrasena, revisarSobre(r.sobre).salt);
  const db = await descifrar(clave, r.sobre);
  entrar(clave, db, cfg);
  await persistir(); navigator.storage?.persist?.();
}
export async function desbloquear(contrasena) {
  const sobre = await kv('readonly', (s) => s.get('datos'));
  const clave = await derivar(contrasena, sobre.salt);
  const db = await descifrar(clave, sobre);
  entrar(clave, db, await descifrar(clave, await kv('readonly', (s) => s.get('cfg'))));
}
export function demo(db) { Object.assign(S, { modo: 'demo', db, cfg: { ...NUEVA_CFG(), persona: 'Prueba' }, sync: 'demo' }); }
export async function bloquear() { await cola; location.hash = ''; location.reload(); }
export async function borrarDispositivo() { await cola; await kv('readwrite', (s) => s.clear()); canal?.postMessage(1); location.hash = ''; location.reload(); }

// ---- Guardar ----
export const nuevoId = () => crypto.randomUUID();
function poner(col, rec) {
  const previo = S.db[col][rec.id]?.mod ?? 0;
  S.db[col][rec.id] = { ...rec, mod: Math.max(Date.now(), previo + 1), por: S.cfg.persona };
}
export async function guardar(col, ...recs) { recs.forEach((r) => poner(col, r)); await trasCambio(); }
export async function borrar(pares) { for (const [col, id] of pares) poner(col, { id, del: 1 }); await trasCambio(); }
export async function guardarCfg(c) { Object.assign(S.cfg, c); await persistir(); }

let reloj;
async function trasCambio() {
  avisar();
  await persistir();
  if (S.cfg.llave) { S.sync = 'pendiente'; clearTimeout(reloj); reloj = setTimeout(async () => { if (corriendo) await corriendo; sincronizar(); }, 2500); avisar('sync'); }
}

// ---- Sincronizar ----
let corriendo = null, comprobado = false;
export function sincronizar(contrasena) {
  if (S.modo !== 'real' || !S.cfg.llave) return Promise.resolve();
  if (corriendo) return corriendo;
  return (corriendo = hacer(typeof contrasena === 'string' ? contrasena : null).finally(() => { corriendo = null; }));
}
async function hacer(contrasena) {
  S.sync = 'subiendo'; avisar('sync');
  let cambio = false;
  try {
    if (!comprobado) { await gh.comprobar(S.cfg); comprobado = true; }
    for (let i = 0; ; i++) {
      const r = await gh.leer(S.cfg);
      let subir = !r;
      if (r) {
        let clave = S.clave;
        if (revisarSobre(r.sobre).salt !== clave.salt) { // se cambió la contraseña en otro dispositivo
          if (!contrasena) { S.sync = 'clave'; S.aviso = 'La contraseña cambió en otro dispositivo.'; return; }
          clave = await derivar(contrasena, r.sobre.salt);
        }
        const res = unir(S.db, await descifrar(clave, r.sobre));
        S.clave = clave; cambio ||= res.cambioLocal; subir = res.faltaEnRemoto;
      }
      if (!subir) break;
      try { await gh.escribir(S.cfg, await cifrar(S.clave, S.db), r?.sha); break; }
      catch (e) { if (!(e instanceof gh.Choque) || i >= 4) throw e instanceof gh.Choque ? new Error('Otra persona está guardando al mismo tiempo. Intenta de nuevo.') : e; }
      await new Promise((s) => setTimeout(s, 300 + Math.random() * 700)); // otra persona guardó antes: releer y unir
    }
    await persistir();
    S.sync = 'listo'; S.aviso = ''; S.hora = new Date();
  } catch (e) { S.sync = e.sinRed ? 'sinred' : 'error'; S.aviso = e.message; }
  finally { avisar(cambio ? undefined : 'sync'); }
}
export async function conectar(repo, llave) {
  await gh.comprobar({ repo, llave });
  if (corriendo) await corriendo;
  comprobado = true; await guardarCfg({ repo, llave }); await sincronizar();
}
export async function desconectar() { clearTimeout(reloj); await guardarCfg({ repo: '', llave: '' }); S.sync = 'local'; comprobado = false; avisar(); }

export async function cambiarContrasena(actual, nueva) {
  await descifrar(await derivar(actual, S.clave.salt), await cifrar(S.clave, 1));
  if (S.cfg.llave) { await sincronizar(); if (S.sync !== 'listo') throw new Error(S.aviso || 'Primero hay que sincronizar con GitHub.'); }
  const clave = await derivar(nueva);
  if (S.cfg.llave) {
    const r = await gh.leer(S.cfg);
    // Si alguien guardó en este instante, se detiene en vez de pisar su cambio.
    if (r) { if (r.sobre.salt !== S.clave.salt) throw new Error('La contraseña ya cambió en otro dispositivo.'); unir(S.db, await descifrar(S.clave, r.sobre)); }
    try { await gh.escribir(S.cfg, await cifrar(clave, S.db), r?.sha); }
    catch (e) { throw e instanceof gh.Choque ? new Error('Otra persona guardó en este momento. Intenta de nuevo.') : e; }
  }
  S.clave = clave; await persistir();
}

// ---- Copias ----
export const copia = () => cifrar(S.clave, S.db);
export async function restaurar(sobre, contrasena) {
  const otra = await descifrar(await derivar(contrasena, revisarSobre(sobre).salt), sobre);
  const r = unir(S.db, otra); await trasCambio(); return r.cambioLocal;
}
