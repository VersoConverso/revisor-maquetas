// Menú de administración de una maqueta (se descarga solo cuando se abre)
import { el, icon, clear, toast, sheet, confirmSheet } from '../../util.js';
import { F, db, dref, col, getAllDocs } from '../../fb.js';
import { go } from '../../app.js';
import { store, notesOf } from '../../store.js';

export function adminMenu(C, sc) {
  const { rid } = C;
  const item = (ic, label, fn, danger) => el('button', { class: 'menu-item' + (danger ? ' danger' : ''), on: { click: fn } }, icon(ic), label);
  sheet((b, close) => {
    b.append(el('h2', { text: sc.code + ' · ' + sc.title }),
      item('columns', 'Comparar con otra versión', async () => { close(); compare(sc); }),
      sc.changed ? item('check', 'Quitar la marca «Cambió»', async () => { close(); await F.updateDoc(dref('reviews', rid, 'screens', sc.id), { changed: false }); toast('Listo'); }) : null,
      item('upload', 'Reemplazar la imagen', async () => { close(); replaceImage(sc); }),
      item('trash', 'Borrar esta maqueta', async () => {
        close(); if (!(await confirmSheet({ title: '¿Borrar la maqueta ' + sc.code + '?', text: 'También se borrarán sus propuestas.', ok: 'Borrar', danger: true }))) return;
        const batch = F.writeBatch(db);
        batch.delete(dref('reviews', rid, 'screens', sc.id)); batch.delete(dref('reviews', rid, 'shots', sc.id)); batch.delete(dref('reviews', rid, 'hashes', sc.id));
        notesOf(sc.id).forEach((n) => batch.delete(dref('reviews', rid, 'notes', n.id)));
        await batch.commit(); go('#/r/' + rid); }, true));
  });
  async function compare(sc) {
    const revs = (await getAllDocs(F.query(col('reviews'), F.where('projectId', '==', store.review.projectId)))).filter((r) => r.id !== rid);
    sheet((b) => {
      b.append(el('h2', { text: 'Comparar ' + sc.code }));
      if (!revs.length) { b.append(el('p', { class: 'muted', text: 'Este proyecto no tiene otras revisiones para comparar.' })); return; }
      const out = el('div', { class: 'compare' });
      b.append(el('p', { class: 'muted', text: 'Elige la versión con la que quieres compararla.' }), el('div', { class: 'chips' }, revs.map((r) => el('button', { class: 'chip', text: r.name, on: { click: async () => {
        clear(out); const d = await F.getDoc(dref('reviews', r.id, 'shots', sc.id)).catch(() => null);
        out.append(el('div', {}, el('p', { class: 'small strong', text: r.name }), d?.exists() ? el('img', { src: d.data().img, alt: 'Versión ' + r.name }) : el('p', { class: 'muted small', text: 'No tiene una maqueta con ese código.' })),
          el('div', {}, el('p', { class: 'small strong', text: store.review.name }), C.shot ? el('img', { src: C.shot, alt: 'Esta versión' }) : null)); } } }))), out);
    });
  }
  function replaceImage(sc) {
    const inp = el('input', { type: 'file', accept: 'image/*' });
    inp.addEventListener('change', async () => {
      const f = inp.files[0]; if (!f) return;
      try {
        const { processImageFile, saveScreenImage } = await import('../../importer.js');
        const r = await processImageFile(f); await saveScreenImage(rid, sc, r); toast('Imagen actualizada'); location.reload();
      } catch (e) { console.error(e); toast('No se pudo cambiar la imagen.', 'err'); }
    });
    inp.click();
  }
}
