// Datos de la revisión abierta: revisión, maquetas y notas en vivo; imágenes bajo demanda.
import { F, db, dref, col, ts, me, track } from './fb.js';
import { toast, toastUndo } from './util.js';
import { NUEVO } from './config.js';

import { avisar, avisarAdmins, retirar } from './avisos.js';
// «Proyecto · Revisión», para que el aviso diga a qué proyecto se refiere
const revLabel = () => [store.review?.projectName, store.review?.name].filter(Boolean).join(' · ');
export const store = { hidden: new Set(), rid: null, myName: '', review: null, screens: [], notes: [], shots: new Map(), subs: [], fns: new Set() };
const emit = () => store.fns.forEach((f) => f());
export function onChange(fn) { store.fns.add(fn); return () => store.fns.delete(fn); }

const flushers = new Set();
export const flushDeletes = () => { [...flushers].forEach((f) => f()); };
addEventListener('pagehide', flushDeletes);
export function closeReview() { flushDeletes(); store.subs.forEach((u) => u()); store.subs = []; store.rid = null; store.review = null; store.myName = ''; store.fns.clear(); }

export async function openReview(rid) {
  if (store.rid === rid && store.review) return store;
  closeReview();
  store.rid = rid; store.shots = new Map(); store.screens = []; store.notes = [];
  const snap = await F.getDoc(dref('reviews', rid));
  if (!snap.exists()) throw new Error('not-found');
  store.review = { id: rid, ...snap.data() };
  // Nombre con el que esta persona entró a la revisión (las reglas exigen firmar con él)
  const u = me(); store.myName = u.name;
  if (u && !u.admin) { const m = await F.getDoc(dref('reviews', rid, 'members', u.uid)).catch(() => null); if (m && m.exists()) store.myName = m.data().name; }
  await new Promise((resolve, reject) => {
    let n = 0; const done = () => { if (++n === 3) resolve(); };
    let first = [true, true, true];
    const fail = (i) => (e) => { if (first[i]) { first[i] = false; reject(e); } else console.error(e); };
    store.subs.push(F.onSnapshot(dref('reviews', rid), (s) => { if (s.exists()) store.review = { id: rid, ...s.data() }; if (first[0]) { first[0] = false; done(); } else emit(); }, fail(0)));
    store.subs.push(F.onSnapshot(F.query(col('reviews', rid, 'screens'), F.orderBy('order')), (s) => {
      store.screens = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (first[1]) { first[1] = false; done(); } else emit();
    }, fail(1)));
    store.subs.push(F.onSnapshot(F.query(col('reviews', rid, 'notes'), F.orderBy('createdAt')), (s) => {
      store.notes = s.docs.filter((d) => !store.hidden.has(d.id)).map((d) => ({ id: d.id, ...d.data(), pending: d.metadata.hasPendingWrites }));
      if (first[2]) { first[2] = false; done(); } else emit();
    }, fail(2)));
  });
  return store;
}

export async function getShot(sid) {
  if (store.shots.has(sid)) return store.shots.get(sid);
  const s = await F.getDoc(dref('reviews', store.rid, 'shots', sid));
  const img = s.exists() ? s.data().img : null; store.shots.set(sid, img); return img;
}
export const screenById = (sid) => store.screens.find((s) => s.id === sid);
export const notesOf = (sid) => store.notes.filter((n) => n.sid === sid);
export const isLocked = () => !!store.review?.locked;

// Número de pin por pantalla: orden de creación entre las notas con pin
export function pinNumber(note) {
  const same = store.notes.filter((n) => n.sid === note.sid && n.pin);
  return same.findIndex((n) => n.id === note.id) + 1;
}
export const score = (n) => Object.values(n.votes || {}).reduce((a, b) => a + b, 0);

