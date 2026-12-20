import { el, toast } from '../util.js';
import { auth, F, db, dref, ts, me, track } from '../fb.js';
import { route, go } from '../app.js';
import { APP_NAME } from '../config.js';

route('/unirse/:rid/:token', async (app, rid, token) => {
  const u = me();
  const name = el('input', { class: 'field', placeholder: 'Tu nombre', maxLength: 60, value: u && !u.anon ? u.name : '', autocomplete: 'name' });
  const msg = el('p', { class: 'error', role: 'alert' });
  const join = async (btn) => {
    const n = name.value.trim() || (u && !u.anon ? u.name : ''); msg.textContent = '';
    if (!n) { msg.textContent = 'Escribe tu nombre para que sepan quién propone.'; return; }
    btn.disabled = true;
    try {
      let user = auth.currentUser;
      if (!user) { user = (await F.signInAnonymously(auth)).user; }
      if (user.isAnonymous && user.displayName !== n) await F.updateProfile(user, { displayName: n });
      await F.setDoc(dref('reviews', rid, 'members', user.uid), { name: n, token, anon: user.isAnonymous, joinedAt: ts() });
      const rev = await F.getDoc(dref('reviews', rid));
      await F.setDoc(dref('users', user.uid, 'joined', rid), { name: rev.data().name, projectName: rev.data().projectName || '', joinedAt: ts() });
      track('join_review'); go('#/r/' + rid);
    } catch (e) {
      console.error(e);
      msg.textContent = /permission|insufficient/i.test(e.message) ? 'Este enlace ya no sirve. Pide uno nuevo a quien te invitó.' :
        e.code === 'auth/operation-not-allowed' ? 'Falta activar el acceso con nombre en Firebase (Authentication → Anónimo).' : 'No se pudo entrar. Revisa tu conexión.';
      btn.disabled = false;
    }
  };
  const b1 = el('button', { class: 'btn primary block', text: u && !u.anon ? 'Entrar como ' + (u.name) : 'Entrar con mi nombre', on: { click: () => join(b1) } });
  app.append(el('div', { class: 'page narrow' },
    el('div', { class: 'brand' }, el('div', { class: 'logo', text: 'M' }), el('h1', { text: 'Te invitaron a revisar maquetas' }),
      el('p', { class: 'muted', text: 'Verás las pantallas, podrás marcarlas con trazos y escribir tus propuestas de cambio. No necesitas cuenta de Claude.' })),
    el('div', { class: 'card stack' }, el('label', { class: 'label', text: '¿Cómo te llamas?' }), name, msg, b1,
      !u ? el('p', { class: 'muted small center' }, '¿Prefieres usar tu cuenta? ', el('a', { href: '#/entrar?next=' + encodeURIComponent(location.hash), text: 'Entra con Google' })) : null,
      u && !u.anon ? el('p', { class: 'muted small center' }, 'Ya tienes sesión con tu cuenta de Google (' + (u.email || u.name) + '). ¿Otra persona? ',
        el('button', { class: 'link', type: 'button', text: 'Cerrar sesión', on: { click: async () => { await F.signOut(auth); location.reload(); } } })) : null),
    el('p', { class: 'muted small center', text: APP_NAME + ' usa estadísticas de uso anónimas para mejorar. Tus propuestas solo las ve el equipo de la revisión.' })));
});
