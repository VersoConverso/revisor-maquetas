// Barra de herramientas de abajo, deslizar entre maquetas (orillas, recuadro de ayuda y teclado)
import { el, icon, clear, confirmSheet, toast } from '../../util.js';
import { onLeave } from '../../app.js';
import { isLocked } from '../../store.js';
import { TRAZO, GROSOR_MAX } from '../../config.js';
import { saveTrazo } from './strokes.js';
import { pref, setPref, onPrefs } from '../../prefs.js';

const HINTS = {
  ver: 'Desliza para recorrer la maqueta. Elige otra herramienta para marcar.',
  pin: 'Toca la maqueta donde quieras comentar',
  pencil: 'Dibuja con el dedo sobre la maqueta para rodear lo que cambiarías',
  hl: 'Pasa el dedo sobre la zona que quieres resaltar',
  erase: 'Pasa el dedo sobre un trazo o pin para borrarlo'
};

export function setupToolbar(C) {
  const { S, toolbar, prev, next, rid } = C;
  C.hasDraft = () => S.draft.pin || S.draft.strokes.length;

  // Grosor: un botón con el tamaño actual; al tocarlo se abre una barra para deslizar, con − y +
  function widthBtn(k, T) {
    const color = T.colores[k.c][0], hl = S.mode === 'hl';
    const dot = el('span', { class: 'w-dot' }), btn = el('button', { class: 'wbtn', 'aria-label': 'Grosor', title: 'Grosor', 'aria-expanded': false }, dot);
    dot.style.background = color;
    const size = () => { dot.style.width = dot.style.height = 4 + k.w * 1.2 + 'px'; };
    size();
    btn.addEventListener('click', () => {
      if (toolbar.querySelector('.wpop')) { shut(); return; }
      const line = el('span', { class: 'w-line' }), num = el('span', { class: 'w-num' });
      line.style.background = color; line.style.opacity = hl ? 0.5 : 1;
      const range = el('input', { type: 'range', min: 1, max: GROSOR_MAX, step: 1, value: k.w, 'aria-label': 'Grosor' });
      const set = (n, save) => {
        k.w = Math.min(GROSOR_MAX, Math.max(1, n)); range.value = k.w; num.textContent = k.w; size();
        line.style.height = Math.max(1, (hl ? 4 : 1) * T.grueso(k.w) * C.stageIn.offsetWidth) + 'px'; // como se verá en la maqueta
        if (save) setPref('color', saveTrazo(S.trazo));
      };
      range.addEventListener('input', () => set(+range.value)); range.addEventListener('change', () => set(+range.value, true));
      const step = (ic, label, d) => el('button', { class: 'iconbtn', 'aria-label': label, on: { click: () => set(k.w + d, true) } }, icon(ic, 20));
      const pop = el('div', { class: 'wpop', role: 'group', 'aria-label': 'Grosor' }, el('div', { class: 'w-sample' }, line), el('div', { class: 'w-ctl' }, step('minus', 'Más delgado', -1), range, step('plus', 'Más grueso', 1), num));
      set(k.w); btn.parentElement.append(pop); btn.setAttribute('aria-expanded', true); btn.classList.add('on');
      document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', esc, true);
    });
    // Tocar fuera la cierra (y si fue en la maqueta, ya dibuja)
    const out = (e) => { if (!e.target.closest?.('.wpop, .wbtn')) shut(); };
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } };
    const shut = () => {
      toolbar.querySelector('.wpop')?.remove(); btn.setAttribute('aria-expanded', false); btn.classList.remove('on');
      document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', esc, true);
    };
    onLeave(shut);
    return btn;
  }

  C.paintToolbar = () => {
    clear(toolbar);
    toolbar.classList.toggle('compact', !!S.composing && !isLocked());
    if (isLocked()) { toolbar.append(el('span', { class: 'muted small', text: 'Esta revisión está cerrada: solo lectura.' }), el('div', { class: 'trow' }, C.zoomEl)); return; }
    const t = (mode, ic, label) => el('button', { class: 'tool' + (S.mode === mode ? ' on' : ''), 'aria-label': label, 'aria-pressed': S.mode === mode,
      on: { click: () => { S.mode = mode; C.setMode(); C.paintToolbar(); } } }, icon(ic, 22), el('span', { class: 'lbl', text: label }));
    const a = (ic, label, fn, dis, on) => el('button', { class: 'tool' + (on ? ' on' : ''), 'aria-label': label, disabled: dis, on: { click: fn } }, icon(ic, 22), el('span', { class: 'lbl', text: label }));
    const rowA = el('div', { class: 'trow' }, t('ver', 'hand', 'Mover'), t('pin', 'msg', 'Comentar aquí'), t('pencil', 'pencil', 'Dibujar'), t('hl', 'highlighter', 'Resaltar'), t('erase', 'eraser', 'Borrar'));
    const rowB = el('div', { class: 'trow' }, a('undo', 'Deshacer', C.undo, !S.hist.length), a('redo', 'Rehacer', C.redo, !S.redo.length), el('span', { class: 'toolsep' }), C.zoomEl, el('span', { class: 'toolsep' }),
      a('eye', 'Marcas', () => { S.showMarks = !S.showMarks; C.draw(); C.paintToolbar(); }, false, S.showMarks));
    // Al dibujar o resaltar: color y grosor, arriba de los controles. Cada herramienta recuerda los suyos.
    const k = S.trazo[S.mode], T = TRAZO[S.mode];
    const pick = (o) => { Object.assign(k, o); setPref('color', saveTrazo(S.trazo)); C.paintToolbar(); };
    const colors = T ? el('div', { class: 'trow inks' },
      ...T.colores.map(([c, name], i) => el('button', { class: 'dot' + (k.c === i ? ' on' : ''), style: 'background:' + c, 'aria-label': name, 'aria-pressed': k.c === i, on: { click: () => pick({ c: i }) } })),
      el('span', { class: 'toolsep' }),
      widthBtn(k, T)) : null;
    let parts;
    if (S.composing) {
      // Proponer en un solo paso: la caja del comentario va aquí abajo, la maqueta (y su pin) siguen a la vista
      parts = [C.composerPanel(), colors, rowA, rowB, el('div', { class: 'row' },
        el('button', { class: 'btn ghost', text: S.draft.editId ? 'Cancelar edición' : 'Descartar', on: { click: () => C.reset() } }),
        el('div', { class: 'grow' }, el('button', { class: 'btn primary block', text: 'Guardar', on: { click: (ev) => C.saveDraft(C.cText.value.trim(), ev.currentTarget) } })))];
    } else {
      // El recuadro de la ayuda también sirve para pasar de maqueta: se desliza a izquierda o derecha
      const hint = S.mode === 'ver' && C.hasDraft() ? 'Cuando termines, toca «Guardar propuesta»' : HINTS[S.mode];
      const hintEl = el('div', { class: 'hint has-x' },
        el('button', { class: 'hint-x', 'aria-label': 'Ocultar las ayudas', on: { click: async () => { toast('Ayudas ocultas. Vuelve a mostrarlas en «Mi cuenta».'); await setPref('ayudas', false); } } }, icon('x', 18)), el('span', { text: hint }));
      let hs = null;
      hintEl.addEventListener('pointerdown', (e) => { hs = { x: e.clientX, y: e.clientY }; });
      hintEl.addEventListener('pointercancel', () => { hs = null; });
      hintEl.addEventListener('pointerup', (e) => {
        if (!hs) return; const dx = e.clientX - hs.x, dy = e.clientY - hs.y; hs = null;
        if (Math.abs(dx) < 50 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
        C.goTo(dx < 0 ? next : prev);
      });
      parts = [pref('ayudas') ? hintEl : null, colors, rowA, rowB,
        el('button', { class: 'btn primary block', on: { click: () => C.compose() } }, icon(C.hasDraft() ? 'check' : 'plus', 18), C.hasDraft() ? 'Guardar propuesta' : 'Escribir propuesta')];
    }
    toolbar.append(...parts.filter(Boolean));
    C.syncTyping(); C.paintEdges(); C.fitStage();
  };
  // No se reconstruye la barra mientras se escribe en la caja del comentario (se perdería el cursor)
  C.repaint = () => { if (toolbar.querySelector('.wpop')) return; // no cerrar la barra del grosor mientras se usa
    if (S.composing && toolbar.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA') {
      const b = (l) => toolbar.querySelector('button[aria-label="' + l + '"]');
      if (b('Deshacer')) { b('Deshacer').disabled = !S.hist.length; b('Rehacer').disabled = !S.redo.length; } return;
    }
    C.paintToolbar(); };

  let shown = pref('ayudas');
  onLeave(onPrefs(() => { if (shown !== pref('ayudas')) { shown = pref('ayudas'); C.repaint(); } }));

  // Deslizar desde las orillas de la pantalla (solo con «Mover») pasa a la maqueta anterior o siguiente
  const edges = ['l', 'r'].map((side) => {
    const d = el('div', { class: 'edge ' + side, 'aria-hidden': 'true' }); let start = null;
    d.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY }; try { d.setPointerCapture(e.pointerId); } catch {} });
    d.addEventListener('pointercancel', () => { start = null; });
    d.addEventListener('pointerup', (e) => {
      if (!start) return; const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null;
      if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
      C.goTo(dx < 0 ? next : prev);
    });
    document.body.append(d); return d;
  });
  onLeave(() => edges.forEach((d) => d.remove()));
  C.paintEdges = () => {
    const top = document.querySelector('.topbar')?.offsetHeight || 56;
    edges[0].classList.toggle('has', !!prev); edges[1].classList.toggle('has', !!next);
    for (const d of edges) { d.style.top = top + 'px'; d.style.bottom = (toolbar.offsetHeight || 0) + 'px'; d.style.pointerEvents = S.mode === 'ver' ? 'auto' : 'none'; }
  };
  C.goTo = async (target) => {
    if (!target) return;
    if (C.hasDraft() && !(await confirmSheet({ title: '¿Pasar a otra maqueta?', text: 'Tienes marcas sin guardar; se perderán.', ok: 'Pasar' }))) return;
    // Sin sumar al historial: «regresar» del teléfono vuelve a la lista, no a cada maqueta recorrida
    C.keepZoom(); location.replace('#/r/' + rid + '/s/' + target.id);
  };
  const onKey = (e) => { if (/input|textarea/i.test(e.target.tagName) || document.querySelector('.sheet, .full')) return; if (e.key === 'ArrowLeft') C.goTo(prev); else if (e.key === 'ArrowRight') C.goTo(next); };
  document.addEventListener('keydown', onKey); onLeave(() => document.removeEventListener('keydown', onKey));
}
