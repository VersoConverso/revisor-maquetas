// Deslizar a los lados sobre un elemento (controles, ayuda): la maqueta sigue al dedo y, si el gesto alcanza, pasa a la vecina.
export function onSwipe(node, slide, enabled = () => true) {
  let st = null;
  node.addEventListener('pointerdown', (e) => { st = e.isPrimary && enabled() && !e.target.closest('input, textarea') ? { x: e.clientX, y: e.clientY } : null; });
  node.addEventListener('pointercancel', () => { if (st?.on) slide.cancel(); st = null; });
  const move = (e) => {
    if (!node.isConnected) { removeEventListener('pointermove', move); return; }
    if (!st || !e.isPrimary) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.on && (Math.abs(dx) < 10 || Math.abs(dy) > Math.abs(dx) * 0.6)) return;
    st.on = true; slide.move(dx);
  };
  addEventListener('pointermove', move);
  // En la ventana: con el ratón se puede soltar fuera
  const up = (e) => {
    if (!node.isConnected) { removeEventListener('pointerup', up); return; }
    if (!st || !e.isPrimary) return; const dx = e.clientX - st.x, dy = e.clientY - st.y, on = st.on; st = null;
    if (Math.abs(dx) < 50 || Math.abs(dy) > Math.abs(dx) * 0.6) { if (on) slide.cancel(); return; }
    // Empezó sobre un botón: deslizar no cuenta como tocarlo
    const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    node.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => node.removeEventListener('click', stop, true), 60);
    slide.play(dx < 0 ? 1 : -1);
  };
  addEventListener('pointerup', up);
}
