// Herramientas sobre la maqueta: comentar (pin), dibujar, resaltar y borrar, con Deshacer / Rehacer
import { isLocked } from '../../store.js';
import { TRAZO } from '../../config.js';
import { liftOf, clamp01, r4 } from './pins.js';

export function setupTools(C) {
  const { S, canvas, stage, stageIn } = C;
  // Historial de marcas del borrador (pin y trazos)
  const snapOf = () => JSON.stringify({ pin: S.draft.pin, strokes: S.draft.strokes });
  C.snap = () => { S.hist.push(snapOf()); if (S.hist.length > 100) S.hist.shift(); S.redo = []; };
  const apply = (j) => {
    const d = JSON.parse(j); S.draft.pin = d.pin; S.draft.strokes = d.strokes;
    S.composing = !!(S.draft.pin || S.draft.editId);
    C.draw(); C.paintToolbar();
  };
  C.undo = () => { if (!S.hist.length) return; S.redo.push(snapOf()); apply(S.hist.pop()); };
  C.redo = () => { if (!S.redo.length) return; S.hist.push(snapOf()); apply(S.redo.pop()); };

  C.setMode = () => {
    C.paintEdges();
    canvas.style.touchAction = S.mode === 'ver' ? 'auto' : 'none'; canvas.style.cursor = S.mode === 'ver' ? 'default' : 'crosshair';
    canvas.style.pointerEvents = S.mode === 'ver' ? 'none' : 'auto';
  };
  const pt = (e) => { const r = stageIn.getBoundingClientRect(); return [clamp01((e.clientX - r.left) / r.width), clamp01((e.clientY - r.top) / r.height)]; };

  // Comentar: el pin se ve arriba del dedo (en táctil) mientras lo mueves; la punta queda donde se ve al soltar
  const place = (e) => {
    const r = stageIn.getBoundingClientRect();
    S.draft.pin = { x: r4(clamp01((e.clientX - r.left) / r.width)), y: r4(clamp01((e.clientY - liftOf(e) - r.top) / r.height)) };
    S.lifting = true; C.draw();
  };
  // Segundo dedo: es para mover o acercar. La marca que apenas empezaba se quita; un trazo ya avanzado se conserva.
  let before = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.isPrimary || !(S.placing || S.erasing || S.cur)) return;
    if (!S.placing && Date.now() - before.t > 500) { end(); return; }
    const d = JSON.parse(before.marks), er = S.erasing;
    Object.assign(S, { hist: before.hist, redo: before.redo, composing: before.composing, placing: false, lifting: false, erasing: false, eraseSnap: null, cur: null });
    S.draft.pin = d.pin; S.draft.strokes = d.strokes; C.draw(); if (er) C.paintToolbar();
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (S.mode === 'ver' || isLocked() || !e.isPrimary) return;
    before = { t: Date.now(), marks: snapOf(), hist: [...S.hist], redo: [...S.redo], composing: S.composing };
    e.preventDefault(); canvas.setPointerCapture(e.pointerId);
    if (S.mode === 'pin') { C.snap(); S.placing = true; place(e); return; }
    const [x, y] = pt(e);
    if (S.mode === 'erase') { S.erasing = true; S.eraseSnap = snapOf(); erase(x, y); return; }
    const k = S.trazo[S.mode], T = TRAZO[S.mode];
    S.cur = { t: S.mode === 'hl' ? 'h' : 'p', c: T.colores[k.c][0], w: T.grueso(k.w), p: [r4(x), r4(y)] };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!e.isPrimary) return;
    if (S.placing) { place(e); return; }
    if (S.erasing) { const [x, y] = pt(e); erase(x, y); return; }
    if (!S.cur) return; const [x, y] = pt(e);
    const p = S.cur.p; const lx = p[p.length - 2], ly = p[p.length - 1];
    if (Math.hypot(x - lx, y - ly) < 0.002) return; p.push(r4(x), r4(y)); C.draw();
  });
  const end = () => {
    if (S.placing) { S.placing = false; S.lifting = false; S.composing = true; C.draw(); C.paintToolbar(); return; }
    S.erasing = false; S.eraseSnap = null;
    if (S.cur) { if (S.cur.p.length >= 2) { C.snap(); S.draft.strokes.push(S.cur); } S.cur = null; C.draw(); C.paintToolbar(); }
  };
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => { if (e.isPrimary) end(); });
  function erase(x, y) {
    const before = S.draft.strokes.length; const pinBefore = !!S.draft.pin;
    S.draft.strokes = S.draft.strokes.filter((st) => { const near = Math.max(0.025, st.t === 'h' ? 2 * (+st.w || 0) : 0); for (let i = 0; i < st.p.length; i += 2) if (Math.hypot(st.p[i] - x, st.p[i + 1] - y) < near) return false; return true; });
    if (S.draft.pin && Math.hypot(S.draft.pin.x - x, S.draft.pin.y - y) < 0.04) S.draft.pin = null;
    if (before !== S.draft.strokes.length || (pinBefore && !S.draft.pin)) {
      if (S.eraseSnap) { S.hist.push(S.eraseSnap); S.redo = []; S.eraseSnap = null; }
      S.composing = !!(S.draft.pin || S.draft.editId);
      C.draw(); C.paintToolbar();
    }
  }
}
