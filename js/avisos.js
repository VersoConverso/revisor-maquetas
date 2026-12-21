// Avisos (campana): cada aviso se escribe en la bandeja de quien debe enterarse, users/{uid}/avisos.
// Son de mejor esfuerzo: si uno falla, lo que hiciste (proponer, aprobar, responder) ya quedó guardado.
import { el, icon, clear, sheet, fmtDate } from './util.js';
import { F, col, dref, ts, me, onAuth } from './fb.js';
import { go } from './app.js';

const TXT = {
  detalle: (a) => `${a.byName} pidió más detalle de tu propuesta${a.code ? ' en ' + a.code : ''}`,
  aprobado: (a) => `Tu propuesta${a.code ? ' en ' + a.code : ''} fue aprobada`,
  hecho: (a) => `Tu propuesta${a.code ? ' en ' + a.code : ''} ya está hecha`,
  respuesta: (a) => `${a.byName} respondió a tu propuesta${a.code ? ' en ' + a.code : ''}`,
  propuesta: (a) => `${a.byName} propuso un cambio${a.code ? ' en ' + a.code : ''}`,
  idea: (a) => `${a.byName} propuso algo nuevo`,
  contesto: (a) => `${a.byName} escribió en una propuesta${a.code ? ' de ' + a.code : ''}`,
  revision: (a) => `${a.byName} te invita a una revisión nueva`
};
export const avisoTitle = (a) => (TXT[a.t] || (() => 'Aviso'))(a);
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// ---------- enviar ----------
const sent = new Map(); // nid → avisos que escribí (para quitarlos con «Deshacer» o si se borra la propuesta)
export async function avisar(to, a) {
  const u = me(); if (!u || !to || to === u.uid) return null;
  const data = { t: a.t, rid: a.rid, by: u.uid, byName: cut(a.byName, 60), at: ts(), read: false };
  for (const k of ['nid', 'sid', 'code', 'rname']) if (a[k]) data[k] = cut(a[k], k === 'rname' ? 120 : k === 'sid' ? 80 : k === 'code' ? 20 : 40);
  if (a.text) data.text = cut(a.text, 160);
  if (a.link) data.link = a.link;
  try {
    const ref = await F.addDoc(col('users', to, 'avisos'), data);
    if (a.nid) { if (!sent.has(a.nid)) sent.set(a.nid, []); sent.get(a.nid).push(ref); }
    return ref;
  } catch (e) { console.warn('aviso', e?.code || e); return null; }
}
let adminsP = null;
const adminIds = () => (adminsP ||= F.getDocs(col('admins')).then((s) => s.docs.map((d) => d.id)).catch(() => { adminsP = null; return []; }));
export async function avisarAdmins(a) {
  const ids = await adminIds(); const u = me();
  return Promise.all(ids.filter((id) => id !== u?.uid).map((id) => avisar(id, a)));
}
// Quita los avisos que escribí sobre una propuesta (o solo los pasados)
export async function retirar(nid, refs) {
  const list = refs || sent.get(nid) || [];
  if (!refs) sent.delete(nid);
  await Promise.all(list.filter(Boolean).map((r) => F.deleteDoc(r).catch(() => {})));
}

// ---------- recibir ----------
const S = { list: [], unread: 0, off: null, uid: null };
const btns = new Set();
function paintBtn(b) {
  const n = b.querySelector('.badge'); n.textContent = S.unread > 9 ? '9+' : String(S.unread); n.hidden = !S.unread;
  b.setAttribute('aria-label', S.unread ? `Avisos: ${S.unread} sin leer` : 'Avisos');
}
function paintBadges() {
  for (const b of [...btns]) {
    // un botón recién hecho aún no está en la página; se suelta cuando ya estuvo y la pantalla se cerró
    if (b.isConnected) b._on = true; else if (b._on) { btns.delete(b); continue; }
    paintBtn(b);
  }
  try { if (S.unread) navigator.setAppBadge?.(S.unread); else navigator.clearAppBadge?.(); } catch {}
}
onAuth((user) => {
  if (S.off) { S.off(); S.off = null; } S.list = []; S.unread = 0; S.uid = user?.uid || null; adminsP = null;
  if (!user) { paintBadges(); return; }
  S.off = F.onSnapshot(F.query(col('users', user.uid, 'avisos'), F.orderBy('at', 'desc'), F.limit(50)), (s) => {
    S.list = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    S.unread = S.list.filter((a) => !a.read).length; paintBadges(); if (S.repaint) S.repaint();
  }, (e) => console.warn('avisos', e?.code || e));
  // La administración se anota para que le lleguen los avisos de propuestas nuevas
  const u = me();
  if (u?.admin) F.setDoc(dref('admins', u.uid), { name: cut(u.name, 60), email: (u.email || '').toLowerCase(), at: ts() }).catch(() => {});
  // Si ya no es administrador, deja de recibir los avisos de la administración
  else if (u && !u.anon) F.deleteDoc(dref('admins', u.uid)).catch(() => {});
});

const linkOf = (a) => {
  if (a.t === 'revision') return a.link;
  const r = ['respuesta', 'contesto'].includes(a.t) ? '&r=1' : ''; // abre las respuestas para ver lo que te escribieron
  return a.sid && a.sid !== '_nuevo' ? `#/r/${a.rid}/s/${a.sid}?n=${a.nid}${r}` : `#/r/${a.rid}?t=cambios&n=${a.nid}${r}`;
};
const markRead = (a) => (a.read ? null : F.updateDoc(dref('users', S.uid, 'avisos', a.id), { read: true }).catch(() => {}));

export function avisosBtn() {
  if (!me()) return null;
  const b = el('button', { class: 'iconbtn bell', 'aria-label': 'Avisos', title: 'Avisos', on: { click: openAvisos } }, icon('bell'), el('span', { class: 'badge', hidden: true }));
  btns.add(b); paintBtn(b); return b;
}
export function openAvisos() {
  sheet((b, close) => {
    const box = el('div', { class: 'avisos' });
    const paint = () => {
      clear(box);
      const head = el('div', { class: 'row between' }, el('h2', { text: 'Avisos', style: 'margin:0' }),
        S.unread ? el('button', { class: 'link', text: 'Marcar todo como leído', on: { click: () => S.list.forEach(markRead) } }) : null);
      box.append(head);
      if (!S.list.length) { box.append(el('div', { class: 'empty' }, icon('bell', 28), el('p', { text: 'No tienes avisos.' }), el('p', { class: 'muted small', text: 'Aquí te avisamos cuando te pidan detalle, respondan o revisen tus propuestas, y cuando te inviten a una revisión nueva.' }))); return; }
      for (const a of S.list) {
        box.append(el('button', { class: 'aviso' + (a.read ? '' : ' new'), on: { click: () => { markRead(a); close(); const l = linkOf(a); if (l) go(l); } } },
          el('span', { class: 'dot', 'aria-hidden': 'true' }),
          el('span', { class: 'aviso-body' },
            el('span', { class: 'aviso-t', text: avisoTitle(a) }),
            a.text ? el('span', { class: 'aviso-x', text: '«' + a.text + '»' }) : null,
            el('span', { class: 'muted small', text: [a.rname, a.at ? fmtDate(a.at) : ''].filter(Boolean).join(' · ') }))));
      }
    };
    S.repaint = paint; paint(); b.append(box);
  }, { onClose: () => { S.repaint = null; } });
}
