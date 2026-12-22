// Pantalla de una maqueta: imagen con pines y trazos, propuestas y herramientas.
// Cada parte vive en js/views/screen/ (zoom, pines, herramientas, barra, escribir) y el menú de admin se carga solo si hace falta.
import { el, icon, clear, loadImage, linkCodes, focusCard } from '../util.js';
import { me } from '../fb.js';
import { go, topbar, onLeave } from '../app.js';
import { store, openReview, onChange, getShot, notesOf, screenById, pinNumber, isLocked } from '../store.js';
import { noteCard } from '../notecard.js';
import { avisosBtn } from '../avisos.js';
import { paintStrokes, parse, readTrazo } from './screen/strokes.js';
import { pinEl } from './screen/pinshape.js';
import { setupZoom } from './screen/zoom.js';
import { setupPins } from './screen/pins.js';
import { setupTools } from './screen/tools.js';
import { pref, setPref, prefsReady } from '../prefs.js';
import { setupToolbar } from './screen/toolbar.js';
import { setupCompose } from './screen/compose.js';
import { setupTyping } from './screen/typing.js';
import { setupViewer, isWide } from './screen/viewer.js';
import { setupBounce } from './screen/bounce.js';
import { landed } from './screen/slide.js';
import { setReturn } from '../scrollback.js';

