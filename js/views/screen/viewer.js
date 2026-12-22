// Ver las propuestas de la maqueta en el teléfono: una a la vez, en el lugar de los controles, con la maqueta acercada a su punto.
// En pantallas anchas la lista está siempre a un lado y esto no se usa.
import { el, icon } from '../../util.js';
import { notesOf } from '../../store.js';
import { noteCard, noteBadge, statusEl } from '../../notecard.js';
import { onLeave } from '../../app.js';
import { parse } from './strokes.js';

export const isWide = () => matchMedia('(min-width:900px)').matches;

export function setupViewer(C) {
  const { S, sid, stage, stageIn } = C;
  Object.assign(S, { view: null, viewList: false, viewBack: null, replies: false });
  // Primero las que tienen pin (así «2 de 4» es el pin 2) y luego las demás
  const notes = C.notes = () => { const ns = notesOf(sid); return [...ns.filter((n) => n.pin), ...ns.filter((n) => !n.pin)]; };
  const at = () => notes().findIndex((n) => n.id === S.view);

  // Lugar de la propuesta sobre la maqueta: su pin o la zona de sus trazos. Sin marcas, toda la maqueta.
  const zone = (n) => {
    if (n.pin) return { x: n.pin.x, y: n.pin.y, w: 0, h: 0 };
    const p = parse(n).flatMap((s) => s.p); if (!p.length) return null;
    const xs = p.filter((_, i) => i % 2 === 0), ys = p.filter((_, i) => i % 2), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
  };
  C.showNote = (smooth) => {
    const n = notes()[at()]; if (!n || S.viewList) return;
    const g = zone(n); if (!g) { C.setZoom(0); return; }
    // Al ancho de la pantalla; si los trazos ocupan más alto que el visible, se aleja hasta que quepan
    const full = stageIn.offsetHeight / Math.max(0.01, S.z); // alto de la maqueta al 100 %
    C.setZoom(g.h ? Math.min(1, stage.clientHeight * 0.85 / (g.h * full)) : 1);
    stage.scrollTo({ top: g.y * stageIn.offsetHeight - stage.clientHeight / 2, left: g.x * stageIn.offsetWidth - stage.clientWidth / 2,
      behavior: smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'auto' });
  };

  const open = C.openView = (id, { list = false, replies = false } = {}) => {
    const first = !S.view;
    if (first) S.viewBack = { z: S.z, fit: S.fit, left: stage.scrollLeft, top: stage.scrollTop };
    S.mode = 'ver'; C.setMode(); S.view = S.sel = id; S.viewList = list; S.replies = replies;
    C.paintToolbar(); C.draw(); if (list) C.setZoom(0); else C.showNote(!first);
  };
  const close = C.closeView = () => {
    if (!S.view) return; const b = S.viewBack;
    S.view = S.sel = S.viewBack = null; S.viewList = false; C.paintToolbar();
    C.setZoom(b.fit ? 0 : b.z); stage.scrollLeft = b.left; stage.scrollTop = b.top;
  };
  C.dropView = () => { S.view = S.sel = S.viewBack = null; S.viewList = false; }; // sin volver al zoom de antes
  C.stepView = (d) => { if (S.viewList) return; const n = notes()[at() + d]; if (n) open(n.id); };
  // Tocar un pin: abre su propuesta; otra vez, la cierra. Con un borrador a medias no se abre nada.
  C.tapNote = (id) => { if (S.composing || C.hasDraft()) return; if (S.view === id && !S.viewList) close(); else open(id); };

  C.viewButton = () => {
    const k = notes().length; if (!k) return null;
    return el('button', { class: 'btn vbtn', on: { click: () => open(notes()[0].id) } }, icon('msg', 18), k === 1 ? '1 propuesta' : k + ' propuestas');
  };

  C.viewerPanel = () => {
    const ns = notes(); let i = at();
    if (i < 0) i = Math.min(S.viewAt || 0, ns.length - 1); // la borraron: se muestra la que sigue
    S.viewAt = i; const n = ns[i]; S.view = S.sel = n.id;
    const b = (ic, label, fn, off) => el('button', { class: 'iconbtn', 'aria-label': label, title: label, disabled: !!off, on: { click: fn } }, icon(ic));
    const x = b('x', 'Cerrar propuestas', close);
    if (S.viewList) {
      return el('div', { class: 'viewp' }, el('div', { class: 'vnav' }, el('div', { class: 'vcount l', text: ns.length + ' propuestas' }), x),
        el('div', { class: 'vlist' }, ...ns.map((m) => el('button', { class: 'pitem', on: { click: () => open(m.id) } },
          noteBadge(m), el('span', { class: 'ptext' }, el('span', { class: 'ptx', text: m.text || 'Marcas sobre la maqueta' }), el('span', { class: 'muted small', text: m.authorName })), statusEl(m)))));
    }
    const many = ns.length > 1;
    return el('div', { class: 'viewp' },
      el('div', { class: 'vnav' }, many ? b('chevL', 'Propuesta anterior', () => C.stepView(-1), !i) : null, el('div', { class: 'vcount' + (many ? '' : ' l'), text: many ? (i + 1) + ' de ' + ns.length : '1 propuesta' }),
        many ? b('chevR', 'Propuesta siguiente', () => C.stepView(1), i === ns.length - 1) : null, many ? b('list', 'Ver la lista', () => open(n.id, { list: true })) : null, x),
      zone(n) ? null : el('p', { class: 'muted small vall', text: 'Sobre toda la maqueta' }),
      noteCard(n, { plain: true, count: true, onEdit: (m) => C.edit(m), openReplies: S.replies, onReplies: (on) => { S.replies = on; C.fitStage(); C.showNote(); } }));
  };

  const onKey = (e) => { if (e.key === 'Escape' && S.view && !document.querySelector('.sheet, .full')) close(); };
  document.addEventListener('keydown', onKey); onLeave(() => document.removeEventListener('keydown', onKey));
}
