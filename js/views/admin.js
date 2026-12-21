import { el, icon, clear, toast, toastUndo, sheet, confirmSheet, promptSheet, copyText, download, makeZip, randomToken, fmtDate } from '../util.js';
import { F, db, dref, col, me, getAllDocs } from '../fb.js';
import { go } from '../app.js';
import { store } from '../store.js';
import { avisar } from '../avisos.js';
import { noteCard } from '../notecard.js';
import { ESTADOS } from '../config.js';
import { buildPrompt, approvedWithReplies, renderAnnotated, imageName } from '../prompt.js';

// ---------- Revisar ----------
export function revisar(body, st) {
  st.rv = st.rv || 'propuesto';
  const count = (k) => store.notes.filter((n) => n.status === k).length;
  const chips = el('div', { class: 'chips' }); const list = el('div', { class: 'stack' });
  const KS = [['propuesto', 'Por revisar'], ['aprobado', 'Aprobadas'], ['detalle', 'Falta detalle'], ['descartado', 'Descartadas'], ['hecho', 'Hechas'], ['todas', 'Todas']];
  clear(chips).append(...KS.map(([k, l]) => el('button', { class: 'chip' + (st.rv === k ? ' on' : ''), text: l + (k === 'todas' ? '' : ' (' + count(k) + ')'),
    on: { click: () => { st.rv = k; revisar(clear(body), st); } } })));
  const order = new Map(store.screens.map((s, i) => [s.id, i]));
  const ns = store.notes.filter((n) => st.rv === 'todas' || n.status === st.rv).sort((a, b) => (order.get(a.sid) ?? 1e9) - (order.get(b.sid) ?? 1e9)); // las ideas nuevas (sin maqueta) al final
  if (!ns.length) list.append(el('div', { class: 'empty' }, icon('check', 28), el('p', { text: st.rv === 'propuesto' ? '¡Todo revisado! No hay propuestas esperando.' : 'No hay propuestas en este estado.' })));
  else list.append(...ns.map((n) => noteCard(n, { showScreen: true })));
  body.append(el('p', { class: 'muted', text: 'Aprueba lo que quieres que entre en el mensaje para Claude. Lo descartado o sin revisar no se incluye.' }), chips, list,
    count('aprobado') ? el('div', { class: 'row end' }, el('button', { class: 'btn primary', text: 'Armar mensaje con ' + count('aprobado') + ' aprobadas', on: { click: () => { sessionStorage.setItem('tab:' + store.rid, 'prompt'); go('#/r/' + store.rid + '?t=prompt');} } })) : null);
}

// ---------- Mensaje para Claude ----------
export async function promptTab(body) {
  const proj = await F.getDoc(dref('projects', store.review.projectId)).catch(() => null);
  let header = proj?.exists() ? proj.data().promptHeader || '' : '';
  const notes = await approvedWithReplies();
  const head = el('textarea', { class: 'field', rows: 4, maxLength: 4000, value: header, placeholder: 'Criterios de diseño y reglas que Claude debe seguir siempre en este proyecto.' });
  const out = el('textarea', { class: 'field promptbox', readOnly: true, 'aria-label': 'Mensaje para Claude' });
  const upd = () => { out.value = buildPrompt({ header: head.value, notes }); };
  head.addEventListener('input', upd); upd();
  const total = store.notes.length;
  body.append(
    el('p', { class: 'muted', text: notes.length ? (notes.length === 1 ? '1 propuesta aprobada' : notes.length + ' propuestas aprobadas') + ' de ' + total + '. Copia el mensaje, pégalo en Claude y adjunta las capturas anotadas.' : 'Aún no hay propuestas aprobadas. Apruébalas en la pestaña «Revisar».' }),
    el('label', { class: 'label', text: 'Instrucciones base (van al inicio)' }), head,
    el('div', { class: 'row' }, el('button', { class: 'btn ghost sm', text: 'Guardar como base del proyecto', on: { click: async () => { await F.updateDoc(dref('projects', store.review.projectId), { promptHeader: head.value }).then(() => toast('Guardado'), () => toast('No se pudo guardar.', 'err')); } } })),
    el('label', { class: 'label', text: 'Mensaje' }), out,
    el('div', { class: 'row' },
      el('button', { class: 'btn primary', disabled: !notes.length, on: { click: async () => toast((await copyText(out.value)) ? 'Mensaje copiado' : 'No se pudo copiar', 'ok') } }, icon('copy', 18), 'Copiar mensaje'),
      el('button', { class: 'btn ghost', disabled: !notes.length, on: { click: () => download('cambios_aprobados.md', out.value, 'text/markdown') } }, icon('download', 18), 'Bajar .md'),
      el('button', { class: 'btn ghost', disabled: !notes.length, on: { click: async (e) => {
        const btn = e.currentTarget; btn.disabled = true; toast('Armando capturas…');
        try {
          const files = [{ name: 'mensaje.md', data: out.value }]; const bySid = new Map();
          notes.forEach((n) => { if (n.pin || (n.strokes && n.strokes !== '[]')) { if (!bySid.has(n.sid)) bySid.set(n.sid, []); bySid.get(n.sid).push(n); } });
          for (const [sid, ns] of bySid) { const sc = store.screens.find((s) => s.id === sid); const b = sc && (await renderAnnotated(sc, ns)); if (b) files.push({ name: imageName(sc.code), data: b }); }
          download('capturas_anotadas.zip', await makeZip(files), 'application/zip'); toast('Listo: ' + (files.length - 1) + (files.length === 2 ? ' captura' : ' capturas'));
        } catch (err) { console.error(err); toast('No se pudieron armar las capturas.', 'err'); }
        btn.disabled = false; } } }, icon('download', 18), 'Bajar capturas (.zip)')),
    notes.length ? el('div', { class: 'note' }, el('p', { class: 'strong', text: '¿Claude ya aplicó los cambios?' }),
      el('button', { class: 'btn ghost', text: 'Marcar las aprobadas como hechas', on: { click: async () => {
        if (!(await confirmSheet({ title: '¿Marcar ' + notes.length + ' como hechas?', text: 'Dejarán de aparecer en el mensaje.', ok: 'Marcar' }))) return;
        const rid = store.rid; const ids = notes.map((n) => n.id);
        const b = F.writeBatch(db); ids.forEach((id) => b.update(dref('reviews', rid, 'notes', id), { status: 'hecho' })); await b.commit();
        toastUndo('Marcadas como hechas', async () => { const u = F.writeBatch(db); ids.forEach((id) => u.update(dref('reviews', rid, 'notes', id), { status: 'aprobado' })); await u.commit(); }); } } })) : null);
}

