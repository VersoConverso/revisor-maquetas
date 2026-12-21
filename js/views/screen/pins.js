// Mover pines: se mantiene presionado y se arrastra. En pantalla táctil el pin se ve ARRIBA del dedo
// (no lo tapa); al soltar, la punta del pin queda donde se veía.
import { store, updateNote, isLocked } from '../../store.js';
import { toastUndo } from '../../util.js';

export const LIFT = 56; // px por encima del dedo (solo táctil)
export const liftOf = (e) => (e.pointerType === 'touch' ? LIFT : 0);
export const clamp01 = (n) => Math.min(1, Math.max(0, n));
export const r4 = (n) => Math.round(n * 10000) / 10000;

export function setupPins(C) {
  const { S, stageIn } = C;
  const where = (e) => { const r = stageIn.getBoundingClientRect(); return { x: r4(clamp01((e.clientX - r.left) / r.width)), y: r4(clamp01((e.clientY - liftOf(e) - r.top) / r.height)) }; };
  // Muy arriba, el pin no cabe: se voltea y cuelga del punto (la punta sigue marcando el lugar exacto)
  const put = C.putPin = (node, p) => { node.style.left = p.x * 100 + '%'; node.style.top = p.y * 100 + '%'; node.classList.toggle('up', p.y * stageIn.offsetHeight < 40); };

  // Mantener ~0,2 s sobre el pin y arrastrar. Un toque corto sigue siendo un toque (seleccionar).
  function bind(node, { enabled, start, move, end }) {
    let st = null;
    node.addEventListener('contextmenu', (e) => e.preventDefault()); // la pulsación larga no abre el menú del sistema
    const clean = () => { if (st) clearTimeout(st.timer); st = null; };
    node.addEventListener('pointerdown', (e) => {
      if (!enabled()) return;
      st = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, e };
      st.timer = setTimeout(() => {
        if (!st) return; st.on = true; C.dragging = true; node.classList.add('lift'); try { node.setPointerCapture(st.id); } catch {} navigator.vibrate?.(12);
        start && start(); move(where(st.e), node);
      }, 200);
    });
    node.addEventListener('pointermove', (e) => {
      if (!st) return; st.e = e;
      if (!st.on) { if (Math.hypot(e.clientX - st.x, e.clientY - st.y) > 10) clean(); return; }
      e.preventDefault(); move(where(e), node);
    });
    const up = (e, commit) => {
      if (!st) return; const on = st.on; clean();
      if (!on) return;
      C.dragging = false; node.classList.remove('lift');
      // el toque que cierra el arrastre no debe contar como «seleccionar»
      const stop = (ev) => { ev.stopImmediatePropagation(); ev.preventDefault(); }; node.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => node.removeEventListener('click', stop, true), 60);
      if (commit) end(where(e), node);
    };
    node.addEventListener('pointerup', (e) => up(e, true));
    node.addEventListener('pointercancel', (e) => up(e, false));
  }

  // Pin del borrador (nuevo o el de la propuesta que se edita)
  C.bindDraftPin = (node) => bind(node, {
    enabled: () => !isLocked(),
    start: () => C.snap(),
    move: (p, n) => { S.draft.pin = p; put(n, p); },
    end: (p) => { S.draft.pin = p; C.draw(); C.repaint(); } // si se está escribiendo, la caja no se toca
  });

  // Pin de una propuesta ya guardada: solo quien la hizo, mientras esté en revisión
  C.bindNotePin = (node, n) => {
    const u = C.u; let old = null;
    bind(node, {
      enabled: () => !isLocked() && n.uid === u.uid && ['propuesto', 'detalle'].includes(n.status) && S.draft.editId !== n.id,
      start: () => { old = n.pin; },
      move: (p, nd) => put(nd, p),
      end: async (p) => {
        try {
          await updateNote(n.id, { pin: p });
          toastUndo('Pin movido', () => updateNote(n.id, { pin: old }));
        } catch (e) { console.error(e); C.draw(); }
      }
    });
  };
}
