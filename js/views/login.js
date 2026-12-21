import { el, toast, icon } from '../util.js';
import { auth, F, db, dref, ts, track, useEmu } from '../fb.js';
import { route, go } from '../app.js';
import { APP_NAME } from '../config.js';

export function nextParam() { const m = location.hash.match(/[?&]next=([^&]+)/); return m ? decodeURIComponent(m[1]) : '#/'; }

export async function saveProfile(user, name) {
  await F.setDoc(dref('users', user.uid), { name, email: user.email || '', updatedAt: ts() });
}

route('/entrar', async (app) => {
  const next = nextParam();
  const msg = el('p', { class: 'error', role: 'alert' });
  const btn = el('button', { class: 'btn primary block', type: 'button', text: 'Entrar con Google', on: { click: async () => {
    msg.textContent = ''; btn.disabled = true;
    try {
      const provider = new F.GoogleAuthProvider(); provider.setCustomParameters({ prompt: 'select_account' });
      const c = await F.signInWithPopup(auth, provider);
      await saveProfile(c.user, c.user.displayName || (c.user.email || '').split('@')[0]);
      track('login_google'); go(next);
    } catch (e) {
      console.error(e);
      msg.textContent = e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request' ? '' :
        e.code === 'auth/operation-not-allowed' ? 'Falta activar Google en Firebase (Authentication → Google).' :
        e.code === 'auth/unauthorized-domain' ? 'Este dominio no está autorizado en Firebase.' :
        e.code === 'auth/network-request-failed' ? 'No hay conexión. Revisa tu internet.' : 'No se pudo entrar. Intenta de nuevo.' + (e.code ? ' (' + e.code.replace('auth/', '') + ')' : e.message ? ' (' + String(e.message).slice(0, 80) + ')' : '');
      btn.disabled = false;
    }
  } } });
  app.append(el('div', { class: 'page narrow' },
    el('div', { class: 'brand' }, el('div', { class: 'logo', text: 'M' }), el('h1', { text: APP_NAME }),
      el('p', { class: 'muted', text: 'Revisa maquetas con tu equipo: marca, anota y propón cambios.' })),
    el('div', { class: 'card stack' }, btn, msg),
    useEmu ? testForm(next) : null,
    el('p', { class: 'muted small center', text: '¿Te invitaron con un enlace? Ábrelo desde tu mensaje; ahí entras con tu cuenta de Google.' }),
    el('p', { class: 'muted small center' }, el('a', { href: 'privacidad.html', text: 'Privacidad' }))));
});

// Solo en pruebas locales con el emulador (nunca aparece en el sitio publicado)
function testForm(next) {
  const email = el('input', { class: 'field', type: 'email', placeholder: 'Correo (prueba)' });
  const pass = el('input', { class: 'field', type: 'password', placeholder: 'Contraseña (prueba)' });
  const f = el('form', { class: 'card stack' }, email, pass, el('button', { class: 'btn ghost', type: 'submit', text: 'Entrar (emulador)' }));
  f.onsubmit = async (e) => { e.preventDefault(); await F.signInWithEmailAndPassword(auth, email.value, pass.value); go(next); };
  return f;
}