// ---------- Ajustes ----------
export async function ajustes(body, rid) {
  const rv = store.review;
  // La clave del enlace vive aparte (reviews/{rid}/secret/share), solo para administración.
  // Si la revisión es de antes y la tenía dentro, se pasa a su lugar y se borra de la revisión.
  const secRef = dref('reviews', rid, 'secret', 'share');
  const sec = await F.getDoc(secRef);
  let token = sec.exists() ? sec.data().token : (rv.shareToken || randomToken());
  if (!sec.exists()) await F.setDoc(secRef, { token });
  if (rv.shareToken) await F.updateDoc(dref('reviews', rid), { shareToken: F.deleteField() }).catch(() => {});
  const link = () => location.origin + location.pathname + '#/unirse/' + rid + '/' + token;
  const sw = (label, hint, checked, fn) => el('label', { class: 'switch' }, el('span', {}, el('div', { class: 'strong', text: label }), el('div', { class: 'muted small', text: hint })),
    el('input', { type: 'checkbox', checked, on: { change: (e) => fn(e.target.checked) } }));
  const members = el('div', { class: 'list' });
  body.append(
    el('h2', { text: 'Invitar con un enlace', style: 'margin-top:0' }),
    el('div', { class: 'card stack' },
      el('p', { class: 'muted small', text: 'Quien tenga el enlace puede ver las maquetas y proponer cambios entrando con su cuenta de Google (no necesita cuenta de Claude).' }),
      el('input', { class: 'field', readOnly: true, value: link(), 'aria-label': 'Enlace de la revisión', on: { focus: (e) => e.target.select() } }),
      el('div', { class: 'row' },
        el('button', { class: 'btn primary', on: { click: async () => toast((await copyText(link())) ? 'Enlace copiado' : 'No se pudo copiar') } }, icon('copy', 18), 'Copiar enlace'),
        navigator.share ? el('button', { class: 'btn ghost', on: { click: () => navigator.share({ title: 'Revisión: ' + rv.name, text: 'Te invito a revisar las maquetas de ' + rv.projectName, url: link() }).catch(() => {}) } }, icon('share', 18), 'Compartir') : null),
      el('button', { class: 'btn ghost', on: { click: () => avisarRevision(rv, rid, token) } }, icon('bell', 18), 'Avisar a quienes participaron antes'),
      sw('Enlace activo', 'Si lo apagas, nadie nuevo puede entrar.', rv.shareEnabled, (v) => F.updateDoc(dref('reviews', rid), { shareEnabled: v })),
      el('button', { class: 'link', text: 'Cambiar el enlace (el anterior deja de servir)', on: { click: async () => {
        if (await confirmSheet({ title: '¿Cambiar el enlace?', text: 'Quienes ya entraron conservan su acceso; si quieres, quítalo abajo, en «Quién entró». Los demás necesitarán el nuevo.', ok: 'Cambiar' })) { await F.setDoc(secRef, { token: randomToken() }); location.reload(); } } } })),
    el('h2', { text: 'Revisión' }),
    el('div', { class: 'card stack' },
      sw('Cerrada (solo lectura)', 'Nadie puede proponer, votar ni responder.', !!rv.locked, (v) => F.updateDoc(dref('reviews', rid), { locked: v })),
      el('div', { class: 'row' },
        el('a', { class: 'btn ghost', href: '#/r/' + rid + '/importar' }, icon('upload', 18), 'Cargar o actualizar maquetas'),
        el('button', { class: 'btn ghost', on: { click: async () => { const n = await promptSheet({ title: 'Nombre de la revisión', value: rv.name }); if (n) { await F.updateDoc(dref('reviews', rid), { name: n }); location.reload(); } } } }, icon('pencil', 18), 'Cambiar nombre'),
        el('button', { class: 'btn ghost', on: { click: async () => {
          const ch = store.screens.filter((s) => s.changed); if (!ch.length) { toast('No hay marcas «Cambió»'); return; }
          const b = F.writeBatch(db); ch.forEach((s) => b.update(dref('reviews', rid, 'screens', s.id), { changed: false })); await b.commit(); toast('Marcas quitadas'); } } }, 'Quitar marcas «Cambió»'))),
    el('h2', { text: 'Quién entró' }), members,
    el('h2', { text: 'Zona delicada' }),
    el('div', { class: 'card' }, el('button', { class: 'btn danger', on: { click: () => deleteReview(rid) } }, icon('trash', 18), 'Eliminar esta revisión')));
  const ms = await getAllDocs(col('reviews', rid, 'members')).catch(() => []);
  const per = (id) => store.notes.filter((n) => n.uid === id).length;
  members.append(...(ms.length ? ms.map((m) => el('div', { class: 'row-card' }, el('div', { class: 'grow' }, el('div', { class: 'strong', text: m.name }),
    el('div', { class: 'muted small', text: (m.anon ? 'Con enlace' : 'Con cuenta') + ' · ' + per(m.id) + ' propuestas · ' + fmtDate(m.joinedAt) })),
    el('button', { class: 'iconbtn', 'aria-label': 'Quitar acceso', on: { click: async () => { if (await confirmSheet({ title: '¿Quitar el acceso a ' + m.name + '?', ok: 'Quitar', danger: true })) { await F.deleteDoc(dref('reviews', rid, 'members', m.id)); location.reload(); } } } }, icon('trash')))) : [el('p', { class: 'muted', text: 'Nadie ha entrado con el enlace todavía.' })]));
}

