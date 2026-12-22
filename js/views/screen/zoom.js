// Tamaño de la maqueta: de «Toda» (mínimo) a 4 veces el ancho (máximo). Botones, pellizco, Ctrl + rueda y doble toque.
import { el, icon } from '../../util.js';
import { onLeave } from '../../app.js';

// Zoom que se lleva al pasar directo a otra maqueta (flechas, deslizar, teclado o enlace de código)
let carryZoom = null;
const MAXZ = 4;

export function setupZoom(C) {
  const { S, stage, stageIn, img, toolbar } = C;
  const zOut = el('button', { class: 'zbtn', 'aria-label': 'Alejar', title: 'Alejar' }, icon('minus', 20));
  const zIn = el('button', { class: 'zbtn', 'aria-label': 'Acercar', title: 'Acercar' }, icon('plus', 20));
  const zLbl = el('button', { class: 'zlbl' });
  C.zoomEl = el('div', { class: 'zoombox' }, zOut, zLbl, zIn);

  const minZ = C.minZ = () => {
    const W = stage.clientWidth, H = stage.clientHeight, iw = img.naturalWidth, ih = img.naturalHeight;
    return iw && W && H ? Math.min(1, H / (W * ih / iw)) : 1;
  };
  const setZoom = C.setZoom = (z, cx, cy) => {
    const mn = minZ(); z = Math.max(mn, Math.min(MAXZ, z));
    const r = stage.getBoundingClientRect(); cx = cx ?? r.width / 2; cy = cy ?? r.height / 2;
    const fx = (stage.scrollLeft + cx) / Math.max(1, stageIn.offsetWidth), fy = (stage.scrollTop + cy) / Math.max(1, stageIn.offsetHeight);
    S.z = z; S.fit = mn < 1 && z <= mn + 0.001; stageIn.style.width = Math.round(stage.clientWidth * z) + 'px';
    stage.scrollLeft = fx * stageIn.offsetWidth - cx; stage.scrollTop = fy * stageIn.offsetHeight - cy;
    paintZoom(); C.draw();
  };
  function paintZoom() {
    const mn = minZ(); const all = S.z <= mn + 0.001;
    zLbl.textContent = all && mn < 1 ? 'Toda' : Math.round(S.z * 100) + ' %';
    zLbl.setAttribute('aria-label', all ? 'Ajustar al ancho' : 'Ver toda la maqueta'); zLbl.title = zLbl.getAttribute('aria-label');
    zOut.disabled = all; zIn.disabled = S.z >= MAXZ - 0.001;
  }
  zOut.addEventListener('click', () => setZoom(S.z / 1.25));
  zIn.addEventListener('click', () => setZoom(S.z * 1.25));
  zLbl.addEventListener('click', () => setZoom(S.z <= minZ() + 0.001 ? 1 : minZ()));

  // Zoom que se lleva a la otra maqueta; al ver propuestas, el que había antes de abrirlas
  const carry = () => S.viewBack || { z: S.z, fit: S.z <= minZ() + 0.001 };

  // Tamaño que tendrá la maqueta vecina con el zoom que se lleva
  C.sizeLike = (im) => {
    const W = stage.clientWidth, H = stage.clientHeight, iw = im.naturalWidth, ih = im.naturalHeight; if (!iw) return;
    const mn = Math.min(1, H * iw / (W * ih)); im.style.width = Math.round(W * (carry().fit ? mn : Math.max(mn, carry().z))) + 'px';
  };

  // Dos dedos, con cualquier herramienta: acercar y mover a la vez. Ctrl + rueda en la computadora
  let pinch = null; const mid = (a, b) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
  const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  stage.addEventListener('touchstart', (e) => { if (e.touches.length === 2 && !C.dragging) { pinch = { d: dist(e.touches[0], e.touches[1]) || 1, z: S.z, ...mid(e.touches[0], e.touches[1]) }; stage.style.overflow = 'hidden'; e.preventDefault(); } }, { passive: false });
  stage.addEventListener('touchmove', (e) => {
    if (!pinch || e.touches.length !== 2) return; e.preventDefault();
    const [a, b] = e.touches; const r = stage.getBoundingClientRect();
    const m = mid(a, b); stage.scrollLeft -= m.x - pinch.x; stage.scrollTop -= m.y - pinch.y; pinch.x = m.x; pinch.y = m.y;
    setZoom(pinch.z * dist(a, b) / pinch.d, m.x - r.left, m.y - r.top);
  }, { passive: false });
  stage.addEventListener('touchend', (e) => { if (e.touches.length < 2 && pinch) { pinch = null; stage.style.overflow = ''; } });
  stage.addEventListener('touchcancel', () => { pinch = null; stage.style.overflow = ''; });
  stage.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); const r = stage.getBoundingClientRect(); setZoom(S.z * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX - r.left, e.clientY - r.top); }, { passive: false });

  // Doble toque (o doble clic) sobre la maqueta, con «Mover»: alterna entre 100 % y «Toda» la maqueta
  let lastTap = null, tapDown = null;
  stage.addEventListener('pointerdown', (e) => { tapDown = { x: e.clientX, y: e.clientY, t: Date.now() }; });
  stage.addEventListener('pointercancel', () => { tapDown = null; });
  stage.addEventListener('pointerup', (e) => {
    const d = tapDown; tapDown = null;
    if (S.mode !== 'ver' || pinch || !d || e.target.closest?.('.pin, button, a')) { lastTap = null; return; }
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || Date.now() - d.t > 350) { lastTap = null; return; } // fue un arrastre o una pulsación larga
    const now = Date.now();
    if (lastTap && now - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
      lastTap = null; const r = stage.getBoundingClientRect();
      if (S.z <= minZ() + 0.001 && minZ() < 1) setZoom(1, e.clientX - r.left, e.clientY - r.top); else setZoom(0);
    } else lastTap = { x: e.clientX, y: e.clientY, t: now };
  });

  // La maqueta ocupa el alto libre entre la barra de arriba y las herramientas
  C.fitStage = () => {
    if (C.isTyping?.()) return; // con el teclado abierto manda typing.js
    const top = document.querySelector('.topbar')?.offsetHeight || 56;
    const h = Math.max(220, Math.round(innerHeight - top - toolbar.offsetHeight - 24));
    if (Math.abs(stage.offsetHeight - h) > 2) stage.style.height = h + 'px';
    setZoom(S.fit ? 0 : S.z); // si estaba en «Toda», sigue mostrando la maqueta completa aunque cambie el alto libre
  };
  addEventListener('resize', C.fitStage); onLeave(() => removeEventListener('resize', C.fitStage));

  // Siempre empieza con la maqueta completa; si vienes de otra maqueta, conserva el zoom que traías
  if (carryZoom != null) { S.z = carryZoom === 'toda' ? 0 : carryZoom; S.fit = carryZoom === 'toda'; carryZoom = null; }
  C.keepZoom = () => { carryZoom = carry().fit ? 'toda' : carry().z; };
}