export default async (app, rid, sid) => {
  const u = me(); if (!u) { go('#/entrar?next=' + encodeURIComponent(location.hash)); return; }
  await openReview(rid);
  if (!app.isConnected) return; // ya se pasó a otra pantalla
  const s = screenById(sid);
  if (!s) { app.append(topbar({ title: 'No existe esa maqueta', back: '#/r/' + rid }), el('div', { class: 'page center' }, el('p', { text: 'Puede que la hayan quitado.' }))); return; }
  setReturn(rid, sid);
  const idx = store.screens.findIndex((x) => x.id === sid);
  const prev = store.screens[idx - 1], next = store.screens[idx + 1];
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  const openR = q.get('r') ? q.get('n') : null; // aviso de respuesta: abre las respuestas de esa propuesta
  const S = { mode: 'ver', trazo: readTrazo(pref('color')), sel: q.get('n') || null, showMarks: true, z: 0, fit: true, cur: null, hist: [], redo: [], composing: false,
    draft: { editId: null, tipo: 'cambiar', text: '', pin: null, strokes: [] } };

  const img = el('img', { alt: 'Maqueta ' + s.code, draggable: false });
  const canvas = el('canvas');
  const pins = el('div');
  const stageIn = el('div', { class: 'stage-in' }, img, canvas, pins);
  const stage = el('div', { class: 'stage' }, stageIn);
  const stageWrap = el('div', { class: 'stage-wrap' }, stage, el('button', { class: 'fullbtn', 'aria-label': 'Pantalla completa', title: 'Ver como en la app', on: { click: async () => (await import('./screen/full.js')).openFull(C) } }, icon('expand', 20)));
  const notesBox = el('div', { class: 'stack' });
  const toolbar = el('div', { class: 'toolbar' });
  const C = { app, rid, sid, u, s, prev, next, S, stage, stageIn, img, canvas, pins, toolbar, notesBox, shot: null };
  C.draw = () => draw(); C.paintNotes = () => paintNotes();

  const step = (e, target) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); C.goTo(target); };
  const menuBtn = u.admin ? el('button', { class: 'iconbtn', 'aria-label': 'Más opciones', on: { click: async () => (await import('./screen/adminmenu.js')).adminMenu(C, s) } }, icon('more')) : null;
  app.append(topbar({ title: s.code + ' · ' + s.title, sub: [(idx + 1) + ' de ' + store.screens.length, s.section].filter(Boolean).join(' · '), back: '#/r/' + rid,
    actions: [avisosBtn(), el('button', { class: 'iconbtn', 'aria-label': 'Cómo se usa', title: 'Cómo se usa', on: { click: () => C.guide() } }, icon('help')),
      prev ? el('a', { class: 'iconbtn', href: '#/r/' + rid + '/s/' + prev.id, 'aria-label': 'Anterior', on: { click: (e) => step(e, prev) } }, icon('chevL')) : null,
      next ? el('a', { class: 'iconbtn', href: '#/r/' + rid + '/s/' + next.id, 'aria-label': 'Siguiente', on: { click: (e) => step(e, next) } }, icon('chevR')) : null, menuBtn] }));

  setupZoom(C); setupPins(C); setupTools(C); setupToolbar(C); setupCompose(C); setupViewer(C); setupTyping(C);
  setupBounce(stage, stageIn, { enabled: () => S.mode === 'ver' && !C.dragging, slide: C.slide });

  const layout = el('div', { class: 'viewer' }, el('div', {}, stageWrap), el('div', { class: 'side stack' },
    s.opens || s.next || (u.admin && s.source) ? el('div', { class: 'note' },
      s.opens ? el('p', { class: 'small' }, el('strong', { text: 'Se abre: ' }), ...linkCodes(s.opens, store.screens, rid)) : null,
      s.next ? el('p', { class: 'small' }, el('strong', { text: 'Qué sigue: ' }), ...linkCodes(s.next, store.screens, rid)) : null,
      u.admin && s.source ? el('p', { class: 'small muted' }, 'Origen: ', el('code', { text: s.source })) : null) : null,
    el('div', { class: 'side-notes' }, el('h2', { text: 'Propuestas', style: 'margin-top:0' }), notesBox)));
  app.append(el('div', { class: 'page wide', style: 'padding-bottom:16px' }, layout), toolbar);

  const shot = C.shot = await getShot(sid);
  if (!app.isConnected) return;
  if (shot) { img.src = shot; await img.decode().catch(() => {}); } else { stage.append(el('p', { class: 'muted', style: 'padding:32px', text: 'Esta maqueta aún no tiene imagen.' })); }

  // Número del pin del borrador: el de la propuesta que se edita, o el siguiente libre
  C.draftNumber = () => {
    const list = store.notes.filter((n) => n.sid === sid && (n.pin || n.id === S.draft.editId));
    if (S.draft.editId) { const i = list.findIndex((n) => n.id === S.draft.editId); if (i >= 0) return list[i].pin ? pinNumber(list[i]) : i + 1; }
    return notesOf(sid).filter((n) => n.pin && n.id !== S.draft.editId).length + 1;
  };

  const ctx = canvas.getContext('2d');
  function draw() {
    const w = stageIn.clientWidth, h = stageIn.clientHeight; if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const W = canvas.width, H = canvas.height, editId = S.draft.editId;
    // la propuesta que se edita no se dibuja aparte: su pin y trazos son los del borrador
    const saved = S.showMarks ? notesOf(sid).filter((n) => n.id !== editId).map((n) => ({ strokes: parse(n), alpha: !S.sel || S.sel === n.id ? 1 : 0.35 })) : [];
    paintStrokes(ctx, W, H, [...saved, { strokes: S.cur ? [...S.draft.strokes, S.cur] : S.draft.strokes }]);
    if (C.dragging) return; // no reconstruir los pines mientras se arrastra uno
    clear(pins);
    if (S.showMarks) for (const n of notesOf(sid)) if (n.pin && n.id !== editId) {
      const num = pinNumber(n);
      const p = pinEl(num, { cls: S.sel ? (S.sel === n.id ? 'on' : 'dim') : '', label: 'Propuesta ' + num });
      C.putPin(p, n.pin);
      p.addEventListener('click', () => (isWide() ? select(n.id) : C.tapNote(n.id)));
      C.bindNotePin(p, n); pins.append(p);
    }
    if (S.draft.pin) {
      const num = C.draftNumber();
      const p = pinEl(num, { cls: 'draft' + (S.lifting ? ' lift' : ''), label: (editId ? 'Pin que editas, número ' : 'Pin nuevo, número ') + num });
      C.putPin(p, S.draft.pin);
      C.bindDraftPin(p); pins.append(p);
    }
  }
  new ResizeObserver(draw).observe(stageIn);

  function select(id) {
    S.sel = S.sel === id ? null : id; draw(); paintNotes();
    const c = notesBox.querySelector('[data-id="' + id + '"]'); if (c && S.sel) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function paintNotes() {
    clear(notesBox);
    const ns = C.notes();
    if (!ns.length) notesBox.append(el('div', { class: 'empty' }, icon('pin', 28), el('p', { text: 'Aún no hay propuestas en esta pantalla.' }),
      isLocked() ? null : el('p', { class: 'muted', text: 'Toca «Comentar aquí» abajo y luego el lugar de la maqueta, o usa «Dibujar» para rodear una zona. También puedes solo escribir con «Proponer».' })));
    for (const n of ns) notesBox.append(noteCard(n, { selected: S.sel === n.id, onSelect: (x) => select(x.id), onEdit: (x) => C.edit(x), openReplies: isWide() && n.id === openR }));
  }

  // La guía sale una sola vez por cuenta, no en cada dispositivo
  if (!isLocked() && !localStorage.getItem('rm-guia')) prefsReady().then(() => {
    if (!stageWrap.isConnected) return; try { localStorage.setItem('rm-guia', '1'); } catch {}
    if (!pref('guia')) { setPref('guia', true); C.guide(); }
  });

  document.body.classList.add('has-tb'); onLeave(() => document.body.classList.remove('has-tb'));
  const onLink = (e) => { if (e.target.closest?.('a[href^="#/r/' + rid + '/s/"]')) C.keepZoom(); };
  app.addEventListener('click', onLink, true); onLeave(() => app.removeEventListener('click', onLink, true));
  C.setMode(); C.paintToolbar(); paintNotes(); draw();
  stage.scrollTop = stage.scrollLeft = 0; landed(); C.slide.prepare();
  onLeave(onChange(() => { paintNotes(); draw(); C.repaint(); }));
  // Desde un aviso: se abre esa propuesta. En pantalla ancha queda completa a la vista y se resalta (espera a que carguen las respuestas)
  if (S.sel && !isWide()) { if (notesOf(sid).some((n) => n.id === S.sel)) C.openView(S.sel, { replies: !!openR }); else { S.sel = null; draw(); } }
  else if (S.sel) setTimeout(() => focusCard(notesBox.querySelector('[data-id="' + S.sel + '"]')), openR ? 700 : 350);
};
