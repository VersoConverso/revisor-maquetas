import { el, icon, clear, toast, toastUndo, sheet, confirmSheet, loadImage, linkCodes } from '../util.js';
import { me, F, dref, col, getAllDocs } from '../fb.js';
import { route, go, topbar, onLeave, accountMenu } from '../app.js';
import { store, openReview, onChange, getShot, notesOf, screenById, pinNumber, createNote, updateNote, deleteNote, isLocked } from '../store.js';
import { noteCard } from '../notecard.js';
import { TIPOS, COLORES } from '../config.js';

const parse = (n) => { try { const a = JSON.parse(n.strokes || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
export function paintStrokes(ctx, W, H, strokes, alpha = 1) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const s of strokes) {
    if (!s || !Array.isArray(s.p) || s.p.length < 2) continue;
    const hl = s.t === 'h';
    ctx.globalAlpha = (hl ? 0.35 : 1) * alpha; ctx.strokeStyle = /^#[0-9a-fA-F]{6}$/.test(s.c) ? s.c : '#D1242F';
    ctx.lineWidth = Math.max(1, (hl ? 4 : 1) * (+s.w || 0.005) * W);
    ctx.beginPath(); ctx.moveTo(s.p[0] * W, s.p[1] * H);
    if (s.p.length === 2) ctx.lineTo(s.p[0] * W + 0.1, s.p[1] * H);
    for (let i = 2; i < s.p.length; i += 2) ctx.lineTo(s.p[i] * W, s.p[i + 1] * H);
    ctx.stroke();
  }
  ctx.restore();
}

// Zoom que se lleva al pasar directo a otra maqueta (flechas, deslizar, teclado o enlace de código)
let carryZoom = null;
route('/r/:rid/s/:sid', async (app, rid, sid) => {
  const u = me(); if (!u) { go('#/entrar?next=' + encodeURIComponent(location.hash)); return; }
  await openReview(rid);
  const s = screenById(sid);
  if (!s) { app.append(topbar({ title: 'No existe esa maqueta', back: '#/r/' + rid }), el('div', { class: 'page center' }, el('p', { text: 'Puede que la hayan quitado.' }))); return; }
  const idx = store.screens.findIndex((x) => x.id === sid);
  const prev = store.screens[idx - 1], next = store.screens[idx + 1];
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  const S = { mode: 'ver', color: COLORES[0], sel: q.get('n') || null, showMarks: true, z: 0, fit: true, cur: null, hist: [], redo: [],
    draft: { editId: null, tipo: 'cambiar', text: '', pin: null, strokes: [] } };
  // Historial de marcas del borrador (pin y trazos) para Deshacer / Rehacer
  const snapOf = () => JSON.stringify({ pin: S.draft.pin, strokes: S.draft.strokes });
  const snap = () => { S.hist.push(snapOf()); if (S.hist.length > 100) S.hist.shift(); S.redo = []; };
  const apply = (j) => { const d = JSON.parse(j); S.draft.pin = d.pin; S.draft.strokes = d.strokes; draw(); paintToolbar(); };
  const undo = () => { if (!S.hist.length) return; S.redo.push(snapOf()); apply(S.hist.pop()); };
  const redo = () => { if (!S.redo.length) return; S.hist.push(snapOf()); apply(S.redo.pop()); };

  const menuBtn = u.admin ? el('button', { class: 'iconbtn', 'aria-label': 'Más opciones', on: { click: () => adminMenu(s) } }, icon('more')) : null;
  app.append(topbar({ title: s.code + ' · ' + s.title, sub: s.section, back: '#/r/' + rid,
    actions: [el('button', { class: 'iconbtn', 'aria-label': 'Cómo se usa', title: 'Cómo se usa', on: { click: () => guide() } }, icon('help')), prev ? el('a', { class: 'iconbtn', href: '#/r/' + rid + '/s/' + prev.id, 'aria-label': 'Anterior' }, icon('chevL')) : null,
      next ? el('a', { class: 'iconbtn', href: '#/r/' + rid + '/s/' + next.id, 'aria-label': 'Siguiente' }, icon('chevR')) : null, menuBtn] }));

  const img = el('img', { alt: 'Maqueta ' + s.code, draggable: false });
  const canvas = el('canvas');
  const pins = el('div');
  const stageIn = el('div', { class: 'stage-in' }, img, canvas, pins);
  const stage = el('div', { class: 'stage' }, stageIn);
  const zOut = el('button', { class: 'zbtn', 'aria-label': 'Alejar', title: 'Alejar' }, icon('minus', 20));
  const zIn = el('button', { class: 'zbtn', 'aria-label': 'Acercar', title: 'Acercar' }, icon('plus', 20));
  const zLbl = el('button', { class: 'zlbl' });
  const zoomEl = el('div', { class: 'zoombox' }, zOut, zLbl, zIn);
  const stageWrap = el('div', { class: 'stage-wrap' }, stage);
  const notesBox = el('div', { class: 'stack' });
  const toolbar = el('div', { class: 'toolbar' });
  const layout = el('div', { class: 'viewer' }, el('div', {}, stageWrap), el('div', { class: 'side stack' },
    s.opens || s.next || (u.admin && s.source) ? el('div', { class: 'note' },
      s.opens ? el('p', { class: 'small' }, el('strong', { text: 'Se abre: ' }), ...linkCodes(s.opens, store.screens, rid)) : null,
      s.next ? el('p', { class: 'small' }, el('strong', { text: 'Qué sigue: ' }), ...linkCodes(s.next, store.screens, rid)) : null,
      u.admin && s.source ? el('p', { class: 'small muted' }, 'Origen: ', el('code', { text: s.source })) : null) : null,
    el('h2', { text: 'Propuestas', style: 'margin-top:0' }), notesBox));
  app.append(el('div', { class: 'page wide', style: 'padding-bottom:16px' }, layout), toolbar);

  const shot = await getShot(sid);
  if (shot) { img.src = shot; await img.decode().catch(() => {}); } else { stage.append(el('p', { class: 'muted', style: 'padding:32px', text: 'Esta maqueta aún no tiene imagen.' })); }

  const ctx = canvas.getContext('2d');
  function draw() {
    const w = stageIn.clientWidth, h = stageIn.clientHeight; if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const W = canvas.width, H = canvas.height;
    if (S.showMarks) for (const n of notesOf(sid)) paintStrokes(ctx, W, H, parse(n), !S.sel || S.sel === n.id ? 1 : 0.35);
    paintStrokes(ctx, W, H, S.draft.strokes);
    if (S.cur) paintStrokes(ctx, W, H, [S.cur]);
    clear(pins);
    if (S.showMarks) for (const n of notesOf(sid)) if (n.pin) {
      pins.append(el('button', { class: 'pin' + (S.sel && S.sel !== n.id ? ' dim' : ''), style: `left:${n.pin.x * 100}%;top:${n.pin.y * 100}%`, 'aria-label': 'Propuesta ' + pinNumber(n),
        on: { click: () => select(n.id) } }, el('span', { text: pinNumber(n) })));
    }
    if (S.draft.pin) pins.append(el('span', { class: 'pin draft', style: `left:${S.draft.pin.x * 100}%;top:${S.draft.pin.y * 100}%` }, el('span', { text: notesOf(sid).filter((n) => n.pin && n.id !== S.draft.editId).length + 1 })));
  }
  new ResizeObserver(draw).observe(stageIn);

  function select(id) {
    S.sel = S.sel === id ? null : id; draw(); paintNotes();
    const c = notesBox.querySelector('[data-id="' + id + '"]'); if (c && S.sel) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function paintNotes() {
    clear(notesBox);
    const ns = notesOf(sid);
    if (!ns.length) notesBox.append(el('div', { class: 'empty' }, icon('pin', 28), el('p', { text: 'Aún no hay propuestas en esta pantalla.' }),
      isLocked() ? null : el('p', { class: 'muted', text: 'Toca «Comentar aquí» abajo y luego el lugar de la maqueta, o usa «Dibujar» para rodear una zona. También puedes solo escribir con «Escribir propuesta».' })));
    for (const n of ns) notesBox.append(noteCard(n, { selected: S.sel === n.id, onSelect: (x) => select(x.id), onEdit: (x) => edit(x) }));
  }

  // ---- herramientas ----
  const hasDraft = () => S.draft.pin || S.draft.strokes.length;
  const HINTS = { ver: 'Desliza para recorrer la maqueta. Elige otra herramienta para marcar.', pin: 'Toca donde quieras comentar', pencil: 'Dibuja con el dedo sobre la maqueta para rodear lo que cambiarías',
    hl: 'Pasa el dedo sobre la zona que quieres resaltar', erase: 'Pasa el dedo sobre un trazo o pin para borrarlo' };
  function paintToolbar() {
    clear(toolbar);
    if (isLocked()) { toolbar.append(el('span', { class: 'muted small', text: 'Esta revisión está cerrada: solo lectura.' }), el('div', { class: 'trow' }, zoomEl)); return; }
    const t = (mode, ic, label) => el('button', { class: 'tool' + (S.mode === mode ? ' on' : ''), 'aria-label': label, 'aria-pressed': S.mode === mode,
      on: { click: () => { S.mode = mode; setMode(); paintToolbar(); } } }, icon(ic, 22), el('span', { class: 'lbl', text: label }));
    const a = (ic, label, fn, dis, on) => el('button', { class: 'tool' + (on ? ' on' : ''), 'aria-label': label, disabled: dis, on: { click: fn } }, icon(ic, 22), el('span', { class: 'lbl', text: label }));
    const hint = S.mode === 'ver' && hasDraft() ? 'Cuando termines, toca «Guardar propuesta»' : HINTS[S.mode];
    const rowA = el('div', { class: 'trow' }, t('ver', 'hand', 'Mover'), t('pin', 'msg', 'Comentar aquí'), t('pencil', 'pencil', 'Dibujar'), t('hl', 'highlighter', 'Resaltar'), t('erase', 'eraser', 'Borrar'));
    const rowB = el('div', { class: 'trow' }, a('undo', 'Deshacer', undo, !S.hist.length), a('redo', 'Rehacer', redo, !S.redo.length), el('span', { class: 'toolsep' }), zoomEl, el('span', { class: 'toolsep' }),
      a('eye', 'Marcas', () => { S.showMarks = !S.showMarks; draw(); paintToolbar(); }, false, S.showMarks));
    const colors = ['pencil', 'hl'].includes(S.mode) ? el('div', { class: 'trow' }, ...COLORES.map((c) => el('button', { class: 'dot' + (S.color === c ? ' on' : ''), style: 'background:' + c, 'aria-label': 'Color', on: { click: () => { S.color = c; paintToolbar(); } } }))) : null;
    // El recuadro de la ayuda también sirve para pasar de maqueta: se desliza a izquierda o derecha
    const hintEl = el('div', { class: 'hint', text: hint });
    let hs = null;
    hintEl.addEventListener('pointerdown', (e) => { hs = { x: e.clientX, y: e.clientY }; });
    hintEl.addEventListener('pointercancel', () => { hs = null; });
    hintEl.addEventListener('pointerup', (e) => {
      if (!hs) return; const dx = e.clientX - hs.x, dy = e.clientY - hs.y; hs = null;
      if (Math.abs(dx) < 50 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
      goTo(dx < 0 ? next : prev);
    });
    toolbar.append(hintEl, rowA, rowB, colors,
      el('button', { class: 'btn primary block', on: { click: () => compose() } }, icon(hasDraft() ? 'check' : 'plus', 18), hasDraft() ? 'Guardar propuesta' : 'Escribir propuesta'));
    paintEdges(); fitStage();
  }
  // Deslizar desde las orillas de la pantalla (solo con «Mover») pasa a la maqueta anterior o siguiente
  const edges = ['l', 'r'].map((side) => {
    const d = el('div', { class: 'edge ' + side, 'aria-hidden': 'true' }); let start = null;
    d.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY }; try { d.setPointerCapture(e.pointerId); } catch {} });
    d.addEventListener('pointercancel', () => { start = null; });
    d.addEventListener('pointerup', (e) => {
      if (!start) return; const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null;
      if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
      goTo(dx < 0 ? next : prev);
    });
    document.body.append(d); return d;
  });
  onLeave(() => edges.forEach((d) => d.remove()));
  async function goTo(target) {
    if (!target) return;
    if (hasDraft() && !(await confirmSheet({ title: '¿Pasar a otra maqueta?', text: 'Tienes marcas sin guardar; se perderán.', ok: 'Pasar' }))) return;
    keepZoom(); go('#/r/' + rid + '/s/' + target.id);
  }
  const onKey = (e) => { if (/input|textarea/i.test(e.target.tagName) || document.querySelector('.sheet')) return; if (e.key === 'ArrowLeft') goTo(prev); else if (e.key === 'ArrowRight') goTo(next); };
  document.addEventListener('keydown', onKey); onLeave(() => document.removeEventListener('keydown', onKey));
  function paintEdges() {
    const top = document.querySelector('.topbar')?.offsetHeight || 56;
    edges[0].classList.toggle('has', !!prev); edges[1].classList.toggle('has', !!next);
    for (const d of edges) { d.style.top = top + 'px'; d.style.bottom = (toolbar.offsetHeight || 0) + 'px'; d.style.pointerEvents = S.mode === 'ver' ? 'auto' : 'none'; }
  }
  // ---- tamaño: de «toda la maqueta» (mínimo) a 4 veces el ancho (máximo) ----
  const MAXZ = 4;
  function minZ() {
    const W = stage.clientWidth, H = stage.clientHeight, iw = img.naturalWidth, ih = img.naturalHeight;
    return iw && W && H ? Math.min(1, H / (W * ih / iw)) : 1;
  }
  function setZoom(z, cx, cy) {
    const mn = minZ(); z = Math.max(mn, Math.min(MAXZ, z));
    const r = stage.getBoundingClientRect(); cx = cx ?? r.width / 2; cy = cy ?? r.height / 2;
    const fx = (stage.scrollLeft + cx) / Math.max(1, stageIn.offsetWidth), fy = (stage.scrollTop + cy) / Math.max(1, stageIn.offsetHeight);
    S.z = z; S.fit = mn < 1 && z <= mn + 0.001; stageIn.style.width = Math.round(stage.clientWidth * z) + 'px';
    stage.scrollLeft = fx * stageIn.offsetWidth - cx; stage.scrollTop = fy * stageIn.offsetHeight - cy;
    paintZoom(); draw();
  }
  function paintZoom() {
    const mn = minZ(); const all = S.z <= mn + 0.001;
    zLbl.textContent = all && mn < 1 ? 'Toda' : Math.round(S.z * 100) + ' %';
    zLbl.setAttribute('aria-label', all ? 'Ajustar al ancho' : 'Ver toda la maqueta'); zLbl.title = zLbl.getAttribute('aria-label');
    zOut.disabled = all; zIn.disabled = S.z >= MAXZ - 0.001;
  }
  zOut.addEventListener('click', () => setZoom(S.z / 1.25));
  zIn.addEventListener('click', () => setZoom(S.z * 1.25));
  zLbl.addEventListener('click', () => setZoom(S.z <= minZ() + 0.001 ? 1 : minZ()));
  // Pellizcar con dos dedos (con «Mover») y Ctrl + rueda en la computadora
  let pinch = null; const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  stage.addEventListener('touchstart', (e) => { if (e.touches.length === 2 && S.mode === 'ver') { pinch = { d: dist(e.touches[0], e.touches[1]) || 1, z: S.z }; stage.style.overflow = 'hidden'; e.preventDefault(); } }, { passive: false });
  stage.addEventListener('touchmove', (e) => {
    if (!pinch || e.touches.length !== 2) return; e.preventDefault();
    const [a, b] = e.touches; const r = stage.getBoundingClientRect();
    setZoom(pinch.z * dist(a, b) / pinch.d, (a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top);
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
  function fitStage() {
    const top = document.querySelector('.topbar')?.offsetHeight || 56;
    const h = Math.max(220, Math.round(innerHeight - top - toolbar.offsetHeight - 24));
    if (Math.abs(stage.offsetHeight - h) > 2) stage.style.height = h + 'px';
    setZoom(S.fit ? 0 : S.z); // si estaba en «Toda», sigue mostrando la maqueta completa aunque cambie el alto libre
  }
  addEventListener('resize', fitStage); onLeave(() => removeEventListener('resize', fitStage));
  function setMode() { paintEdges(); canvas.style.touchAction = S.mode === 'ver' ? 'auto' : 'none'; canvas.style.cursor = S.mode === 'ver' ? 'default' : S.mode === 'pin' ? 'crosshair' : 'crosshair'; canvas.style.pointerEvents = S.mode === 'ver' ? 'none' : 'auto'; }
  const pt = (e) => { const r = stageIn.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
  const r4 = (n) => Math.round(n * 10000) / 10000;
  canvas.addEventListener('pointerdown', (e) => {
    if (S.mode === 'ver' || isLocked()) return;
    e.preventDefault(); canvas.setPointerCapture(e.pointerId);
    const [x, y] = pt(e);
    if (S.mode === 'pin') { snap(); S.draft.pin = { x: r4(x), y: r4(y) }; draw(); paintToolbar(); if (!S.draft.editId) compose(); return; }
    if (S.mode === 'erase') { S.erasing = true; S.eraseSnap = snapOf(); erase(x, y); return; }
    S.cur = { t: S.mode === 'hl' ? 'h' : 'p', c: S.color, w: 0.005, p: [r4(x), r4(y)] };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (S.erasing) { const [x, y] = pt(e); erase(x, y); return; }
    if (!S.cur) return; const [x, y] = pt(e);
    const p = S.cur.p; const lx = p[p.length - 2], ly = p[p.length - 1];
    if (Math.hypot(x - lx, y - ly) < 0.002) return; p.push(r4(x), r4(y)); draw();
  });
  const end = () => {
    S.erasing = false; S.eraseSnap = null;
    if (S.cur) { if (S.cur.p.length >= 2) { snap(); S.draft.strokes.push(S.cur); } S.cur = null; draw(); paintToolbar(); }
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  function erase(x, y) {
    const before = S.draft.strokes.length; const pinBefore = !!S.draft.pin;
    S.draft.strokes = S.draft.strokes.filter((st) => { for (let i = 0; i < st.p.length; i += 2) if (Math.hypot(st.p[i] - x, st.p[i + 1] - y) < 0.025) return false; return true; });
    if (S.draft.pin && Math.hypot(S.draft.pin.x - x, S.draft.pin.y - y) < 0.04) S.draft.pin = null;
    if (before !== S.draft.strokes.length || (pinBefore && !S.draft.pin)) {
      if (S.eraseSnap) { S.hist.push(S.eraseSnap); S.redo = []; S.eraseSnap = null; }
      draw(); paintToolbar();
    }
  }

  function edit(n) { S.hist = []; S.redo = []; S.draft = { editId: n.id, tipo: n.tipo, text: n.text, pin: n.pin, strokes: parse(n) }; S.sel = n.id; draw(); paintToolbar(); compose(); }
  function compose() {
    sheet((b, close) => {
      const tipo = el('div', { class: 'chips' });
      const text = el('textarea', { class: 'field', rows: 5, maxLength: 2000, placeholder: S.draft.pin ? 'Escribe qué cambiarías en este punto. Por ejemplo: «Este botón debería ser más grande».' : 'Cuéntanos el cambio con tus palabras. Por ejemplo: «El botón verde debería ser más grande».', value: S.draft.text });
      const drawTipo = () => { clear(tipo).append(...Object.entries(TIPOS).map(([k, l]) => el('button', { type: 'button', class: 'chip' + (S.draft.tipo === k ? ' on' : ''), text: l, on: { click: () => { S.draft.tipo = k; drawTipo(); } } }))); };
      drawTipo();
      const info = [S.draft.pin ? '1 pin' : null, S.draft.strokes.length ? S.draft.strokes.length + (S.draft.strokes.length === 1 ? ' trazo' : ' trazos') : null].filter(Boolean).join(' y ');
      b.append(el('h2', { text: S.draft.editId ? 'Editar propuesta' : 'Tu propuesta' }),
        info ? el('p', { class: 'muted small', text: 'Va con ' + info + ' sobre la maqueta.' }) : el('p', { class: 'muted small', text: 'Sin marcas. Puedes agregar pin o trazos antes de guardar.' }),
        tipo, text,
        el('div', { class: 'row end' },
          hasDraft() || S.draft.editId ? el('button', { class: 'btn ghost', text: S.draft.editId ? 'Cancelar edición' : 'Descartar', on: { click: () => { reset(); close(); } } }) : null,
          el('button', { class: 'btn primary', text: 'Guardar', on: { click: async (ev) => {
            const t = text.value.trim();
            if (!t && !hasDraft()) { toast('Escribe algo o marca la maqueta.'); return; }
            if (!t && S.draft.pin) { toast('Cuéntanos qué cambiarías en este punto.'); return; }
            ev.target.disabled = true;
            try {
              const data = { tipo: S.draft.tipo, text: t, pin: S.draft.pin, strokes: JSON.stringify(S.draft.strokes) };
              if (S.draft.editId) {
                const old = store.notes.find((x) => x.id === S.draft.editId); const id = S.draft.editId;
                await updateNote(id, data); reset(); close();
                if (old) toastUndo('Cambios guardados', () => updateNote(id, { tipo: old.tipo, text: old.text, pin: old.pin || null, strokes: old.strokes || '[]' }));
                else toast('Cambios guardados');
              } else {
                const id = await createNote(sid, data); reset(); close();
                toastUndo('Propuesta guardada', () => deleteNote(id));
              }
            } catch (e) { console.error(e); toast('No se pudo guardar. Revisa tu conexión.', 'err'); ev.target.disabled = false; }
          } } })));
      text.addEventListener('input', () => { S.draft.text = text.value; });
    });
  }
  function reset() { S.hist = []; S.redo = []; S.draft = { editId: null, tipo: 'cambiar', text: '', pin: null, strokes: [] }; draw(); paintToolbar(); }

  // ---- menú de administración ----
  function adminMenu(sc) {
    sheet((b, close) => {
      b.append(el('h2', { text: sc.code + ' · ' + sc.title }),
        item('columns', 'Comparar con otra versión', async () => { close(); compare(sc); }),
        sc.changed ? item('check', 'Quitar la marca «Cambió»', async () => { close(); await F.updateDoc(dref('reviews', rid, 'screens', sc.id), { changed: false }); toast('Listo'); }) : null,
        item('upload', 'Reemplazar la imagen', async () => { close(); replaceImage(sc); }),
        item('trash', 'Borrar esta maqueta', async () => {
          close(); if (!(await confirmSheet({ title: '¿Borrar la maqueta ' + sc.code + '?', text: 'También se borrarán sus propuestas.', ok: 'Borrar', danger: true }))) return;
          const batch = F.writeBatch((await import('../fb.js')).db);
          batch.delete(dref('reviews', rid, 'screens', sc.id)); batch.delete(dref('reviews', rid, 'shots', sc.id)); batch.delete(dref('reviews', rid, 'hashes', sc.id));
          notesOf(sc.id).forEach((n) => batch.delete(dref('reviews', rid, 'notes', n.id)));
          await batch.commit(); go('#/r/' + rid); }, true));
    });
  }
  const item = (ic, label, fn, danger) => el('button', { class: 'menu-item' + (danger ? ' danger' : ''), on: { click: fn } }, icon(ic), label);
  async function compare(sc) {
    const revs = (await getAllDocs(F.query(col('reviews'), F.where('projectId', '==', store.review.projectId)))).filter((r) => r.id !== rid);
    sheet((b, close) => {
      b.append(el('h2', { text: 'Comparar ' + sc.code }));
      if (!revs.length) { b.append(el('p', { class: 'muted', text: 'Este proyecto no tiene otras revisiones para comparar.' })); return; }
      const out = el('div', { class: 'compare' });
      b.append(el('p', { class: 'muted', text: 'Elige la versión con la que quieres compararla.' }), el('div', { class: 'chips' }, revs.map((r) => el('button', { class: 'chip', text: r.name, on: { click: async () => {
        clear(out); const d = await F.getDoc(dref('reviews', r.id, 'shots', sc.id)).catch(() => null);
        out.append(el('div', {}, el('p', { class: 'small strong', text: r.name }), d?.exists() ? el('img', { src: d.data().img, alt: 'Versión ' + r.name }) : el('p', { class: 'muted small', text: 'No tiene una maqueta con ese código.' })),
          el('div', {}, el('p', { class: 'small strong', text: store.review.name }), shot ? el('img', { src: shot, alt: 'Esta versión' }) : null)); } } }))), out);
    });
  }
  function replaceImage(sc) {
    const inp = el('input', { type: 'file', accept: 'image/*' });
    inp.addEventListener('change', async () => {
      const f = inp.files[0]; if (!f) return;
      try {
        const { processImageFile, saveScreenImage } = await import('../importer.js');
        const r = await processImageFile(f); await saveScreenImage(rid, sc, r); toast('Imagen actualizada'); location.reload();
      } catch (e) { console.error(e); toast('No se pudo cambiar la imagen.', 'err'); }
    });
    inp.click();
  }

  function guide() {
    sheet((b, close) => {
      const step = (n, t, p) => el('div', { class: 'guide-step' }, el('span', { class: 'n', text: n }), el('div', {}, el('div', { class: 't', text: t }), el('p', { class: 'muted', text: p })));
      b.append(el('h2', { text: 'Así propones un cambio' }),
        step('1', 'Comenta o dibuja', 'Toca «Comentar aquí» y luego el lugar de la maqueta, o usa «Dibujar» para rodear lo que cambiarías.'),
        step('2', 'Cuéntanos el cambio', 'Al tocar la maqueta aparece un pin numerado y una caja para escribir qué cambiarías ahí.'),
        step('3', 'Guarda', 'Tu propuesta queda en la lista. Puedes editarla, borrarla o deshacer.'),
        el('p', { class: 'muted small', text: 'Para pasar a otra maqueta, con «Mover» elegido desliza el dedo desde la orilla de la pantalla hacia el centro. Puedes volver a ver esta guía con el botón «?» de arriba.' }),
        el('button', { class: 'btn primary block', text: 'Entendido', on: { click: close } }));
    });
  }
  if (!isLocked() && !localStorage.getItem('rm-guia')) { try { localStorage.setItem('rm-guia', '1'); } catch {} guide(); }

  document.body.classList.add('has-tb'); onLeave(() => document.body.classList.remove('has-tb'));
  // Siempre empieza con la maqueta completa; si vienes de otra maqueta, conserva el zoom que traías
  if (carryZoom != null) { S.z = carryZoom === 'toda' ? 0 : carryZoom; S.fit = carryZoom === 'toda'; carryZoom = null; }
  function keepZoom() { carryZoom = S.z <= minZ() + 0.001 ? 'toda' : S.z; }
  const onLink = (e) => { if (e.target.closest?.('a[href^="#/r/' + rid + '/s/"]')) keepZoom(); };
  app.addEventListener('click', onLink, true); onLeave(() => app.removeEventListener('click', onLink, true));
  setMode(); paintToolbar(); paintNotes(); draw();
  const off = onChange(() => { paintNotes(); draw(); paintToolbar(); });
  onLeave(off);
  if (S.sel) setTimeout(() => notesBox.querySelector('[data-id="' + S.sel + '"]')?.scrollIntoView({ block: 'nearest' }), 100);
});
