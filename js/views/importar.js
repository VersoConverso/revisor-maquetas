import { el, icon, clear, toast, sheet } from '../util.js';
import { me, F, db, dref } from '../fb.js';
import { route, go, topbar } from '../app.js';
import { store, openReview } from '../store.js';
import { CODE_RE, readPdf, processCanvas, processImageFile, parseFileName, compareTo, commitRows, loadHashes } from '../importer.js';
import { track } from '../fb.js';

route('/r/:rid/importar', async (app, rid) => {
  const u = me(); if (!u?.admin) { go('#/r/' + rid); return; }
  await openReview(rid);
  app.append(topbar({ title: 'Cargar maquetas', sub: store.review.name, back: '#/r/' + rid + '?t=ajustes' }));
  const page = el('div', { class: 'page' }); app.append(page);
  let hashes = new Map();
  loadHashes(rid).then((m) => { hashes = m; }).catch(() => {});
  const rows = []; // {code,title,section,canvas,url,thumb,hash,w,h,status,include}
  const prog = el('div', { class: 'prog', hidden: true }, el('i')); const msg = el('p', { class: 'muted' });
  const list = el('div', { class: 'stack' }); const go2 = el('button', { class: 'btn primary block', text: 'Subir', hidden: true });
  const file = el('input', { type: 'file', accept: '.pdf,application/pdf,image/*', multiple: true, class: 'sr-only', id: 'files' });
  const setProg = (a, b) => { prog.hidden = false; prog.firstChild.style.width = Math.round((a / b) * 100) + '%'; };

  page.append(
    el('div', { class: 'card stack' },
      el('p', { class: 'strong', text: 'Elige un PDF o varias imágenes' }),
      el('p', { class: 'muted small', text: 'PDF: cada página trae arriba, como texto, el código (L3) y el título; abajo, la maqueta. Imágenes: nómbralas con el código, por ejemplo «L3 Lectura.png».' }),
      el('label', { class: 'btn primary', for: 'files' }, icon('upload', 18), 'Elegir archivos'), file, msg, prog),
    el('div', { class: 'note' }, el('p', { class: 'small', text: 'Si el código ya existe en esta revisión, la maqueta se actualiza y queda marcada como «Cambió» solo si la imagen es distinta. Las propuestas ya hechas se conservan.' })),
    list, go2);

  file.addEventListener('change', async () => {
    rows.length = 0; clear(list); go2.hidden = true; msg.textContent = 'Leyendo…';
    try {
      for (const f of file.files) {
        if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) {
          const items = await readPdf(f, (p, n) => { msg.textContent = 'Leyendo página ' + p + ' de ' + n + '…'; setProg(p, n); });
          for (const it of items) rows.push({ ...it, src: f.name });
        } else {
          const r = parseFileName(f.name); const p = await processImageFile(f); rows.push({ ...r, section: '', canvas: p.canvas, src: f.name });
        }
      }
      hashes = await loadHashes(rid).catch(() => hashes);
      msg.textContent = 'Preparando imágenes…';
      for (let i = 0; i < rows.length; i++) { setProg(i, rows.length); Object.assign(rows[i], await processCanvas(rows[i].canvas)); delete rows[i].canvas; const ex = store.screens.find((s) => s.code === rows[i].code); rows[i].status = compareTo(ex, rows[i].hash, hashes); rows[i].include = rows[i].status !== 'igual'; }
      prog.hidden = true; msg.textContent = rows.length + ' maquetas encontradas. Revisa los códigos y los títulos.'; draw();
    } catch (e) { console.error(e); msg.textContent = 'No pude leer los archivos: ' + (e.message || 'error'); prog.hidden = true; }
  });

  function problems() {
    const seen = new Set(); const bad = [];
    for (const r of rows) { if (!r.include) continue; if (!CODE_RE.test(r.code)) bad.push(r); else if (seen.has(r.code)) bad.push(r); seen.add(r.code); }
    return bad;
  }
  function draw() {
    clear(list);
    for (const r of rows) {
      const code = el('input', { class: 'field', value: r.code, placeholder: 'L3', maxLength: 6, 'aria-label': 'Código', on: { input: (e) => { r.code = e.target.value.trim().toUpperCase(); const ex = store.screens.find((s) => s.code === r.code); r.status = compareTo(ex, r.hash, hashes); refresh(); } } });
      const title = el('input', { class: 'field', value: r.title, placeholder: 'Título', maxLength: 100, 'aria-label': 'Título', on: { input: (e) => { r.title = e.target.value; } } });
      const sec = el('input', { class: 'field', value: r.section, placeholder: 'Sección (opcional)', maxLength: 60, 'aria-label': 'Sección', on: { input: (e) => { r.section = e.target.value; } } });
      const inc = el('input', { type: 'checkbox', checked: r.include, 'aria-label': 'Subir', on: { change: (e) => { r.include = e.target.checked; refresh(); } } });
      const st = el('span', { class: 'pill ' + (r.status === 'igual' ? 'descartado' : 'aprobado'), text: r.status === 'nueva' ? 'Nueva' : r.status === 'cambiada' ? 'Cambió' : 'Igual' });
      r.stEl = st;
      list.append(el('div', { class: 'imp-row' }, el('img', { src: r.thumb, alt: '' }), el('div', { class: 'stack' },
        el('div', { class: 'row between' }, el('label', { class: 'row' }, inc, ' Subir'), st), code, title, sec,
        r.opens ? el('p', { class: 'muted small', text: 'Se abre: ' + r.opens }) : null, r.source ? el('p', { class: 'muted small', text: 'Origen: ' + r.source }) : null)));
    }
    refresh();
  }
  function refresh() {
    for (const r of rows) if (r.stEl) { r.stEl.textContent = r.status === 'nueva' ? 'Nueva' : r.status === 'cambiada' ? 'Cambió' : 'Igual'; r.stEl.className = 'pill ' + (r.status === 'igual' ? 'descartado' : 'aprobado'); }
    const n = rows.filter((r) => r.include).length; const bad = problems();
    go2.hidden = !rows.length; go2.textContent = bad.length ? 'Corrige los códigos marcados (' + bad.length + ')' : 'Subir ' + n + (n === 1 ? ' maqueta' : ' maquetas'); go2.disabled = !n || !!bad.length;
  }
  // Propuestas aprobadas de maquetas que acaban de cambiar: ¿ya quedaron hechas?
  function askDone(sel) {
    const sids = new Set(sel.filter((r) => r.status === 'cambiada').map((r) => store.screens.find((s) => s.code === r.code)?.id).filter(Boolean));
    const ns = store.notes.filter((n) => n.status === 'aprobado' && sids.has(n.sid));
    if (!ns.length) return Promise.resolve();
    return new Promise((resolve) => {
      const picked = new Set(ns.map((n) => n.id));
      sheet((b, close) => {
        b.append(el('h2', { text: ns.length === 1 ? 'Hay 1 propuesta aprobada en una maqueta que cambió' : 'Hay ' + ns.length + ' propuestas aprobadas en maquetas que cambiaron' }),
          el('p', { class: 'muted', text: 'Si ya las aplicaste en la nueva versión, márcalas como hechas para que no vuelvan a salir en el mensaje para Claude.' }),
          el('div', { class: 'stack' }, ...ns.map((n) => el('label', { class: 'row' },
            el('input', { type: 'checkbox', checked: true, on: { change: (e) => { e.target.checked ? picked.add(n.id) : picked.delete(n.id); } } }),
            el('span', { class: 'small', text: n.code + ' · ' + (n.text || '(solo marcas)').slice(0, 90) })))),
          el('div', { class: 'row end' },
            el('button', { class: 'btn ghost', text: 'Dejarlas aprobadas', on: { click: () => close() } }),
            el('button', { class: 'btn primary', text: 'Marcar como hechas', on: { click: async () => {
              try { const bt = F.writeBatch(db); picked.forEach((id) => bt.update(dref('reviews', rid, 'notes', id), { status: 'hecho' })); await bt.commit(); toast('Listo'); } catch { toast('No se pudo marcar.', 'err'); }
              close(); } } })));
      }, { onClose: resolve });
    });
  }
  go2.addEventListener('click', async () => {
    go2.disabled = true; prog.hidden = false;
    try {
      const sel = rows.filter((r) => r.include);
      const res = await commitRows(rid, sel, store.screens, (a, b) => { setProg(a, b); msg.textContent = 'Subiendo ' + a + ' de ' + b + '…'; });
      track('import_screens', { n: sel.length });
      toast(res.nuevas + ' nuevas, ' + res.cambiadas + ' actualizadas');
      await askDone(sel);
      go('#/r/' + rid);
    } catch (e) { console.error(e); msg.textContent = 'Falló la subida: ' + (e.message || 'error') + '. Puedes volver a intentar; lo ya subido se conserva.'; go2.disabled = false; }
  });
});
