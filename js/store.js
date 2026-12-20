// Datos de la revisión abierta: revisión, maquetas y notas en vivo; imágenes bajo demanda.
import { F, db, dref, col, ts, me, track } from './fb.js';

export const store = { rid: null, myName: '', review: null, screens: [], notes: [], shots: new Map(), subs: [], fns: new Set() };
const emit = () => store.fns.forEach((f) => f());
export function onChange(fn) { store.fns.add(fn); return () => store.fns.delete(fn); }

export function closeReview() { store.subs.forEach((u) => u()); store.subs = []; store.rid = null; store.review = null; store.myName = ''; store.fns.clear(); }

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
      store.notes = s.docs.map((d) => ({ id: d.id, ...d.data(), pending: d.metadata.hasPendingWrites }));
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
  track('note_create'); return ref.id;
}
export const updateNote = (id, data) => F.updateDoc(dref('reviews', store.rid, 'notes', id), { ...data, updatedAt: ts() });
export const setStatus = (id, status, adminNote) => F.updateDoc(dref('reviews', store.rid, 'notes', id), adminNote === undefined ? { status } : { status, adminNote });
export const deleteNote = (id) => F.deleteDoc(dref('reviews', store.rid, 'notes', id));
export async function vote(note, v) {
  const uid = me().uid; const cur = (note.votes || {})[uid];
  await F.updateDoc(dref('reviews', store.rid, 'notes', note.id), { ['votes.' + uid]: cur === v ? F.deleteField() : v });
}
export const repliesRef = (nid) => col('reviews', store.rid, 'notes', nid, 'replies');
export async function addReply(nid, text) {
  const u = me();
  await F.addDoc(repliesRef(nid), { uid: u.uid, authorName: store.myName || u.name, text, admin: u.admin, createdAt: ts() });
}
