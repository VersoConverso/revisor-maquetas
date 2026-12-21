// Personas agregadas por correo antes de entrar por primera vez (altas/{correo}, con las revisiones que se le asignaron).
// Al entrar con esa cuenta de Google se registra en ellas y el alta se borra.
import { F, dref, ts } from './fb.js';

const done = new Map();
// Devuelve cuántas revisiones se le agregaron; una sola vez por sesión abierta
export function claimAlta(u) {
  if (!u || u.isAnonymous || !u.emailVerified || !u.email) return Promise.resolve(0);
  if (!done.has(u.uid)) done.set(u.uid, claim(u).catch((e) => { console.warn(e); return 0; }));
  return done.get(u.uid);
}
async function claim(u) {
  const ref = dref('altas', u.email.toLowerCase());
  const a = await F.getDoc(ref).catch(() => null); if (!a || !a.exists()) return 0;
  const name = (u.displayName || u.email.split('@')[0]).slice(0, 60); let n = 0;
  for (const rid of a.data().reviews || []) {
    const mref = dref('reviews', rid, 'members', u.uid);
    const m = await F.getDoc(mref);
    if (!m.exists()) await F.setDoc(mref, { name, alta: true, anon: false, joinedAt: ts() });
    const r = await F.getDoc(dref('reviews', rid));
    if (!r.exists()) { await F.deleteDoc(mref); continue; } // la revisión ya se borró
    await F.setDoc(dref('users', u.uid, 'joined', rid), { name: r.data().name, projectName: r.data().projectName || '', joinedAt: ts() }); n++;
  }
  await F.deleteDoc(ref);
  return n;
}