async function deleteReview(rid) {
  const n = await promptSheet({ title: 'Eliminar «' + store.review.name + '»', label: 'Escribe el nombre para confirmar', hint: 'Se borran las maquetas, propuestas y accesos. No se puede deshacer.', ok: 'Eliminar' });
  if (n !== store.review.name) { if (n != null) toast('El nombre no coincide.', 'err'); return; }
  const wipe = async (c) => { const ds = await F.getDocs(c); for (let i = 0; i < ds.docs.length; i += 400) { const b = F.writeBatch(db); ds.docs.slice(i, i + 400).forEach((d) => b.delete(d.ref)); await b.commit(); } return ds.docs; };
  try {
    for (const nn of store.notes) await wipe(col('reviews', rid, 'notes', nn.id, 'replies'));
    for (const c of ['notes', 'screens', 'shots', 'hashes', 'members', 'secret']) await wipe(col('reviews', rid, c));
    await F.deleteDoc(dref('reviews', rid)); toast('Revisión eliminada'); go('#/'); location.reload();
  } catch (e) { console.error(e); toast('No se pudo borrar todo. Intenta de nuevo.', 'err'); }
}

// Avisa (campana) a quienes entraron a otras revisiones del mismo proyecto, con el enlace para unirse a esta.
async function avisarRevision(rv, rid, token) {
  try {
    const revs = (await getAllDocs(F.query(col('reviews'), F.where('projectId', '==', rv.projectId)))).filter((r) => r.id !== rid);
    const ya = new Set((await getAllDocs(col('reviews', rid, 'members')).catch(() => [])).map((m) => m.id));
    const ids = new Set();
    for (const r of revs) for (const m of await getAllDocs(col('reviews', r.id, 'members')).catch(() => [])) if (!ya.has(m.id) && m.id !== me().uid) ids.add(m.id);
    if (!ids.size) { toast(revs.length ? 'Todas las personas de las otras revisiones ya están en esta.' : 'Este proyecto no tiene otras revisiones.'); return; }
    if (!rv.shareEnabled) { toast('Primero activa el enlace.'); return; }
    if (!(await confirmSheet({ title: '¿Avisar a ' + ids.size + (ids.size === 1 ? ' persona?' : ' personas?'), text: 'Les llega un aviso en la campana con el enlace para entrar a «' + rv.name + '».', ok: 'Avisar' }))) return;
    const r = await Promise.all([...ids].map((id) => avisar(id, { t: 'revision', rid, rname: [rv.projectName, rv.name].filter(Boolean).join(' · '), byName: me().name, link: '#/unirse/' + rid + '/' + token })));
    const ok = r.filter(Boolean).length;
    toast(ok === ids.size ? 'Aviso enviado' : `Aviso enviado a ${ok} de ${ids.size}`);
  } catch (e) { console.error(e); toast('No se pudo avisar.', 'err'); }
}
