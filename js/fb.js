import * as F from './vendor/firebase.js';
import { firebaseConfig, ADMIN_EMAILS } from './config.js';

export const app = F.initializeApp(firebaseConfig);
export const auth = F.getAuth(app);
export const db = F.getFirestore(app);
export { F };

// Solo para pruebas locales con el emulador (nunca en el sitio publicado)
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export const useEmu = local && new URLSearchParams(location.search).has('emu');
if (useEmu) {
  F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  F.connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

// Estadísticas de uso (Firebase Analytics), solo en el sitio publicado
export let analytics = null;
if (!local && location.protocol === 'https:') {
  F.isSupported().then((ok) => { if (ok) analytics = F.getAnalytics(app); }).catch(() => {});
}
export function track(name, params) { try { if (analytics) F.logEvent(analytics, name, params); } catch {} }

// Estado de la sesión
export const state = { user: null, ready: false, listeners: new Set() };
export const isAdminUser = (u) => !!u && !u.isAnonymous && u.emailVerified && ADMIN_EMAILS.includes((u.email || '').toLowerCase());
export const wantsAdmin = (u) => !!u && !u.isAnonymous && ADMIN_EMAILS.includes((u.email || '').toLowerCase());
export function me() {
  const u = state.user; if (!u) return null;
  return { uid: u.uid, email: u.email, anon: u.isAnonymous, name: u.displayName || (u.email ? u.email.split('@')[0] : 'Invitada o invitado'),
    admin: isAdminUser(u), pendingAdmin: wantsAdmin(u) && !u.emailVerified, verified: u.emailVerified };
}
F.onAuthStateChanged(auth, (u) => { state.user = u; state.ready = true; state.listeners.forEach((fn) => fn(u)); });
export function onAuth(fn) { state.listeners.add(fn); if (state.ready) fn(state.user); return () => state.listeners.delete(fn); }
export function waitAuth() { return new Promise((r) => { if (state.ready) r(state.user); else { const off = onAuth((u) => { off(); r(u); }); } }); }

// Atajos de Firestore
export const col = (...p) => F.collection(db, ...p);
export const dref = (...p) => F.doc(db, ...p);
export const ts = () => F.serverTimestamp();
export async function getAllDocs(q) { const s = await F.getDocs(q); return s.docs.map((d) => ({ id: d.id, ...d.data() })); }
