import { el, icon, toast, confirmSheet, promptSheet, sheet, fmtDate, fmtAgo, clear, linkCodes } from './util.js';
import { F, me, getAllDocs } from './fb.js';
import { store, pinNumber, setStatusUndoable, deleteNoteUndoable, vote, addReply, repliesRef, isLocked, screenById, isIdea } from './store.js';
import { ESTADOS, tipoLabel } from './config.js';
import { ideaSheet } from './ideas.js';

export function hasMarks(n) { try { return JSON.parse(n.strokes || '[]').length > 0; } catch { return false; } }

const replyCounts = new Map(); // respuestas ya contadas

// Círculo que identifica la propuesta: el número de su pin; con trazos, un lápiz; sin marcas, un globito
export function noteBadge(n) {
  return el('span', { class: 'pinno' }, n.pin ? String(pinNumber(n)) : icon(isIdea(n) ? 'plus' : hasMarks(n) ? 'pencil' : 'msg', 14));
}
export const statusEl = (n) => el('span', { class: 'stt ' + n.status }, el('i'), ESTADOS[n.status] || n.status);

// Una propuesta. opts: {showScreen, selected, onSelect, onEdit, openReplies, onReplies, plain: sin fondo, count: cuenta las respuestas}
export function noteCard(n, opts = {}) {
  const u = me(); const mine = u && n.uid === u.uid; const locked = isLocked();
  const idea = isIdea(n); const s = idea ? null : screenById(n.sid);
  const changedSince = s && (s.rev || 1) > (n.rev || 1);
  const card = el('article', { class: 'nitem' + (opts.selected ? ' sel' : '') + (opts.plain ? ' plain' : ''), 'data-id': n.id });
  if (idea) card.append(el('div', { class: 'nwhere' }, 'Idea nueva · ' + tipoLabel(n.tipo)));
  else if (opts.showScreen) card.append(el('a', { class: 'nwhere', href: '#/r/' + store.rid + '/s/' + n.sid + '?n=' + n.id, text: n.code + (s ? ' · ' + s.title : '') }));
  card.append(el('div', { class: 'nhead' }, noteBadge(n), el('span', { class: 'nname', text: n.authorName }), el('span', { class: 'nago', text: fmtAgo(n.createdAt), title: fmtDate(n.createdAt) }), statusEl(n)));
  if (idea && n.title) card.append(el('div', { class: 'ntitle', text: n.title }));
  // «Cambiar» es lo normal; los otros tipos sí se dicen
  if (n.text || (!idea && n.tipo !== 'cambiar')) card.append(el('div', { class: 'ntext' }, !idea && n.tipo !== 'cambiar' ? el('span', { class: 'ntipo', text: tipoLabel(n.tipo) + (n.text ? ': ' : '') }) : null, n.text || ''));
  if (idea && n.rel) card.append(el('div', { class: 'muted small' }, 'Maquetas relacionadas: ', ...linkCodes(n.rel, store.screens, store.rid)));
  if (changedSince) card.append(el('div', { class: 'note warn small' }, 'La maqueta cambió después de esta propuesta. Revisa que todavía aplique.'));
  if (n.adminNote) card.append(el('div', { class: 'admnote' }, el('div', { class: 'muted small', text: 'Administración' }), n.adminNote));
  if (opts.onSelect) { card.style.cursor = 'pointer'; card.addEventListener('click', (e) => { if (!e.target.closest('button,a,input,textarea')) opts.onSelect(n); }); }

  const v = (n.votes || {})[u?.uid];
  const up = Object.values(n.votes || {}).filter((x) => x > 0).length, down = Object.values(n.votes || {}).filter((x) => x < 0).length;
  const doVote = (x) => vote(n, x).catch(() => toast('No se pudo votar.', 'err'));
  const act = (ic, label, num, fn, cls = '', dis = false) => el('button', { class: 'nact' + cls, 'aria-label': label, title: label, disabled: dis, on: { click: fn } }, icon(ic, 20), el('span', { class: 'num', text: num || '' }));
  const main = u?.admin ? adminMain(n) : [];
  const showDown = down > 0 || !main.length;
  const rbox = el('div', { class: 'stack' });
  const rbtn = act('msg', 'Respuestas', replyCounts.get(n.id), async () => { const on = await toggleReplies(n, rbox, paintCount); opts.onReplies && opts.onReplies(on); });
  const paintCount = () => { rbtn.querySelector('.num').textContent = replyCounts.get(n.id) || ''; };
  if (opts.count && !replyCounts.has(n.id)) getAllDocs(repliesRef(n.id)).then((r) => { replyCounts.set(n.id, r.length); paintCount(); }).catch(() => {});

  // Lo que se usa menos va en ⋮
  const items = [];
  const item = (ic, text, fn, danger) => items.push([ic, text, fn, danger]);
  if (mine && !locked && ['propuesto', 'detalle'].includes(n.status)) {
    const onEdit = idea ? () => ideaSheet(n) : opts.onEdit;
    if (onEdit) item('pencil', 'Editar', () => onEdit(n));
  }
  if (!showDown && !locked) item('thumbDown', 'No estoy de acuerdo', () => doVote(-1));
  if (u?.admin) {
    const ya = main.map((b) => b.dataset.st);
    item('help', 'Pedir detalle', () => askDetail(n));
    for (const [st, ic, text] of [['aprobado', 'check', 'Aprobar'], ['hecho', 'check', 'Marcar hecho'], ['descartado', 'x', 'Descartar'], ['propuesto', 'undo', 'Volver a propuesto']])
      if (n.status !== st && !ya.includes(st) && (st !== 'hecho' || n.status === 'aprobado')) item(ic, text, () => setTo(n, st));
  }
  if ((mine && !locked && ['propuesto', 'detalle', 'descartado'].includes(n.status)) || u?.admin) {
    item('trash', 'Borrar propuesta', async () => { if (await confirmSheet({ title: '¿Borrar esta propuesta?', ok: 'Borrar', danger: true })) deleteNoteUndoable(n); }, true);
  }
  card.append(el('div', { class: 'nacts' },
    act('thumbUp', 'Estoy de acuerdo', up, () => doVote(1), v === 1 ? ' on' : '', locked),
    showDown ? act('thumbDown', 'No estoy de acuerdo', down, () => doVote(-1), v === -1 ? ' on' : '', locked) : null,
    rbtn,
    items.length ? act('more', 'Más de esta propuesta', '', () => sheet((b, close) => b.append(...items.map(([ic, text, fn, danger]) =>
      el('button', { class: 'menu-item' + (danger ? ' danger' : ''), on: { click: () => { close(); fn(); } } }, icon(ic), text))))) : null,
    main.length ? el('span', { class: 'nmain' }, ...main) : null), rbox);
  if (opts.openReplies) toggleReplies(n, rbox, paintCount).then(() => opts.onReplies && card.isConnected && opts.onReplies(true, true));
  return card;
}

