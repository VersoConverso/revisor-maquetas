import { el, sheet, toast, icon, confirmSheet } from '../util.js';
import { auth, F, me, dref, db, col } from '../fb.js';
import { go } from '../app.js';
import { saveProfile } from './login.js';

export function openAccount() {
  const u = me(); if (!u) return;
  sheet((b, close) => {
    const name = el('input', { class: 'field', value: u.name, maxLength: 60, 'aria-label': 'Tu nombre' });
    b.append(el('h2', { text: 'Mi cuenta' }),
      el('p', { class: 'muted', text: u.anon ? 'Entraste solo con tu nombre. Si borras los datos del navegador, vuelve a abrir el enlace de la revisión.' : u.email }),
      u.pendingAdmin ? el('div', { class: 'note warn' }, el('p', { text: 'Tu correo está en la lista de administración, pero falta confirmarlo. Revisa tu bandeja y toca el enlace que te enviamos.' }),
        el('div', { class: 'row' },
          el('button', { class: 'btn ghost', text: 'Reenviar correo', on: { click: async () => { try { await F.sendEmailVerification(auth.currentUser); toast('Listo, revisa tu correo.'); } catch { toast('Intenta más tarde.', 'err'); } } } }),
          el('button', { class: 'btn primary', text: 'Ya lo confirmé', on: { click: async () => { await F.reload(auth.currentUser); await auth.currentUser.getIdToken(true); close(); location.reload(); } } }))) : null,
      el('label', { class: 'label', text: 'Tu nombre' }), name,
      el('div', { class: 'row end' },
        el('button', { class: 'btn ghost', text: 'Cerrar sesión', on: { click: async () => {
          if (u.anon && !(await confirmSheet({ title: '¿Salir?', text: 'Para volver tendrás que abrir otra vez el enlace de la revisión.', ok: 'Salir', danger: true }))) return;
          close(); await F.signOut(auth); go('#/entrar'); } } }),
        el('button', { class: 'btn primary', text: 'Guardar', on: { click: async () => {
          const n = name.value.trim(); if (!n) return;
          try { await F.updateProfile(auth.currentUser, { displayName: n }); await saveProfile(auth.currentUser, n);
            // El mismo nombre en cada revisión donde entró con enlace (con él firma sus propuestas)
            const js = await F.getDocs(col('users', u.uid, 'joined')).catch(() => null);
            for (const d of js ? js.docs : []) await F.updateDoc(dref('reviews', d.id, 'members', u.uid), { name: n }).catch(() => {});
            toast('Guardado'); close(); location.reload(); } catch { toast('No se pudo guardar.', 'err'); } } } })));
  });
}
