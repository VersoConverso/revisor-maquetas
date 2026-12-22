// Deslizar a los lados sobre un elemento (controles, ayuda): avisa con 1 (hacia la izquierda: siguiente) o -1 (anterior).
export function onSwipe(node, fn, enabled = () => true) {
  let st = null;
  node.addEventListener('pointerdown', (e) => { st = e.isPrimary && enabled() && !e.target.closest('input, textarea') ? { x: e.clientX, y: e.clientY } : null; });
  node.addEventListener('pointercancel', () => { st = null; });
  // En la ventana: con el ratón se puede soltar fuera
  const up = (e) => {
    if (!node.isConnected) { removeEventListener('pointerup', up); return; }
    if (!st || !e.isPrimary) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; st = null;
    if (Math.abs(dx) < 50 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    // Empezó sobre un botón: deslizar no cuenta como tocarlo
    const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    node.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => node.removeEventListener('click', stop, true), 60);
    fn(dx < 0 ? 1 : -1);
  };
  addEventListener('pointerup', up);
}