const setTo = (n, status) => setStatusUndoable(n, status).catch(() => toast('No se pudo cambiar.', 'err'));
async function askDetail(n) {
  const t = await promptSheet({ title: 'Pedir más detalle', label: '¿Qué falta aclarar?', multiline: true, value: n.adminNote || '', ok: 'Enviar' });
  if (t) await setStatusUndoable(n, 'detalle', t).catch(() => toast('No se pudo enviar.', 'err'));
}
// Botones a la vista de la administración: lo que sigue según el estado
function adminMain(n) {
  const b = (text, st, cls) => el('button', { class: 'btn sm ' + cls, 'data-st': st, text, on: { click: () => setTo(n, st) } });
  if (['propuesto', 'detalle'].includes(n.status)) return [b('Descartar', 'descartado', 'ghost'), b('Aprobar', 'aprobado', 'primary')];
  return n.status === 'aprobado' ? [b('Marcar hecho', 'hecho', 'ghost')] : [];
}

// Devuelve si quedaron abiertas
async function toggleReplies(n, box, counted) {
  if (box.dataset.open) { delete box.dataset.open; clear(box); return false; }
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
    replyCounts.set(n.id, rs.length); counted();
    clear(list).append(...rs.map((r) => el('div', { class: 'reply' }, el('span', { class: 'strong', text: r.authorName + (r.admin ? ' (administración)' : '') + ': ' }), r.text)));
    if (!rs.length) list.append(el('p', { class: 'muted small', text: 'Aún no hay respuestas.' }));
  }
  box.append(list, el('div', { class: 'row' }, el('div', { class: 'grow' }, inp), el('button', { class: 'btn primary sm', text: 'Enviar', on: { click: send } })));
  await load(); return true;
}
