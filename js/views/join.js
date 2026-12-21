import { el } from '../util.js';
import { auth, db, F, dref, ts, me, track, useEmu } from '../fb.js';
import { go } from '../app.js';
import { APP_NAME } from '../config.js';
import { saveProfile } from './login.js';

// Entrar a una revisión con el enlace de invitación: con la cuenta de Google.
// (Solo en las pruebas con emulador queda además la entrada con solo el nombre.)
// Con iid (invitación de un solo uso): solo sirve con la cuenta del correo invitado y se gasta al entrar.
const inviteError = (txt) => Object.assign(new Error(txt), { shown: true });
async function useInvite(user, rid, iid, n) {
  const ir = dref('reviews', rid, 'invites', iid);
  let iv;
  try { iv = await F.getDoc(ir); } catch (e) {
    if (e.code === 'permission-denied' || /permission|insufficient/i.test(e.message)) throw inviteError('Esta invitación es para otra cuenta de Google' + (user.email ? ' (entraste como ' + user.email + ')' : '') + '. Cierra sesión y entra con la cuenta a la que te invitaron.');
    throw e;
  }
  const d = iv.data();
  if (d.state === 'used' && d.usedBy === user.uid) return; // ya había entrado con ella
  if (d.state === 'used') throw inviteError('Esta invitación ya se usó. Pide una nueva a quien te invitó.');
  if (d.state !== 'pending') throw inviteError('Esta invitación se desactivó. Pide una nueva a quien te invitó.');
  const mref = dref('reviews', rid, 'members', user.uid);
  const mine = await F.getDoc(mref).catch(() => null);
  const b = F.writeBatch(db);
  if (!mine || !mine.exists()) b.set(mref, { name: n, invite: iid, anon: false, joinedAt: ts() });
  b.update(ir, { state: 'used', usedBy: user.uid, usedAt: ts() });
  await b.commit();
}

export default async (app, rid, token, iid) => {
  const u = me(); const google = u && !u.anon;
  const msg = el('p', { class: 'error', role: 'alert' });
  const joinAs = async (user, n) => {
    if (iid) await useInvite(user, rid, iid, n);
    else await F.setDoc(dref('reviews', rid, 'members', user.uid), { name: n, token, anon: user.isAnonymous, joinedAt: ts() });
    const rev = await F.getDoc(dref('reviews', rid));
    await F.setDoc(dref('users', user.uid, 'joined', rid), { name: rev.data().name, projectName: rev.data().projectName || '', joinedAt: ts() });
    track('join_review'); go('#/r/' + rid);
  };
  const fail = (e, btn) => {
    console.error(e);
    msg.textContent = e.shown ? e.message : e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request' ? '' :
      e.code === 'permission-denied' || /permission|insufficient/i.test(e.message) ? 'Este enlace ya no sirve. Pide uno nuevo a quien te invitó.' :
      e.code === 'auth/operation-not-allowed' ? 'Falta activar Google en Firebase (Authentication → Google).' :
      e.code === 'auth/network-request-failed' ? 'No hay conexión. Revisa tu internet.' : 'No se pudo entrar. Intenta de nuevo.' + (e.code ? ' (' + e.code.replace('auth/', '') + ')' : e.message ? ' (' + String(e.message).slice(0, 80) + ')' : '');
    btn.disabled = false;
  };
  const b1 = el('button', { class: 'btn primary block', type: 'button', text: google ? 'Entrar como ' + u.name : 'Entrar con Google', on: { click: async () => {
    msg.textContent = ''; b1.disabled = true;
    try {
      let user = auth.currentUser;
      if (!google) {
        const provider = new F.GoogleAuthProvider(); provider.setCustomParameters({ prompt: 'select_account' });
        user = (await F.signInWithPopup(auth, provider)).user;
        await saveProfile(user, user.displayName || (user.email || '').split('@')[0]);
      }
      await joinAs(user, user.displayName || (user.email || '').split('@')[0] || 'Sin nombre');
    } catch (e) { fail(e, b1); }
  } } });

  // Solo con el emulador (pruebas): entrar con un nombre, sin cuenta
  let testBox = null;
  if (useEmu && !iid) {
    const name = el('input', { class: 'field', placeholder: 'Tu nombre', maxLength: 60 });
    const b2 = el('button', { class: 'btn ghost block', type: 'button', text: 'Entrar con mi nombre', on: { click: async () => {
      const n = name.value.trim(); if (!n) { msg.textContent = 'Escribe tu nombre.'; return; }
      b2.disabled = true;
      try { const user = auth.currentUser || (await F.signInAnonymously(auth)).user; if (user.isAnonymous && user.displayName !== n) await F.updateProfile(user, { displayName: n }); await joinAs(user, n); } catch (e) { fail(e, b2); }
    } } });
    testBox = el('div', { class: 'stack' }, el('p', { class: 'muted small', text: 'Solo pruebas (emulador):' }), name, b2);
  }

  app.append(el('div', { class: 'page narrow' },
    el('div', { class: 'brand' }, el('div', { class: 'logo', text: 'M' }), el('h1', { text: 'Te invitaron a revisar maquetas' }),
      el('p', { class: 'muted', text: 'Verás las pantallas, podrás marcarlas con trazos y escribir tus propuestas de cambio. Entras con tu cuenta de Google; no necesitas cuenta de Claude.' }),
      iid ? el('p', { class: 'muted small', text: 'Esta invitación es solo para ti: entra con la cuenta de Google a la que te la enviaron. Sirve una sola vez.' }) : null),
    el('div', { class: 'card stack' }, b1, msg,
      google ? el('p', { class: 'muted small center' }, '¿Otra persona? ',
        el('button', { class: 'link', type: 'button', text: 'Cerrar sesión', on: { click: async () => { await F.signOut(auth); location.reload(); } } })) : null,
      testBox),
    el('p', { class: 'muted small center', text: APP_NAME + ' usa estadísticas de uso anónimas para mejorar. Tus propuestas solo las ve el equipo de la revisión. Solo se guarda tu nombre y tu correo de Google.' }),
    el('p', { class: 'muted small center' }, el('a', { href: 'privacidad.html', text: 'Privacidad' }))));
};
