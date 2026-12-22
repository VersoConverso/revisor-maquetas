// Barra de herramientas de abajo, deslizar entre maquetas (orillas, controles y teclado)
import { el, icon, clear, confirmSheet, toast } from '../../util.js';
import { onLeave } from '../../app.js';
import { isLocked } from '../../store.js';
import { TRAZO, GROSOR_MAX } from '../../config.js';
import { onSwipe } from './swipe.js';
import { setupSlide, handOff } from './slide.js';
import { saveTrazo } from './strokes.js';
import { pref, setPref, onPrefs } from '../../prefs.js';

const HINTS = {
  ver: 'Desliza a los lados para pasar de maqueta. Elige otra herramienta para marcar.',
  pin: 'Toca la maqueta donde quieras comentar',
  pencil: 'Dibuja con el dedo sobre la maqueta para rodear lo que cambiarías',
  hl: 'Pasa el dedo sobre la zona que quieres resaltar',
  erase: 'Pasa el dedo sobre un trazo o pin para borrarlo'
};

export function setupToolbar(C) {
  const { S, toolbar, prev, next, rid } = C;
  C.hasDraft = () => S.draft.pin || S.draft.strokes.length;

  // Grosor: al tocar el botón, los colores dejan su lugar a una barra para deslizar.
  // Mientras se desliza, la muestra sale sobre la maqueta con el ancho que tendrá el trazo.
  function widthBtn(k, T) {
    const hl = S.mode === 'hl', color = T.colores[k.c][0];
    const btn = el('button', { class: 'wbtn', 'aria-label': 'Grosor', title: 'Grosor', 'aria-expanded': false }, el('i'), el('i'), el('i'));
    const range = el('input', { type: 'range', class: 'w-range', min: 1, max: GROSOR_MAX, step: 1, value: k.w, 'aria-label': 'Grosor del trazo' });
    const ghost = el('span', { class: 'w-ghost' }); let timer = null;
    range.style.setProperty('--c', color); ghost.style.background = color; ghost.style.opacity = hl ? 0.5 : 1;
    const thumb = () => range.style.setProperty('--d', 10 + k.w * 0.9 + 'px'); thumb();
    range.addEventListener('input', () => {
      k.w = +range.value; thumb();
      ghost.style.height = Math.max(1, (hl ? 4 : 1) * T.grueso(k.w) * C.stageIn.offsetWidth) + 'px';
      C.stage.parentElement.append(ghost); clearTimeout(timer); timer = setTimeout(() => ghost.remove(), 900);
    });
    range.addEventListener('change', () => setPref('color', saveTrazo(S.trazo)));
    const out = (e) => { if (!e.target.closest?.('.inks')) shut(); }; // tocar fuera la cierra (y si fue en la maqueta, ya dibuja)
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } };
    const shut = () => {
      btn.parentElement?.classList.remove('sizing'); range.remove(); ghost.remove(); clearTimeout(timer); btn.setAttribute('aria-expanded', false);
      document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', esc, true);
    };
    btn.addEventListener('click', () => {
      if (range.isConnected) { shut(); return; }
      btn.parentElement.classList.add('sizing'); btn.before(range); btn.setAttribute('aria-expanded', true);
      document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', esc, true);
    });
    onLeave(shut);
    return btn;
  }

  // Deslizar sobre los controles pasa de maqueta con cualquier herramienta (ahí no se dibuja); al escribir un comentario, no
  const slide = C.slide = setupSlide({ frame: C.stage, near: (d) => (d > 0 ? next : prev), size: C.sizeLike, ask: C.hasDraft, go: (s, d, ghost) => C.goTo(s, ghost) });
  // Viendo propuestas, ahí se pasa de una propuesta a otra
  onSwipe(toolbar, { move: (x) => S.view || slide.move(x), cancel: () => slide.cancel(), play: (d) => (S.view ? C.stepView(d) : slide.play(d)) }, () => !S.composing);

  C.paintToolbar = () => {
    clear(toolbar);
    if (S.view && !C.notes().length) { C.dropView(); S.fit = true; } // se borró la única
    toolbar.classList.toggle('compact', !!S.composing && !isLocked());
    if (S.view) { toolbar.append(C.viewerPanel()); C.syncTyping(); C.paintEdges(); C.fitStage(); return; }
    if (isLocked()) { toolbar.append(el('span', { class: 'muted small', text: 'Esta revisión está cerrada: solo lectura.' }), el('div', { class: 'trow' }, C.zoomEl), C.viewButton()); return; }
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
      widthBtn(k, T)) : null;
    let parts;
    if (S.composing) {
      // Proponer en un solo paso: la caja del comentario va aquí abajo, la maqueta (y su pin) siguen a la vista
      parts = [C.composerPanel(), colors, rowA, rowB, el('div', { class: 'row' },
        el('button', { class: 'btn ghost', text: S.draft.editId ? 'Cancelar edición' : 'Descartar', on: { click: () => C.reset() } }),
        el('div', { class: 'grow' }, el('button', { class: 'btn primary block', text: 'Guardar', on: { click: (ev) => C.saveDraft(C.cText.value.trim(), ev.currentTarget) } })))];
    } else {
      const hint = S.mode === 'ver' && C.hasDraft() ? 'Cuando termines, toca «Guardar propuesta»' : HINTS[S.mode];
      const hintEl = el('div', { class: 'hint has-x' },
        el('button', { class: 'hint-x', 'aria-label': 'Ocultar las ayudas', on: { click: async () => { toast('Ayudas ocultas. Vuelve a mostrarlas en «Mi cuenta».'); await setPref('ayudas', false); } } }, icon('x', 18)), el('span', { text: hint }));
      parts = [pref('ayudas') ? hintEl : null, colors, rowA, rowB,
        el('div', { class: 'tend' }, C.hasDraft() ? null : C.viewButton(),
          el('button', { class: 'btn primary', on: { click: () => C.compose() } }, icon(C.hasDraft() ? 'check' : 'plus', 18), C.hasDraft() ? 'Guardar propuesta' : 'Proponer'))];
    }
    toolbar.append(...parts.filter(Boolean));
    C.syncTyping(); C.paintEdges(); C.fitStage();
  };
  // No se reconstruye la barra mientras se escribe en la caja del comentario (se perdería el cursor)
  C.repaint = () => { if (toolbar.querySelector('.sizing')) return; // no cerrar la barra del grosor mientras se usa
    if (S.view && toolbar.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; // se está escribiendo una respuesta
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
    const drop = () => { if (start?.on) slide.cancel(); start = null; };
    d.addEventListener('pointerdown', (e) => { if (!e.isPrimary) { drop(); return; } start = { x: e.clientX, y: e.clientY }; try { d.setPointerCapture(e.pointerId); } catch {} });
    d.addEventListener('pointercancel', drop);
    d.addEventListener('pointermove', (e) => {
      if (!start || !e.isPrimary) return; const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.on && (Math.abs(dx) < 10 || Math.abs(dy) > Math.abs(dx) * 0.6)) return;
      start.on = true; slide.move(dx);
    });
    d.addEventListener('pointerup', () => { if (start?.on) slide.end(); start = null; });
    document.body.append(d); return d;
  });
  onLeave(() => edges.forEach((d) => d.remove()));
  C.paintEdges = () => {
    const top = document.querySelector('.topbar')?.offsetHeight || 56;
    edges[0].classList.toggle('has', !!prev); edges[1].classList.toggle('has', !!next);
    for (const d of edges) { d.style.top = top + 'px'; d.style.bottom = (toolbar.offsetHeight || 0) + 'px'; d.style.pointerEvents = S.mode === 'ver' ? 'auto' : 'none'; }
  };
  C.goTo = async (target, ghost) => {
    if (!target) return;
    if (C.hasDraft() && !(await confirmSheet({ title: '¿Pasar a otra maqueta?', text: 'Tienes marcas sin guardar; se perderán.', ok: 'Pasar' }))) return;
    // Sin sumar al historial: «regresar» del teléfono vuelve a la lista, no a cada maqueta recorrida
    C.keepZoom(); if (ghost) handOff(ghost); location.replace('#/r/' + rid + '/s/' + target.id);
  };
  const onKey = (e) => { if (/input|textarea/i.test(e.target.tagName) || document.querySelector('.sheet, .full')) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; if (S.view) C.stepView(d); else C.goTo(d > 0 ? next : prev); };
  document.addEventListener('keydown', onKey); onLeave(() => document.removeEventListener('keydown', onKey));
}
