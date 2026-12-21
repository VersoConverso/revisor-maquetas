import { el, $, clear, icon, toast } from './util.js';
import { state, onAuth, me, auth, F, pageView } from './fb.js';
import { APP_NAME } from './config.js';
import './prefs.js';
import { claimAlta } from './altas.js';

const routes = [];
// kind = nombre de la pantalla para las estadísticas, sin ids ni enlaces (p. ej. /r/:rid/s/:sid → r/s)
export function route(pattern, loader) { routes.push({ re: new RegExp('^' + pattern.replace(/:[a-z]+/g, '([^/]+)') + '$'), load: loader, kind: pattern.replace(/\/:[a-z]+/g, '').replace(/^\//, '') || 'inicio' }); }
export const go = (h) => { if (location.hash === h) render(); else location.hash = h; };
export const root = () => $('#app');
let cleanup = null;
history.scrollRestoration = 'manual'; // el lugar al regresar lo pone cada pantalla (scrollback.js)
export function onLeave(fn) { const prev = cleanup; cleanup = () => { try { prev && prev(); } catch {} try { fn(); } catch {} }; }

import { installBlock } from './install.js';
export async function render() {
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  if (!state.ready) return;
  // Recién entró o salió y aún se está viendo su rol: al terminar se vuelve a pintar
  if ((auth.currentUser?.uid || null) !== (state.user?.uid || null)) return;
  const path = (location.hash.slice(1) || '/').split('?')[0];
  const r = routes.find((x) => x.re.test(path));
  const app = clear(root()).appendChild(el('div', { class: 'route' })); window.scrollTo(0, 0);
  document.title = APP_NAME;
  if (!r) { app.append(notFound()); return; }
  const args = path.match(r.re).slice(1).map(decodeURIComponent);
  pageView(r.kind);
  try { await r.load(app, ...args); } catch (e) { console.error(e); app.append(errorBox(e)); }
}
export function notFound() { return el('div', { class: 'page narrow center' }, el('h1', { text: 'No encontré esa página' }), el('a', { class: 'btn primary', href: '#/', text: 'Ir al inicio' })); }
export function errorBox(e) {
  const denied = /permission|insufficient/i.test(e?.message || '');
  return el('div', { class: 'page narrow center' }, el('h1', { text: denied ? 'No tienes acceso a esto' : 'Algo salió mal' }),
    el('p', { class: 'muted', text: denied ? 'Pide a quien te invitó que te comparta el enlace de la revisión.' : 'Intenta de nuevo. Si sigue igual, avísanos.' }),
    el('a', { class: 'btn primary', href: '#/', text: 'Ir al inicio' }));
}

// Barra superior de pantallas de paso: ← y título
export function topbar({ title, sub, back, actions = [] }) {
  return el('header', { class: 'topbar' },
    back ? el('a', { class: 'iconbtn', href: back, 'aria-label': 'Volver' }, icon('back')) : null,
    el('div', { class: 'tb-title' }, el('div', { class: 'tb-main', text: title }), sub ? el('div', { class: 'tb-sub', text: sub }) : null),
    el('div', { class: 'tb-actions' }, actions));
}

export function accountMenu() {
  const u = me(); if (!u) return null;
  return el('button', { class: 'avatar', 'aria-label': 'Mi cuenta', text: (u.name[0] || '?').toUpperCase(), on: { click: () => import('./views/account.js').then((m) => m.openAccount()) } });
}

window.addEventListener('hashchange', render);
onAuth((u) => {
  render();
  // Agregada por correo antes de entrar: si abrió directo una revisión, se vuelve a pintar ya con acceso
  claimAlta(u).then((n) => { if (n && location.hash.startsWith('#/r/')) render(); });
  // Su ficha (nombre y correo) para que la administración la vea en «Usuarios»; una vez por sesión
  if (u && !u.isAnonymous && u.email) {
    const k = 'rm-prof-' + u.uid;
    if (!sessionStorage.getItem(k)) import('./fb.js').then(({ dref, ts }) => F.setDoc(dref('users', u.uid), { name: (u.displayName || u.email.split('@')[0]).slice(0, 60), email: u.email, updatedAt: ts() }))
      .then(() => sessionStorage.setItem(k, '1')).catch(() => {});
  }
});
