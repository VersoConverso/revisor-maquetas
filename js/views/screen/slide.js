// Pasar de maqueta como en una galería: la vecina entra junto al dedo.
// Si pasa de la mitad (o el gesto es rápido) se queda; si no, todo vuelve a su lugar.
import { el } from '../../util.js';
import { getShot } from '../../store.js';

const GAP = 16, MS = 220, FLICK = 0.3, FLICK_MIN = 50; // px entre maquetas · ms · px por ms · px mínimos del gesto rápido
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const soften = (d, max = 90) => Math.sign(d) * max * (1 - 1 / (Math.abs(d) * 0.55 / max + 1));

// frame: lo que se mueve · near(d): maqueta vecina (1 siguiente, -1 anterior) · size(img): ajusta su tamaño
// go(s, d, ghost): se llama cuando la vecina ya ocupó el lugar · ask(): true si antes hay que preguntar
export function setupSlide({ frame, near, size, go, ask = () => false }) {
  const imgs = new Map(); // imágenes vecinas ya cargadas
  let ghost = null, side = 0, dx = 0, trail = [], busy = false, timer = null;

  const image = (s) => {
    if (!imgs.has(s.id)) {
      const img = el('img', { alt: '', draggable: false }); imgs.set(s.id, img);
      img.addEventListener('load', () => size(img));
      if (s.thumb) img.src = s.thumb; // la miniatura mientras llega la imagen
      getShot(s.id).then((src) => { if (src) img.src = src; }).catch(() => imgs.delete(s.id));
    }
    return imgs.get(s.id);
  };
  const prepare = () => {
    const ns = [near(1), near(-1)].filter(Boolean);
    for (const id of [...imgs.keys()]) if (!ns.some((s) => s.id === id)) imgs.delete(id);
    ns.forEach(image);
  };
  const width = () => frame.offsetWidth + GAP;
  const place = (x, ms = 0) => {
    const tr = ms ? 'transform ' + ms + 'ms cubic-bezier(.2,.8,.3,1)' : 'none';
    frame.style.transition = tr; frame.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
    if (ghost) { ghost.style.transition = tr; ghost.style.transform = 'translateX(' + (x + side * width()).toFixed(1) + 'px)'; }
  };
  const show = (d) => {
    if (side === d) return;
    ghost?.remove(); ghost = null; side = d;
    const s = near(d); if (!s) return;
    const img = image(s); size(img);
    ghost = el('div', { class: 'slide-ghost', 'aria-hidden': 'true' }, img, !s.thumb ? el('p', { class: 'muted', text: s.code + ' · ' + s.title }) : null);
    ghost.style.width = frame.offsetWidth + 'px'; ghost.style.height = frame.offsetHeight + 'px'; ghost.style.borderRadius = getComputedStyle(frame).borderRadius;
    frame.after(ghost); frame.parentElement.classList.add('sliding');
  };
  const reset = () => {
    clearTimeout(timer); ghost?.remove(); ghost = null; side = 0; dx = 0; trail = []; busy = false;
    frame.style.transition = ''; frame.style.transform = ''; frame.parentElement?.classList.remove('sliding');
  };
  const settle = (x, then) => {
    busy = true; const ms = still() ? 0 : MS;
    frame.offsetWidth; place(x, ms); timer = setTimeout(then, ms);
  };
  const cancel = () => { if (!busy && (side || dx)) settle(0, reset); };
  const move = (x) => {
    if (busy) return; dx = x; const now = performance.now();
    trail.push([now, x]); trail = trail.filter((p) => now - p[0] < 100);
    if (x) show(x < 0 ? 1 : -1);
    place(ghost ? x : soften(x));
  };
  // Termina de pasar hacia ese lado, desde donde esté
  const play = (d) => {
    if (busy) return; const s = near(d);
    if (!s) { cancel(); return; }
    if (ask()) { cancel(); go(s, d, null); return; }
    if (side !== d) { show(d); place(0); }
    settle(-d * width(), () => { if (frame.isConnected) go(s, d, ghost); });
  };
  const end = () => {
    if (busy) return; const [t0, x0] = trail[0] || [0, 0], dt = performance.now() - t0, v = trail.length > 1 && dt ? (dx - x0) / dt : 0;
    const quick = Math.abs(dx) > FLICK_MIN && Math.abs(v) > FLICK && Math.sign(v) === Math.sign(dx);
    if (ghost && (Math.abs(dx) > frame.offsetWidth / 2 || quick)) play(dx < 0 ? 1 : -1); else cancel();
  };
  return { prepare, move, end, cancel, play, reset };
}

// Al cambiar de ruta, la vecina se queda encima hasta que la pantalla nueva termina de pintar: así no parpadea
export function handOff(ghost) {
  const r = ghost.getBoundingClientRect(); ghost.className += ' handoff';
  Object.assign(ghost.style, { left: r.left + 'px', top: r.top + 'px', transform: 'none', transition: 'none' });
  document.body.append(ghost); setTimeout(() => ghost.remove(), 1500);
}
export const landed = () => requestAnimationFrame(() => document.querySelectorAll('.handoff').forEach((g) => g.remove()));
