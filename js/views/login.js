import { el, toast, icon } from '../util.js';
import { auth, F, db, dref, ts, track } from '../fb.js';
import { route, go } from '../app.js';
import { ADMIN_EMAILS, APP_NAME } from '../config.js';

export function nextParam() { const m = location.hash.match(/[?&]next=([^&]+)/); return m ? decodeURIComponent(m[1]) : '#/'; }
const ERR = {
  'auth/invalid-credential': 'Correo o contraseña incorrectos.', 'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.', 'auth/email-already-in-use': 'Ya hay una cuenta con ese correo. Prueba entrar.',
  'auth/weak-password': 'La contraseña es muy corta. Usa al menos 6 caracteres.', 'auth/invalid-email': 'Ese correo no parece correcto.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.', 'auth/network-request-failed': 'No hay conexión. Revisa tu internet.',
  'auth/operation-not-allowed': 'Este tipo de acceso aún no está activado.'
};
export const errText = (e) => ERR[e?.code] || 'No se pudo. Intenta de nuevo.';

export async function saveProfile(user, name) {
  await F.setDoc(dref('users', user.uid), { name, email: user.email || '', updatedAt: ts() });
}

route('/entrar', async (app) => {
  let mode = 'in';
  const next = nextParam();
  const form = el('form', { class: 'card stack', novalidate: true });
  const draw = () => {
    form.replaceChildren();
    const email = el('input', { class: 'field', type: 'email', autocomplete: 'email', placeholder: 'Correo', required: true });
    const pass = el('input', { class: 'field', type: 'password', autocomplete: mode === 'in' ? 'current-password' : 'new-password', placeholder: 'Contraseña', required: true });
    const name = el('input', { class: 'field', type: 'text', autocomplete: 'name', placeholder: 'Tu nombre', maxLength: 60 });
    const msg = el('p', { class: 'error', role: 'alert' });
    const btn = el('button', { class: 'btn primary block', type: 'submit', text: mode === 'in' ? 'Entrar' : 'Crear cuenta' });
    form.append(
      el('div', { class: 'seg' },
        el('button', { type: 'button', class: mode === 'in' ? 'on' : '', text: 'Entrar', on: { click: () => { mode = 'in'; draw(); } } }),
        el('button', { type: 'button', class: mode === 'up' ? 'on' : '', text: 'Crear cuenta', on: { click: () => { mode = 'up'; draw(); } } })),
      mode === 'up' ? name : null, email, pass, msg, btn,
      mode === 'in' ? el('button', { type: 'button', class: 'link', text: 'Olvidé mi contraseña', on: { click: async () => {
        if (!email.value.trim()) { msg.textContent = 'Escribe tu correo arriba y vuelve a tocar.'; return; }
        try { await F.sendPasswordResetEmail(auth, email.value.trim()); toast('Te enviamos un correo para cambiar la contraseña.'); } catch (e) { msg.textContent = errText(e); }
      } } }) : null);
    form.onsubmit = async (ev) => {
      ev.preventDefault(); msg.textContent = '';
      if (!email.value.trim() || !pass.value) { msg.textContent = 'Escribe tu correo y tu contraseña.'; return; }
      if (mode === 'up' && !name.value.trim()) { msg.textContent = 'Escribe tu nombre para que los demás sepan quién propone.'; return; }
      btn.disabled = true;
      try {
        if (mode === 'in') { await F.signInWithEmailAndPassword(auth, email.value.trim(), pass.value); track('login'); }
        else {
          const c = await F.createUserWithEmailAndPassword(auth, email.value.trim(), pass.value);
          await F.updateProfile(c.user, { displayName: name.value.trim() });
          await saveProfile(c.user, name.value.trim());
          if (ADMIN_EMAILS.includes(c.user.email.toLowerCase())) { try { await F.sendEmailVerification(c.user); toast('Te enviamos un correo para confirmar tu cuenta de administración.'); } catch {} }
          track('sign_up');
        }
        go(next);
      } catch (e) { msg.textContent = errText(e); btn.disabled = false; }
    };
  };
  draw();
  app.append(el('div', { class: 'page narrow' },
    el('div', { class: 'brand' }, el('div', { class: 'logo', text: 'M' }), el('h1', { text: APP_NAME }),
      el('p', { class: 'muted', text: 'Revisa maquetas con tu equipo: marca, anota y propón cambios.' })),
    form,
    el('p', { class: 'muted small center', text: '¿Te invitaron con un enlace? Ábrelo desde tu mensaje; ahí puedes entrar solo con tu nombre.' }),
    el('p', { class: 'muted small center' }, el('a', { href: 'privacidad.html', text: 'Privacidad' }))));
});
