import { el, icon, toast, confirmSheet, promptSheet, fmtDate, clear, linkCodes } from './util.js';
import { F, me, getAllDocs } from './fb.js';
import { store, pinNumber, score, setStatusUndoable, deleteNoteUndoable, vote, addReply, repliesRef, isLocked, screenById, isIdea } from './store.js';
import { ESTADOS, tipoLabel } from './config.js';
import { ideaSheet } from './ideas.js';

export function hasMarks(n) { try { return JSON.parse(n.strokes || '[]').length > 0; } catch { return false; } }

// Tarjeta de una propuesta. opts: {showScreen, selected, onSelect, onEdit}
export function noteCard(n, opts = {}) {
  const u = me(); const mine = u && n.uid === u.uid; const locked = isLocked();
  const idea = isIdea(n); const s = idea ? null : screenById(n.sid); const pn = n.pin ? pinNumber(n) : 0;
  const changedSince = s && (s.rev || 1) > (n.rev || 1);
  const card = el('article', { class: 'nitem' + (opts.selected ? ' sel' : ''), 'data-id': n.id });
  card.append(el('div', { class: 'nhead' },
    pn ? el('span', { class: 'pinno', text: pn }) : null,
    idea ? el('span', { class: 'idea-tag' }, icon('plus', 14), 'Idea nueva') : opts.showScreen ? el('a', { class: 'strong', href: '#/r/' + store.rid + '/s/' + n.sid + '?n=' + n.id, text: n.code + (s ? ' · ' + s.title : '') }) : null,
    el('span', { class: 'strong', text: tipoLabel(n.tipo) }),
    el('span', { text: '· ' + n.authorName }),
    el('span', { text: fmtDate(n.createdAt) }),
    el('span', { class: 'pill ' + n.status, text: ESTADOS[n.status] || n.status })));
  if (idea && n.title) card.append(el('div', { class: 'ntitle', text: n.title }));
  if (n.text) card.append(el('div', { class: 'ntext', text: n.text }));
  if (idea && n.rel) card.append(el('div', { class: 'muted small' }, 'Maquetas relacionadas: ', ...linkCodes(n.rel, store.screens, store.rid)));
  if (hasMarks(n) && !opts.showScreen) card.append(el('div', { class: 'muted small' }, icon('pencil', 14), ' Tiene trazos sobre la maqueta'));
  if (changedSince) card.append(el('div', { class: 'note warn small' }, 'La maqueta cambió después de esta propuesta. Revisa que todavía aplique.'));
  if (n.adminNote) card.append(el('div', { class: 'admnote' }, el('div', { class: 'muted small', text: 'Administración' }), n.adminNote));
  if (opts.onSelect) { card.style.cursor = 'pointer'; card.addEventListener('click', (e) => { if (!e.target.closest('button,a,input,textarea')) opts.onSelect(n); }); }

  const bar = el('div', { class: 'row' });
  const v = (n.votes || {})[u?.uid];
  const up = Object.values(n.votes || {}).filter((x) => x > 0).length, down = Object.values(n.votes || {}).filter((x) => x < 0).length;
  bar.append(
    el('button', { class: 'votebtn' + (v === 1 ? ' on' : ''), 'aria-label': 'Estoy de acuerdo', disabled: locked, on: { click: () => vote(n, 1).catch(() => toast('No se pudo votar.', 'err')) } }, icon('thumbUp', 16), String(up)),
    el('button', { class: 'votebtn' + (v === -1 ? ' on' : ''), 'aria-label': 'No estoy de acuerdo', disabled: locked, on: { click: () => vote(n, -1).catch(() => toast('No se pudo votar.', 'err')) } }, icon('thumbDown', 16), String(down)));
  const rbox = el('div', { class: 'stack' });
  bar.append(el('button', { class: 'votebtn', on: { click: () => toggleReplies(n, rbox) } }, icon('msg', 16), 'Responder'));
  if (mine && !locked && ['propuesto', 'detalle'].includes(n.status)) {
    const onEdit = idea ? () => ideaSheet(n) : opts.onEdit;
    if (onEdit) bar.append(el('button', { class: 'votebtn', on: { click: () => onEdit(n) } }, icon('pencil', 16), 'Editar'));
  }
  if ((mine && !locked && ['propuesto', 'detalle', 'descartado'].includes(n.status)) || u?.admin) {
    bar.append(el('button', { class: 'votebtn', 'aria-label': 'Borrar propuesta', on: { click: async () => {
      if (await confirmSheet({ title: '¿Borrar esta propuesta?', ok: 'Borrar', danger: true })) deleteNoteUndoable(n); } } }, icon('trash', 16)));
  }
  card.append(bar);
  if (u?.admin) card.append(adminBar(n));
  card.append(rbox);
  if (opts.openReplies) toggleReplies(n, rbox);
  return card;
}

export function adminBar(n) {
  const b = el('div', { class: 'row' });
  const btn = (label, status, cls = 'ghost') => el('button', { class: 'btn sm ' + cls, text: label, disabled: n.status === status,
    on: { click: async () => { await setStatusUndoable(n, status).catch(() => toast('No se pudo cambiar.', 'err')); } } });
  b.append(btn('Aprobar', 'aprobado', n.status === 'aprobado' ? 'ghost' : 'primary'), btn('Descartar', 'descartado'),
    el('button', { class: 'btn sm ghost', text: 'Pedir detalle', on: { click: async () => {
      const t = await promptSheet({ title: 'Pedir más detalle', label: '¿Qué falta aclarar?', multiline: true, value: n.adminNote || '', ok: 'Enviar' });
      if (t) await setStatusUndoable(n, 'detalle', t).catch(() => toast('No se pudo enviar.', 'err')); } } }),
    n.status === 'aprobado' ? btn('Marcar hecho', 'hecho') : null,
    n.status !== 'propuesto' ? el('button', { class: 'link', text: 'Volver a propuesto', on: { click: () => setStatusUndoable(n, 'propuesto').catch(() => toast('No se pudo cambiar.', 'err')) } }) : null);
  return b;
}

async function toggleReplies(n, box) {
  if (box.dataset.open) { delete box.dataset.open; clear(box); return; }
  box.dataset.open = '1';
  const list = el('div', { class: 'stack' });
  const inp = el('input', { class: 'field', placeholder: 'Escribe una respuesta', maxLength: 1000 });
  const send = async () => {
    const t = inp.value.trim(); if (!t) return;
    try { await addReply(n.id, t); inp.value = ''; await load(); } catch { toast('No se pudo enviar.', 'err'); }
  };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
  async function load() {
    const rs = await getAllDocs(F.query(repliesRef(n.id), F.orderBy('createdAt'))).catch(() => []);
    clear(list).append(...rs.map((r) => el('div', { class: 'reply' }, el('span', { class: 'strong', text: r.authorName + (r.admin ? ' (administración)' : '') + ': ' }), r.text)));
    if (!rs.length) list.append(el('p', { class: 'muted small', text: 'Aún no hay respuestas.' }));
  }
  box.append(list, el('div', { class: 'row' }, el('div', { class: 'grow' }, inp), el('button', { class: 'btn primary sm', text: 'Enviar', on: { click: send } })));
  await load();
}
