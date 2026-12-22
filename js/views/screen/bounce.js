// Rebote: si la maqueta ya se ve completa (o llegó a su orilla), sigue un poco al dedo y vuelve a su lugar.
// Así se nota que responde y que no hay más que recorrer.
// A los lados, si se ve todo el ancho, pasa de maqueta (slide.js).
import { soften } from './slide.js';

const BACK = 320; // ms para volver

export function setupBounce(box, inner, { enabled = () => true, slide } = {}) {
  let st = null, timer = null;
  const back = () => {
    const on = st && st.axis; st = null; if (!on) return;
    if (on === 'slide') { slide.cancel(); return; }
    inner.style.transition = matchMedia('(prefers-reduced-motion:reduce)').matches ? 'none' : 'transform ' + BACK + 'ms cubic-bezier(.2,.8,.3,1)';
    inner.style.transform = 'none';
    timer = setTimeout(() => { inner.style.transition = ''; inner.style.transform = ''; box.style.overflow = ''; }, BACK);
  };
  box.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || !enabled()) { back(); return; }
    if (timer) { clearTimeout(timer); timer = null; inner.style.transition = ''; inner.style.transform = ''; box.style.overflow = ''; }
    st = { x: e.touches[0].clientX, y: e.touches[0].clientY, axis: null };
  }, { passive: true });
  box.addEventListener('touchmove', (e) => {
    if (!st) return;
    if (e.touches.length !== 1 || !enabled()) { back(); return; }
    const dx = e.touches[0].clientX - st.x, dy = e.touches[0].clientY - st.y;
    if (!st.axis) {
      if (Math.hypot(dx, dy) < 3) return;
      const v = Math.abs(dy) >= Math.abs(dx), d = v ? dy : dx;
      const pos = v ? box.scrollTop : box.scrollLeft, max = v ? box.scrollHeight - box.clientHeight : box.scrollWidth - box.clientWidth;
      if (!v && max <= 1 && e.cancelable) st.axis = 'slide';
      // Si todavía hay hacia dónde recorrer, se recorre normal
      else if (!e.cancelable || (d > 0 ? pos > 1 : pos < max - 1)) { st = null; return; }
      else { st.axis = v ? 'Y' : 'X'; box.style.overflow = 'hidden'; }
    }
    e.preventDefault();
    if (st.axis === 'slide') { slide.move(dx); return; }
    inner.style.transform = 'translate' + st.axis + '(' + soften(st.axis === 'Y' ? dy : dx).toFixed(1) + 'px)';
  }, { passive: false });
  box.addEventListener('touchend', () => { if (st?.axis === 'slide') { st = null; slide.end(); } else back(); }); box.addEventListener('touchcancel', back);
}
