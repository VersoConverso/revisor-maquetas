// Proponer algo nuevo que todavía no tiene maqueta: una función nueva o una maqueta que falta
import { el, icon, clear, toast, toastUndo, sheet } from './util.js';
import { store, createIdea, updateNote, deleteNote, getShot } from './store.js';
import { TIPOS_NUEVO } from './config.js';

// n = idea a editar; sin n, crea una nueva
export function ideaSheet(n) {
  const d = { tipo: n?.tipo || 'funcion' };
  sheet((b, close) => {
    const tipo = el('div', { class: 'chips' });
    const title = el('input', { class: 'field', maxLength: 120, value: n?.title || '', 'aria-label': 'Título' });
    const text = el('textarea', { class: 'field', rows: 5, maxLength: 2000, value: n?.text || '', 'aria-label': 'Descripción' });
    // Maquetas relacionadas: se eligen viéndolas (selector con imágenes); se guardan como «L2, E1»
    let sel = (n?.rel || '').split(/[,\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean);
    const rel = el('div', { class: 'relbox' });
    const drawRel = () => clear(rel).append(...sel.map((c) => el('span', { class: 'chip on relchip' }, c,
      el('button', { type: 'button', class: 'chip-x', 'aria-label': 'Quitar ' + c, on: { click: () => { sel = sel.filter((x) => x !== c); drawRel(); } } }, icon('x', 14)))),
      el('button', { type: 'button', class: 'btn ghost sm', on: { click: () => pickScreens(sel, (list) => { sel = list; drawRel(); }) } }, icon('plus', 16), sel.length ? 'Cambiar' : 'Elegir maquetas'));
    drawRel();
    const ph = () => {
      const falta = d.tipo === 'falta';
      title.placeholder = falta ? 'Ej. «Ajustes de avisos»' : 'Ej. «Compartir como imagen»';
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
          const data = { tipo: d.tipo, title: title.value.trim(), text: text.value.trim(), rel: sel.join(', ').slice(0, 200) };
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

// Selector de maquetas con imágenes: tocar elige o quita; el ojo la abre en grande. «Agregar» devuelve los códigos.
function pickScreens(current, done) {
  const chosen = new Set(current);
  sheet((b, close) => {
    const q = el('input', { class: 'field', type: 'search', placeholder: 'Buscar por código o título', 'aria-label': 'Buscar maqueta' });
    const grid = el('div', { class: 'pick-grid' });
    const add = el('button', { class: 'btn primary', on: { click: () => { done(store.screens.map((s) => s.code).filter((c) => chosen.has(c)).concat([...chosen].filter((c) => !store.screens.some((s) => s.code === c)))); close(); } } });
    const paintAdd = () => { add.textContent = chosen.size ? 'Agregar (' + chosen.size + ')' : 'Sin maquetas'; };
    const toggle = (c) => { if (chosen.has(c)) chosen.delete(c); else chosen.add(c); paint(); };
    const paint = () => {
      const t = q.value.trim().toLowerCase();
      const list = store.screens.filter((s) => !t || s.code.toLowerCase().includes(t) || (s.title || '').toLowerCase().includes(t));
      clear(grid).append(...list.map((s) => {
        const on = chosen.has(s.code);
        const th = el('div', { class: 'thumb' }); if (s.thumb) th.style.backgroundImage = 'url(' + s.thumb + ')';
        return el('div', { class: 'pick' + (on ? ' on' : '') },
          el('button', { type: 'button', class: 'pick-main', 'aria-pressed': on, 'aria-label': (on ? 'Quitar ' : 'Elegir ') + s.code, on: { click: () => toggle(s.code) } },
            th, el('span', { class: 'meta' }, el('span', { class: 'code', text: s.code }), el('span', { class: 'ttl', text: s.title || '' })),
            el('span', { class: 'pick-check', 'aria-hidden': 'true' }, icon('check', 16))),
          el('button', { type: 'button', class: 'pick-eye', 'aria-label': 'Ver ' + s.code + ' en grande', on: { click: () => bigView(s, chosen, () => paint()) } }, icon('eye', 18)));
      }));
      if (!list.length) grid.append(el('p', { class: 'muted', text: 'No hay maquetas con esa búsqueda.' }));
      paintAdd();
    };
    q.addEventListener('input', paint);
    b.append(el('h2', { text: 'Maquetas relacionadas' }), el('p', { class: 'muted small', text: 'Toca para elegir o quitar. El ojo la abre en grande.' }), q, grid,
      el('div', { class: 'pick-foot row end' }, el('button', { class: 'btn ghost', text: 'Cancelar', on: { click: () => close() } }), add));
    paint();
  });
}
// Maqueta en grande, con botón para elegirla o quitarla
async function bigView(s, chosen, after) {
  const img = el('img', { alt: 'Maqueta ' + s.code });
  const btn = el('button', { class: 'btn primary' });
  const paintBtn = () => { btn.textContent = chosen.has(s.code) ? 'Quitar' : 'Elegir'; };
  const shut = () => { box.remove(); document.removeEventListener('keydown', esc, true); after(); };
  const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } };
  btn.addEventListener('click', () => { if (chosen.has(s.code)) chosen.delete(s.code); else chosen.add(s.code); paintBtn(); });
  const box = el('div', { class: 'bigview', role: 'dialog', 'aria-modal': 'true', 'aria-label': s.code + ' · ' + s.title },
    el('div', { class: 'bigview-bar' }, el('button', { class: 'iconbtn', 'aria-label': 'Cerrar', on: { click: shut } }, icon('back')),
      el('div', { class: 'grow strong', text: s.code + ' · ' + (s.title || '') }), btn),
    el('div', { class: 'bigview-img' }, img));
  paintBtn(); document.addEventListener('keydown', esc, true); document.body.append(box);
  const src = await getShot(s.id).catch(() => null); if (src) img.src = src; else if (s.thumb) img.src = s.thumb;
}
