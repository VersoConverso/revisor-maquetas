// «Pantalla»: la maqueta como se vería en la app real. En vertical ocupa todo el ancho y se recorre hacia abajo;
// en horizontal ocupa todo el alto. Un toque muestra u oculta los controles; deslizar a los lados pasa de maqueta.
import { el, icon, clear, toast } from '../../util.js';
import { onLeave } from '../../app.js';
import { store, getShot, notesOf, pinNumber } from '../../store.js';
import { pref, setPref } from '../../prefs.js';
import { paintStrokes, parse } from './strokes.js';
import { pinEl } from './pinshape.js';
import { onSwipe } from './swipe.js';
import { setupBounce } from './bounce.js';
import { setupSlide } from './slide.js';

export function openFull(C) {
  if (document.querySelector('.full')) return;
  let i = store.screens.findIndex((x) => x.id === C.sid), marks = false, closed = false, asked = false, turn = 0;
  const img = el('img', { draggable: false }), canvas = el('canvas'), pins = el('div');
  const inner = el('div', { class: 'full-in' }, img, canvas, pins);
  const view = el('div', { class: 'full-view' }, inner);
  const name = el('div', { class: 'tb-main' }), spot = el('div', { class: 'tb-sub' }), title = el('div', { class: 'tb-title' }, name, spot);
  const b = (ic, label, fn) => el('button', { class: 'iconbtn', 'aria-label': label, title: label, on: { click: fn } }, icon(ic));
  const eye = b('eye', 'Ver marcas', () => { marks = !marks; paint(); });
  const prev = b('chevL', 'Anterior', () => show(i - 1)), next = b('chevR', 'Siguiente', () => show(i + 1));
  const bar = el('div', { class: 'full-bar' }, b('x', 'Salir de pantalla completa', () => leave()), title, eye, prev, next);
  const box = el('div', { class: 'full', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Maqueta en pantalla completa' }, view, bar);
  const controls = (on) => { box.classList.toggle('ctl', on); bar.inert = !on; };

  function paint() {
    eye.classList.toggle('on', marks); eye.setAttribute('aria-pressed', marks);
    clear(pins); const w = inner.clientWidth, h = inner.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    if (!marks || !w || !h) return;
    const notes = notesOf(store.screens[i].id);
    paintStrokes(canvas.getContext('2d'), canvas.width, canvas.height, notes.map((n) => ({ strokes: parse(n) })));
    for (const n of notes) {
      if (!n.pin) continue;
      const p = pinEl(pinNumber(n)); p.tabIndex = -1; p.style.left = n.pin.x * 100 + '%'; p.style.top = n.pin.y * 100 + '%';
      p.classList.toggle('up', n.pin.y * h < 40); pins.append(p);
    }
  }
  async function show(k) {
    const s = store.screens[k]; if (!s) return;
    i = k; const t = ++turn;
    name.textContent = s.code + ' · ' + s.title; spot.textContent = (k + 1) + ' de ' + store.screens.length; prev.disabled = !k; next.disabled = k === store.screens.length - 1;
    const src = await getShot(s.id).catch(() => null); if (t !== turn || closed) return;
    if (src) { img.src = src; await img.decode().catch(() => {}); } else { img.removeAttribute('src'); toast('Esta maqueta aún no tiene imagen.'); }
    if (t !== turn || closed) return;
    img.alt = 'Maqueta ' + s.code; view.scrollTop = 0; paint(); slide.reset(); slide.prepare();
  }

  // La vecina, del tamaño que tendrá: al ancho en vertical, a lo alto en horizontal
  const size = (im) => { const wide = matchMedia('(orientation:landscape)').matches; im.style.width = wide ? 'auto' : view.clientWidth + 'px'; im.style.height = wide ? view.clientHeight + 'px' : 'auto'; };
  const slide = setupSlide({ frame: view, near: (d) => store.screens[i + d], size, go: (s, d) => show(i + d) });
  setupBounce(view, inner, { slide });
  // Un toque muestra u oculta los controles, dos salen; deslizar a los lados cambia de maqueta
  let st = null, tap = null;
  onSwipe(bar, slide);
  view.addEventListener('pointerdown', (e) => { st = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; });
  view.addEventListener('pointercancel', () => { st = null; });
  view.addEventListener('pointerup', (e) => {
    if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; st = null;
    if (Math.hypot(dx, dy) < 10) {
      if (tap) { clearTimeout(tap); tap = null; leave(); return; } // dos toques: salir
      tap = setTimeout(() => { tap = null; controls(!box.classList.contains('ctl')); }, 260);
    }
    else if (e.pointerType === 'mouse' && Math.abs(dx) > 60 && Math.abs(dy) < Math.abs(dx) * 0.6) slide.play(dx < 0 ? 1 : -1); // con el dedo lo hace slide.js
  });

  // Se abre como un paso del historial: «regresar» del teléfono solo cierra esta vista
  const leave = () => { if (!closed && !asked) { asked = true; history.back(); } };
  const close = (moved) => {
    if (closed) return; closed = true; clearTimeout(tap);
    removeEventListener('popstate', onPop); document.removeEventListener('keydown', onKey, true); document.removeEventListener('fullscreenchange', onFs);
    ro.disconnect(); box.remove(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (moved && store.screens[i] && store.screens[i].id !== C.sid) C.goTo(store.screens[i]); // se queda en la maqueta que se estaba viendo
  };
  const onPop = () => close(true);
  const onFs = () => { if (!document.fullscreenElement) leave(); };
  const onKey = (e) => {
    if (e.key === 'Escape') leave(); else if (e.key === 'ArrowLeft') show(i - 1); else if (e.key === 'ArrowRight') show(i + 1); else return;
    e.preventDefault(); e.stopPropagation();
  };
  const ro = new ResizeObserver(paint); ro.observe(inner);
  history.pushState({ full: 1 }, ''); addEventListener('popstate', onPop);
  document.addEventListener('keydown', onKey, true); document.addEventListener('fullscreenchange', onFs);
  onLeave(() => close(false));
  document.body.append(box); controls(false); show(i);
  box.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); // en iPhone no existe: queda sobre toda la página
  if (!pref('pantalla')) { setPref('pantalla', true); const h = el('div', { class: 'full-hint', text: 'Un toque: controles · Dos toques: salir' }); box.append(h); setTimeout(() => h.remove(), 2800); }
}
