import { el, sheet, toast, icon, confirmSheet } from '../util.js';
import { auth, F, me, dref, db, col } from '../fb.js';
import { go } from '../app.js';
import { saveProfile } from './login.js';
import { pref, setPref } from '../prefs.js';

export function openAccount() {
  const u = me(); if (!u) return;
  sheet((b, close) => {
    const name = el('input', { class: 'field', value: u.name, maxLength: 60, 'aria-label': 'Tu nombre' });
    // Los ajustes se aplican y se guardan al tocarlos
    const save = async (k, v) => { if (!(await setPref(k, v))) toast('Por ahora se guardó solo en este dispositivo.'); };
    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Apariencia' }, ...[['auto', 'Automática'], ['claro', 'Clara'], ['oscuro', 'Oscura']].map(([v, t]) =>
      el('button', { class: pref('tema') === v ? 'on' : '', 'aria-pressed': pref('tema') === v, text: t, on: { click: (e) => {
        for (const x of seg.children) { x.classList.toggle('on', x === e.currentTarget); x.setAttribute('aria-pressed', x === e.currentTarget); } save('tema', v); } } })));
    b.append(el('h2', { text: 'Mi cuenta' }),
      el('p', { class: 'muted', text: u.anon ? 'Entraste solo con tu nombre. Si borras los datos del navegador, vuelve a abrir el enlace de la revisión.' : u.email }),
      u.pendingAdmin ? el('div', { class: 'note warn' }, el('p', { text: 'Tu correo está en la lista de administración, pero falta confirmarlo. Revisa tu bandeja y toca el enlace que te enviamos.' }),
        el('div', { class: 'row' },
          el('button', { class: 'btn ghost', text: 'Reenviar correo', on: { click: async () => { try { await F.sendEmailVerification(auth.currentUser); toast('Listo, revisa tu correo.'); } catch { toast('Intenta más tarde.', 'err'); } } } }),
          el('button', { class: 'btn primary', text: 'Ya lo confirmé', on: { click: async () => { await F.reload(auth.currentUser); await auth.currentUser.getIdToken(true); close(); location.reload(); } } }))) : null,
      el('label', { class: 'label', text: 'Tu nombre' }), el('div', { class: 'row' }, el('div', { class: 'grow' }, name),
        el('button', { class: 'btn primary', text: 'Guardar', on: { click: async () => {
          const n = name.value.trim(); if (!n) return;
          try { await F.updateProfile(auth.currentUser, { displayName: n }); await saveProfile(auth.currentUser, n);
            // El mismo nombre en cada revisión donde entró con enlace (con él firma sus propuestas)
            const js = await F.getDocs(col('users', u.uid, 'joined')).catch(() => null);
            for (const d of js ? js.docs : []) await F.updateDoc(dref('reviews', d.id, 'members', u.uid), { name: n }).catch(() => {});
            toast('Guardado'); close(); location.reload(); } catch { toast('No se pudo guardar.', 'err'); } } } })),
      el('h2', { text: 'Ajustes' }),
      el('div', { class: 'set-row' }, el('div', { class: 'strong', text: 'Apariencia' }), seg),
      el('label', { class: 'switch' }, el('span', {}, el('div', { class: 'strong', text: 'Textos de ayuda' }), el('div', { class: 'muted small', text: 'Los que salen sobre los controles al abrir una maqueta.' })),
        el('input', { type: 'checkbox', checked: pref('ayudas'), on: { change: (e) => save('ayudas', e.target.checked) } })),
      el('p', { class: 'muted small', text: 'Se guardan en tu cuenta: los tendrás igual en cualquier dispositivo.' }),
      el('div', { class: 'row end' },
        el('button', { class: 'btn ghost', text: 'Cerrar sesión', on: { click: async () => {
          if (u.anon && !(await confirmSheet({ title: '¿Salir?', text: 'Para volver tendrás que abrir otra vez el enlace de la revisión.', ok: 'Salir', danger: true }))) return;
          close(); await F.signOut(auth); go('#/entrar'); } } })));
  });
}
