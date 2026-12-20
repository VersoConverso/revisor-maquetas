// Instalar la app en el teléfono o la computadora. En Android y Chrome sale el botón; en iPhone, instrucciones.
import { el } from './util.js';

let deferred = null;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; renderHint(); });
window.addEventListener('appinstalled', () => { deferred = null; document.getElementById('install-bar')?.remove(); });

export function canShowInstall() { return !isStandalone() && (!!deferred || isIos()); }

export function installBlock() {
  if (isStandalone()) return null;
  if (deferred) return button();
  if (isIos()) return iosHelp();
  return null;
}
function button() {
  return el('div', { class: 'note install', id: 'install-bar' },
    el('p', { class: 'strong', text: 'Instala la app en tu pantalla de inicio' }),
    el('p', { class: 'muted small', text: 'Se abre como una app, sin barra del navegador.' }),
    el('button', { class: 'btn primary', text: 'Instalar', on: { click: async () => {
      if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; document.getElementById('install-bar')?.remove();
    } } }));
}
function iosHelp() {
  return el('div', { class: 'note install', id: 'install-bar' },
    el('p', { class: 'strong', text: 'Instala la app en tu iPhone' }),
    el('p', { class: 'muted small', text: 'Toca el botón Compartir de Safari y elige «Agregar a pantalla de inicio».' }));
}
function renderHint() {
  // Si la pantalla ya está abierta, muestra el aviso en la primera página disponible
  const host = document.querySelector('.page'); if (!host || document.getElementById('install-bar')) return;
  const b = button(); host.prepend(b);
}
export function registerSw() {
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
}
