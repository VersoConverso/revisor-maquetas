import * as F from './vendor/firebase.js';
import { firebaseConfig, OWNER_EMAIL } from './config.js';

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

// Estadísticas de uso (Firebase Analytics), solo en el sitio publicado.
// Se descargan después de mostrar la pantalla (carga diferida) para no frenar el arranque en teléfonos lentos.
export let analytics = null; let AN = null;
if (!local && location.protocol === 'https:') {
  const start = () => F.loadAnalytics().then(async (m) => {
    if (!(await m.isSupported())) return;
    // Sin la vista automática: la dirección lleva el enlace secreto de la revisión (#/unirse/…/token).
    // Cada pantalla se registra a mano, con su tipo y sin datos (ver pageView).
    analytics = m.initializeAnalytics(app, { config: { send_page_view: false, page_location: location.origin + location.pathname } }); AN = m;
    if (lastView) pageView(lastView);
  }).catch(() => {});
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 4000 }); else setTimeout(start, 2500);
}
export function track(name, params) { try { if (analytics && AN) AN.logEvent(analytics, name, params); } catch {} }
let lastView = '';
export function pageView(kind) {
  lastView = kind;
  track('page_view', { page_title: kind, page_location: location.origin + location.pathname + '#/' + kind });
}

// Estado de la sesión
export const state = { user: null, ready: false, admin: false, listeners: new Set() };
const mailOf = (u) => (u?.email || '').toLowerCase();
export const isOwnerUser = (u) => !!u && !u.isAnonymous && u.emailVerified && mailOf(u) === OWNER_EMAIL;
export const wantsAdmin = (u) => !!u && !u.isAnonymous && !u.emailVerified && mailOf(u) === OWNER_EMAIL;
// ¿Es administrador? El dueño siempre; los demás, si existe roles/{su correo}.
async function checkAdmin(u) {
  if (!u || u.isAnonymous || !u.emailVerified || !u.email) return false;
  if (isOwnerUser(u)) return true;
  try { return (await F.getDoc(F.doc(db, 'roles', mailOf(u)))).exists(); } catch { return false; }
}
export function me() {
  const u = state.user; if (!u) return null;
  return { uid: u.uid, email: u.email, anon: u.isAnonymous, name: u.displayName || (u.email ? u.email.split('@')[0] : 'Invitada o invitado'),
    admin: state.admin, owner: isOwnerUser(u), pendingAdmin: wantsAdmin(u), verified: u.emailVerified };
}
F.onAuthStateChanged(auth, async (u) => { state.admin = await checkAdmin(u); state.user = u; state.ready = true; state.listeners.forEach((fn) => fn(u)); });
export function onAuth(fn) { state.listeners.add(fn); if (state.ready) fn(state.user); return () => state.listeners.delete(fn); }
export function waitAuth() { return new Promise((r) => { if (state.ready) r(state.user); else { const off = onAuth((u) => { off(); r(u); }); } }); }

// Atajos de Firestore
export const col = (...p) => F.collection(db, ...p);
export const dref = (...p) => F.doc(db, ...p);
export const ts = () => F.serverTimestamp();
export async function getAllDocs(q) { const s = await F.getDocs(q); return s.docs.map((d) => ({ id: d.id, ...d.data() })); }
