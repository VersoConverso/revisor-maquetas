// Proponer algo nuevo que todavía no tiene maqueta: una función nueva o una maqueta que falta
import { el, clear, toast, toastUndo, sheet } from './util.js';
import { createIdea, updateNote, deleteNote } from './store.js';
import { TIPOS_NUEVO } from './config.js';

// n = idea a editar; sin n, crea una nueva
export function ideaSheet(n) {
  const d = { tipo: n?.tipo || 'funcion' };
  sheet((b, close) => {
    const tipo = el('div', { class: 'chips' });
    const title = el('input', { class: 'field', maxLength: 120, value: n?.title || '', 'aria-label': 'Título' });
    const text = el('textarea', { class: 'field', rows: 5, maxLength: 2000, value: n?.text || '', 'aria-label': 'Descripción' });
    const rel = el('input', { class: 'field', maxLength: 200, value: n?.rel || '', placeholder: 'Por ejemplo: L2, E1', 'aria-label': 'Maquetas relacionadas' });
    const ph = () => {
      const falta = d.tipo === 'falta';
      title.placeholder = falta ? 'Qué pantalla falta. Por ejemplo: «Ajustes de avisos»' : 'La idea en pocas palabras. Por ejemplo: «Compartir como imagen»';
      text.placeholder = falta ? 'Qué debería mostrar esa pantalla y desde dónde se abre.' : 'Qué haría y por qué ayudaría.';
    };
    const drawTipo = () => clear(tipo).append(...Object.entries(TIPOS_NUEVO).map(([k, l]) => el('button', { type: 'button', class: 'chip' + (d.tipo === k ? ' on' : ''), text: l,
      on: { click: () => { d.tipo = k; drawTipo(); ph(); } } })));
    drawTipo(); ph();
    const lab = (t, f) => el('label', { class: 'stack tight' }, el('span', { class: 'small strong', text: t }), f);
    b.append(el('h2', { text: n ? 'Editar idea' : 'Proponer algo nuevo' }),
      el('p', { class: 'muted small', text: 'Para lo que todavía no tiene maqueta: una función nueva o una pantalla que falta.' }),
      tipo, lab('Título', title), lab('Descripción', text), lab('Maquetas relacionadas (opcional)', rel),
      el('div', { class: 'row end' },
        el('button', { class: 'btn ghost', text: 'Cancelar', on: { click: () => close() } }),
        el('button', { class: 'btn primary', text: 'Guardar', on: { click: async (ev) => {
          const data = { tipo: d.tipo, title: title.value.trim(), text: text.value.trim(), rel: rel.value.trim() };
          if (!data.title) { toast('Ponle un título.'); title.focus(); return; }
          ev.target.disabled = true;
          try {
            if (n) {
              await updateNote(n.id, data); close();
              toastUndo('Cambios guardados', () => updateNote(n.id, { tipo: n.tipo, title: n.title, text: n.text || '', rel: n.rel || '' }));
            } else {
              const id = await createIdea(data); close();
              toastUndo('Idea guardada', () => deleteNote(id));
            }
          } catch (e) { console.error(e); toast('No se pudo guardar. Revisa tu conexión.', 'err'); ev.target.disabled = false; }
        } } })));
    setTimeout(() => title.focus(), 50);
  });
}
