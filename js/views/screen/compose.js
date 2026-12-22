// Escribir y guardar la propuesta: caja corta bajo la maqueta (con pin) u hoja (sin pin), editar, descartar y guía
import { el, clear, toast, toastUndo, sheet } from '../../util.js';
import { store, createNote, updateNote, deleteNote } from '../../store.js';
import { TIPOS } from '../../config.js';
import { parse } from './strokes.js';

export function setupCompose(C) {
  const { S, sid } = C;
  const pinWord = () => (S.draft.pin ? 'pin ' + C.draftNumber() : '');

  C.reset = () => { S.sel = null; S.hist = []; S.redo = []; S.composing = false; S.draft = { editId: null, tipo: 'cambiar', text: '', pin: null, strokes: [] }; C.draw(); C.paintToolbar(); };
  C.edit = (n) => {
    C.dropView();
    S.hist = []; S.redo = []; S.draft = { editId: n.id, tipo: n.tipo, text: n.text, pin: n.pin, strokes: parse(n) }; S.sel = n.id; S.composing = true;
    C.draw(); C.paintToolbar(); if (n.pin) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Guardar (nueva o editada); lo usan la caja de abajo y la hoja
  C.saveDraft = async (t, btn, close) => {
    if (!t && !C.hasDraft()) { toast('Escribe algo o marca la maqueta.'); return; }
    if (!t && S.draft.pin) { toast('Cuéntanos qué cambiarías en este punto.'); return; }
    btn.disabled = true;
    try {
      const data = { tipo: S.draft.tipo, text: t, pin: S.draft.pin, strokes: JSON.stringify(S.draft.strokes) };
      if (S.draft.editId) {
        const old = store.notes.find((x) => x.id === S.draft.editId); const id = S.draft.editId;
        await updateNote(id, data); C.reset(); close && close();
        if (old) toastUndo('Cambios guardados', () => updateNote(id, { tipo: old.tipo, text: old.text, pin: old.pin || null, strokes: old.strokes || '[]' }));
        else toast('Cambios guardados');
      } else {
        const id = await createNote(sid, data); C.reset(); close && close();
        toastUndo('Propuesta guardada', () => deleteNote(id));
      }
    } catch (e) { console.error(e); toast('No se pudo guardar. Revisa tu conexión.', 'err'); btn.disabled = false; }
  };

  const tipoChips = (onPick) => {
    const box = el('div', { class: 'chips nowrap' });
    const paint = () => clear(box).append(...Object.entries(TIPOS).map(([k, l]) => el('button', { type: 'button', class: 'chip' + (S.draft.tipo === k ? ' on' : ''), text: l, on: { click: () => { S.draft.tipo = k; paint(); onPick && onPick(); } } })));
    paint(); return box;
  };

  // Caja de comentario dentro de la barra de abajo (cuando hay pin o se edita una propuesta)
  C.composerPanel = () => {
    const title = S.draft.editId ? (S.draft.pin ? 'Editar el ' + pinWord() : 'Editar propuesta') : (S.draft.pin ? 'Comentario del ' + pinWord() : 'Tu propuesta');
    const text = C.cText = el('textarea', { class: 'field', rows: 2, maxLength: 2000, value: S.draft.text, 'aria-label': 'Comentario',
      placeholder: S.draft.pin ? 'Escribe qué cambiarías en este punto. Ej. «Este botón debería ser más grande».' : 'Cuéntanos el cambio con tus palabras.' });
    text.addEventListener('input', () => { S.draft.text = text.value; });
    return el('div', { class: 'composer' },
      el('div', { class: 'composer-head' }, el('strong', { text: title }), S.draft.pin ? el('span', { class: 'muted small', text: 'Mantén el pin para moverlo' }) : null),
      tipoChips(), text);
  };

  // Hoja para proponer sin pin (solo trazos o solo texto)
  C.compose = () => {
    sheet((b, close) => {
      const text = el('textarea', { class: 'field', rows: 5, maxLength: 2000, placeholder: 'Cuéntanos el cambio con tus palabras. Ej. «El botón verde debería ser más grande».', value: S.draft.text });
      const info = [S.draft.pin ? '1 pin' : null, S.draft.strokes.length ? S.draft.strokes.length + (S.draft.strokes.length === 1 ? ' trazo' : ' trazos') : null].filter(Boolean).join(' y ');
      b.append(el('h2', { text: 'Tu propuesta' }),
        info ? el('p', { class: 'muted small', text: 'Va con ' + info + ' sobre la maqueta.' }) : el('p', { class: 'muted small', text: 'Sin marcas. Puedes agregar pin o trazos antes de guardar.' }),
        tipoChips(), text,
        el('div', { class: 'row end' },
          C.hasDraft() ? el('button', { class: 'btn ghost', text: 'Descartar', on: { click: () => { C.reset(); close(); } } }) : null,
          el('button', { class: 'btn primary', text: 'Guardar', on: { click: (ev) => C.saveDraft(text.value.trim(), ev.currentTarget, close) } })));
      text.addEventListener('input', () => { S.draft.text = text.value; });
    });
  };

  C.guide = () => {
    sheet((b, close) => {
      const step = (n, t, p) => el('div', { class: 'guide-step' }, el('span', { class: 'n', text: n }), el('div', {}, el('div', { class: 't', text: t }), el('p', { class: 'muted', text: p })));
      b.append(el('h2', { text: 'Así propones un cambio' }),
        step('1', 'Comenta o dibuja', 'Toca «Comentar aquí» y mantén el dedo sobre la maqueta: el pin se ve arriba de tu dedo. Suelta donde quieras comentar. O usa «Dibujar» para rodear lo que cambiarías.'),
        step('2', 'Cuéntanos el cambio', 'Abajo aparece una caja para escribir qué cambiarías en ese punto. Mantén presionado el pin para moverlo.'),
        step('3', 'Guarda', 'Toca un pin o el botón «propuestas» para leerlas una por una. Desde ahí puedes responder, y editar o borrar la tuya.'),
        el('p', { class: 'muted small', text: 'Para pasar a otra maqueta, con «Mover» elegido desliza la maqueta a los lados; con otra herramienta, desliza sobre los controles. Dos dedos la acercan y la mueven siempre. Doble toque con «Mover»: acerca o ve toda. El botón de la esquina la muestra a pantalla completa, como en la app. Puedes volver a ver esta guía con el botón «?» de arriba.' }),
        el('button', { class: 'btn primary block', text: 'Entendido', on: { click: close } }));
    });
  };
}
