// Ajustes personales: viven en la cuenta de cada quien (users/{uid}/ajustes/app), así son los mismos en cualquier dispositivo.
// Una copia en el navegador los aplica al instante y guarda lo que no se haya podido subir.
import { F, dref, ts, onAuth } from './fb.js';

const BASE = { ayudas: true, tema: 'auto', color: '', guia: false, pantalla: false };
let uid = null, vals = {}, dirty = {}, listeners = new Set(), done = null, ready = new Promise((r) => { done = r; });
const key = () => 'rm-prefs-' + uid;
const valid = (k, v) => k in BASE && typeof v === typeof BASE[k];
const pick = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => valid(k, v)));
const keep = () => { try { localStorage.setItem(key(), JSON.stringify({ vals, dirty })); localStorage.setItem('rm-tema', pref('tema')); } catch {} };

export const pref = (k) => vals[k] ?? BASE[k];
export const prefsReady = () => ready;
export function onPrefs(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function theme(t) { if (t === 'claro' || t === 'oscuro') document.documentElement.dataset.tema = t; else delete document.documentElement.dataset.tema; }
const apply = () => { theme(pref('tema')); listeners.forEach((fn) => fn()); };

async function push() {
  const who = uid, sent = { ...dirty }; if (!who || !Object.keys(sent).length) return true;
  try { await F.setDoc(dref('users', who, 'ajustes', 'app'), { ...sent, updatedAt: ts() }, { merge: true }); } catch { return false; }
  if (who === uid) { for (const k in sent) if (dirty[k] === sent[k]) delete dirty[k]; keep(); }
  return true;
}
// Cambia un ajuste: se aplica ya y se sube a la cuenta. Devuelve false si solo quedó en este dispositivo.
export function setPref(k, v) {
  if (!uid || !valid(k, v) || pref(k) === v) return Promise.resolve(true);
  vals[k] = v; dirty[k] = v; keep(); apply(); return push();
}

try { theme(localStorage.getItem('rm-tema')); } catch {}
onAuth(async (u) => {
  if ((u?.uid || null) === uid) return;
  if (uid) ready = new Promise((r) => { done = r; });
  uid = u?.uid || null; vals = {}; dirty = {}; if (!uid) return;
  const who = uid, end = done;
  try { const c = JSON.parse(localStorage.getItem(key()) || '{}'); vals = pick(c.vals); dirty = pick(c.dirty); } catch {}
  apply();
  try {
    const s = await F.getDoc(dref('users', who, 'ajustes', 'app')); if (who !== uid) return;
    if (s.exists()) vals = { ...pick(s.data()), ...dirty };
    keep(); apply(); push();
  } catch {} finally { end(); }
});