// ---------- Escritura de notas ----------
export async function createNote(sid, { tipo, text, pin, strokes }) {
  const u = me(); const s = screenById(sid);
  const ref = await F.addDoc(col('reviews', store.rid, 'notes'), {
    sid, code: s.code, uid: u.uid, authorName: store.myName || u.name, tipo, text, pin: pin || null, strokes: strokes || '[]',
    status: 'propuesto', votes: {}, rev: s.rev || 1, createdAt: ts(), updatedAt: ts()
  });
  avisarAdmins({ t: 'propuesta', rid: store.rid, rname: revLabel(), nid: ref.id, sid, code: s.code, byName: store.myName || u.name, text });
  track('note_create'); return ref.id;
}
// Algo nuevo que todavía no tiene maqueta (función nueva o maqueta que falta)
export async function createIdea({ tipo, title, text, rel }) {
  const u = me();
  const ref = await F.addDoc(col('reviews', store.rid, 'notes'), {
    sid: NUEVO, code: '', uid: u.uid, authorName: store.myName || u.name, tipo, title, rel: rel || '', text: text || '', pin: null, strokes: '[]',
    status: 'propuesto', votes: {}, rev: 1, createdAt: ts(), updatedAt: ts()
  });
  avisarAdmins({ t: 'idea', rid: store.rid, rname: revLabel(), nid: ref.id, sid: NUEVO, byName: store.myName || u.name, text: title });
  track('idea_create'); return ref.id;
}
export const isIdea = (n) => n.sid === NUEVO;
// Al aprobar «Falta una maqueta», su título entra a la lista de maquetas que faltan (y sale si se deshace)
async function syncFalta(n, status, rid) {
  if (!isIdea(n) || n.tipo !== 'falta' || status !== 'aprobado' || !n.title) return null;
  const t = n.title.slice(0, 100); const list = store.review?.faltan || [];
  if (list.includes(t) || list.length >= 60) return null;
  await F.updateDoc(dref('reviews', rid), { faltan: [...list, t] }).catch(() => {});
  return t;
}
async function unsyncFalta(rid, t) {
  if (!t) return; const list = store.review?.faltan || [];
  await F.updateDoc(dref('reviews', rid), { faltan: list.filter((x) => x !== t) }).catch(() => {});
}
export const updateNote = (id, data) => F.updateDoc(dref('reviews', store.rid, 'notes', id), { ...data, updatedAt: ts() });
export const setStatus = (id, status, adminNote) => F.updateDoc(dref('reviews', store.rid, 'notes', id), adminNote === undefined ? { status } : { status, adminNote });
const u_admin = () => !!me()?.admin;
const AVISO = { aprobado: 'Propuesta aprobada', descartado: 'Propuesta descartada', detalle: 'Pedimos más detalle', hecho: 'Marcada como hecha', propuesto: 'Vuelve a «Por revisar»' };
// Cambiar el estado con «Deshacer» (vuelve al estado y a la nota anteriores)
export async function setStatusUndoable(n, status, adminNote) {
  const rid = store.rid; const prev = { status: n.status, adminNote: n.adminNote };
  await setStatus(n.id, status, adminNote);
  const added = u_admin() ? await syncFalta(n, status, rid) : null;
  // Aviso a quien propuso (no se avisa al descartar ni al volver a «propuesto»)
  const aviso = u_admin() && ['detalle', 'aprobado', 'hecho'].includes(status) && n.uid !== me()?.uid
    ? avisar(n.uid, { t: status, rid, rname: revLabel(), nid: n.id, sid: n.sid, code: n.code, byName: me().name, text: status === 'detalle' ? adminNote : (n.title || n.text) })
    : null;
  toastUndo(added ? 'Aprobada y agregada a «Maquetas que faltan»' : AVISO[status] || 'Listo', async () => {
    await F.updateDoc(dref('reviews', rid, 'notes', n.id),
      adminNote === undefined ? { status: prev.status } : { status: prev.status, adminNote: prev.adminNote ?? F.deleteField() });
    await unsyncFalta(rid, added);
    const r = await aviso; if (r) retirar(n.id, [r]);
  });
}
export const deleteNote = (id) => { retirar(id); return F.deleteDoc(dref('reviews', store.rid, 'notes', id)); };
// Borrar con «Deshacer»: la propuesta se oculta ya y se borra de verdad a los 7 s (o al salir de la pantalla)
export function deleteNoteUndoable(n) {
  const rid = store.rid; const at = store.notes.findIndex((x) => x.id === n.id);
  store.hidden.add(n.id); store.notes = store.notes.filter((x) => x.id !== n.id); emit();
  let undone = false; let timer = null;
  const flush = async () => {
    if (undone) return; undone = true; clearTimeout(timer); flushers.delete(flush);
    try { await F.deleteDoc(dref('reviews', rid, 'notes', n.id)); retirar(n.id); } catch { toast('No se pudo borrar.', 'err'); }
    store.hidden.delete(n.id);
  };
  flushers.add(flush); timer = setTimeout(flush, 7000);
  toastUndo('Propuesta borrada', () => {
    if (undone) return; undone = true; clearTimeout(timer); flushers.delete(flush); store.hidden.delete(n.id);
    if (store.rid === rid) { store.notes.splice(Math.min(at < 0 ? store.notes.length : at, store.notes.length), 0, n); emit(); }
  }, 7000);
}
export async function vote(note, v) {
  const uid = me().uid; const cur = (note.votes || {})[uid];
  await F.updateDoc(dref('reviews', store.rid, 'notes', note.id), { ['votes.' + uid]: cur === v ? F.deleteField() : v });
}
export const repliesRef = (nid) => col('reviews', store.rid, 'notes', nid, 'replies');
export async function addReply(nid, text) {
  const u = me();
  await F.addDoc(repliesRef(nid), { uid: u.uid, authorName: store.myName || u.name, text, admin: u.admin, createdAt: ts() });
  const n = store.notes.find((x) => x.id === nid); if (!n) return;
  const a = { rid: store.rid, rname: revLabel(), nid, sid: n.sid, code: n.code, byName: store.myName || u.name, text };
  if (n.uid !== u.uid) avisar(n.uid, { ...a, t: 'respuesta' });
  if (!u.admin) avisarAdmins({ ...a, t: 'contesto' });
}
