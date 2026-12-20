import { el, icon, clear, toast, sheet, confirmSheet, loadImage, linkCodes } from '../util.js';
import { me, F, dref, col, getAllDocs } from '../fb.js';
import { route, go, topbar, onLeave, accountMenu } from '../app.js';
import { store, openReview, onChange, getShot, notesOf, screenById, pinNumber, createNote, updateNote, isLocked } from '../store.js';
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

route('/r/:rid/s/:sid', async (app, rid, sid) => {
  const u = me(); if (!u) { go('#/entrar?next=' + encodeURIComponent(location.hash)); return; }
  await openReview(rid);
  const s = screenById(sid);
  if (!s) { app.append(topbar({ title: 'No existe esa maqueta', back: '#/r/' + rid }), el('div', { class: 'page center' }, el('p', { text: 'Puede que la hayan quitado.' }))); return; }
  const idx = store.screens.findIndex((x) => x.id === sid);
  const prev = store.screens[idx - 1], next = store.screens[idx + 1];
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  const S = { mode: 'ver', color: COLORES[0], sel: q.get('n') || null, showMarks: true, zoom: false, cur: null,
    draft: { editId: null, tipo: 'cambiar', text: '', pin: null, strokes: [] } };

  const menuBtn = u.admin ? el('button', { class: 'iconbtn', 'aria-label': 'Más opciones', on: { click: () => adminMenu(s) } }, icon('more')) : null;
  app.append(topbar({ title: s.code + ' · ' + s.title, sub: s.section, back: '#/r/' + rid,
    actions: [prev ? el('a', { class: 'iconbtn', href: '#/r/' + rid + '/s/' + prev.id, 'aria-label': 'Anterior' }, icon('chevL')) : null,
      next ? el('a', { class: 'iconbtn', href: '#/r/' + rid + '/s/' + next.id, 'aria-label': 'Siguiente' }, icon('chevR')) : null, menuBtn] }));

  const img = el('img', { alt: 'Maqueta ' + s.code, draggable: false });
  const canvas = el('canvas');
  const pins = el('div');
  const stageIn = el('div', { class: 'stage-in' }, img, canvas, pins);
  const stage = el('div', { class: 'stage' }, stageIn);
  const notesBox = el('div', { class: 'stack' });
  const toolbar = el('div', { class: 'toolbar' });
  const layout = el('div', { class: 'viewer' }, el('div', {}, stage), el('div', { class: 'side stack' },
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
    if (S.draft.pin) pins.append(el('span', { class: 'pin draft', style: `left:${S.draft.pin.x * 100}%;top:${S.draft.pin.y * 100}%` }, el('span', { text: '+' })));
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
      isLocked() ? null : el('p', { class: 'muted', text: 'Toca el pin para señalar un lugar, el lápiz para dibujar, o el lápiz con + para solo escribir.' })));
    for (const n of ns) notesBox.append(noteCard(n, { selected: S.sel === n.id, onSelect: (x) => select(x.id), onEdit: (x) => edit(x) }));
  }

  // ---- herramientas ----
  const hasDraft = () => S.draft.pin || S.draft.strokes.length;
  function paintToolbar() {
    clear(toolbar);
    if (isLocked()) { toolbar.append(el('span', { class: 'muted small', text: 'Esta revisión está cerrada: solo lectura.' })); return; }
    const t = (mode, ic, label) => el('button', { class: 'tool' + (S.mode === mode ? ' on' : ''), 'aria-label': label, title: label, 'aria-pressed': S.mode === mode,
      on: { click: () => { S.mode = mode; setMode(); paintToolbar(); } } }, icon(ic, 22));
    const rowA = el('div', { class: 'trow' }, t('ver', 'hand', 'Mover y ver'), t('pin', 'pin', 'Señalar un lugar'), t('pencil', 'pencil', 'Lápiz'), t('hl', 'highlighter', 'Resaltador'), t('erase', 'eraser', 'Borrador'),
      el('span', { class: 'toolsep' }),
      el('button', { class: 'tool', 'aria-label': 'Deshacer', disabled: !hasDraft(), on: { click: () => { if (S.draft.strokes.length) S.draft.strokes.pop(); else S.draft.pin = null; draw(); paintToolbar(); } } }, icon('undo', 22)),
      el('button', { class: 'tool' + (S.zoom ? ' on' : ''), 'aria-label': 'Ampliar', on: { click: () => { S.zoom = !S.zoom; stage.classList.toggle('zoom', S.zoom); paintToolbar(); setTimeout(draw, 30); } } }, icon('zoom', 22)),
      el('button', { class: 'tool' + (S.showMarks ? ' on' : ''), 'aria-label': 'Mostrar u ocultar marcas', on: { click: () => { S.showMarks = !S.showMarks; draw(); paintToolbar(); } } }, icon('eye', 22)));
    const rowB = el('div', { class: 'trow' });
    if (['pencil', 'hl'].includes(S.mode)) rowB.append(...COLORES.map((c) => el('button', { class: 'dot' + (S.color === c ? ' on' : ''), style: 'background:' + c, 'aria-label': 'Color', on: { click: () => { S.color = c; paintToolbar(); } } })));
    rowB.append(el('span', { class: 'grow' }), el('button', { class: 'btn primary sm', on: { click: () => compose() } }, icon(hasDraft() ? 'check' : 'plus', 16), hasDraft() ? 'Guardar propuesta' : 'Escribir propuesta'));
    toolbar.append(rowA, rowB);
  }
  function setMode() { canvas.style.touchAction = S.mode === 'ver' ? 'auto' : 'none'; canvas.style.cursor = S.mode === 'ver' ? 'default' : S.mode === 'pin' ? 'crosshair' : 'crosshair'; canvas.style.pointerEvents = S.mode === 'ver' ? 'none' : 'auto'; }
  const pt = (e) => { const r = stageIn.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
  const r4 = (n) => Math.round(n * 10000) / 10000;
  canvas.addEventListener('pointerdown', (e) => {
    if (S.mode === 'ver' || isLocked()) return;
    e.preventDefault(); canvas.setPointerCapture(e.pointerId);
    const [x, y] = pt(e);
    if (S.mode === 'pin') { S.draft.pin = { x: r4(x), y: r4(y) }; draw(); paintToolbar(); return; }
    if (S.mode === 'erase') { S.erasing = true; erase(x, y); return; }
    S.cur = { t: S.mode === 'hl' ? 'h' : 'p', c: S.color, w: 0.005, p: [r4(x), r4(y)] };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (S.erasing) { const [x, y] = pt(e); erase(x, y); return; }
    if (!S.cur) return; const [x, y] = pt(e);
    const p = S.cur.p; const lx = p[p.length - 2], ly = p[p.length - 1];
    if (Math.hypot(x - lx, y - ly) < 0.002) return; p.push(r4(x), r4(y)); draw();
  });
  const end = () => {
    S.erasing = false;
    if (S.cur) { if (S.cur.p.length >= 2) S.draft.strokes.push(S.cur); S.cur = null; draw(); paintToolbar(); }
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  function erase(x, y) {
    const before = S.draft.strokes.length;
    S.draft.strokes = S.draft.strokes.filter((st) => { for (let i = 0; i < st.p.length; i += 2) if (Math.hypot(st.p[i] - x, st.p[i + 1] - y) < 0.025) return false; return true; });
    if (S.draft.pin && Math.hypot(S.draft.pin.x - x, S.draft.pin.y - y) < 0.04) S.draft.pin = null;
    if (before !== S.draft.strokes.length || !S.draft.pin) { draw(); paintToolbar(); }
  }

  function edit(n) { S.draft = { editId: n.id, tipo: n.tipo, text: n.text, pin: n.pin, strokes: parse(n) }; S.sel = n.id; draw(); paintToolbar(); compose(); }
  function compose() {
    sheet((b, close) => {
      const tipo = el('div', { class: 'chips' });
      const text = el('textarea', { class: 'field', rows: 5, maxLength: 2000, placeholder: 'Cuéntanos el cambio con tus palabras. Por ejemplo: «El botón verde debería ser más grande».', value: S.draft.text });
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
            ev.target.disabled = true;
            try {
              const data = { tipo: S.draft.tipo, text: t, pin: S.draft.pin, strokes: JSON.stringify(S.draft.strokes) };
              if (S.draft.editId) await updateNote(S.draft.editId, data); else await createNote(sid, data);
              reset(); close(); toast('Propuesta guardada');
            } catch (e) { console.error(e); toast('No se pudo guardar. Revisa tu conexión.', 'err'); ev.target.disabled = false; }
          } } })));
      text.addEventListener('input', () => { S.draft.text = text.value; });
    });
  }
  function reset() { S.draft = { editId: null, tipo: 'cambiar', text: '', pin: null, strokes: [] }; draw(); paintToolbar(); }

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

  setMode(); paintToolbar(); paintNotes(); draw();
  const off = onChange(() => { paintNotes(); draw(); paintToolbar(); });
  onLeave(off);
  if (S.sel) setTimeout(() => notesBox.querySelector('[data-id="' + S.sel + '"]')?.scrollIntoView({ block: 'nearest' }), 100);
});
