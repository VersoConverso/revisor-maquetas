import { el, icon, clear, toast, promptSheet, focusCard } from '../util.js';
import { me, F, dref } from '../fb.js';
import { go, topbar, onLeave, accountMenu } from '../app.js';
import { avisosBtn } from '../avisos.js';
import { store, openReview, onChange, closeReview, getShot, notesOf, isIdea, isLocked } from '../store.js';
import { ideaSheet } from '../ideas.js';
import { noteCard } from '../notecard.js';
import { ESTADOS } from '../config.js';
import { saveReview, takeReturn } from '../scrollback.js';

const TABS = [['maquetas', 'Maquetas'], ['cambios', 'Propuestas'], ['revisar', 'Revisar', 'admin'], ['prompt', 'Mensaje para Claude', 'admin'], ['ajustes', 'Ajustes', 'admin']];

export default async (app, rid) => {
  const u = me(); if (!u) { go('#/entrar?next=' + encodeURIComponent(location.hash)); return; }
  await openReview(rid);
  let rv = store.review; const hash = location.hash;
  // El nombre del proyecto se copia en cada revisión: si cambió, se pone al día (administración en la revisión; el resto en su lista)
  try {
    if (u.admin && rv.projectId) {
      const pj = await F.getDoc(dref('projects', rv.projectId));
      if (pj.exists() && pj.data().name && pj.data().name !== rv.projectName) { await F.updateDoc(dref('reviews', rid), { projectName: pj.data().name }); rv = { ...rv, projectName: pj.data().name }; }
    } else if (!u.admin) {
      const j = await F.getDoc(dref('users', u.uid, 'joined', rid));
      if (j.exists() && (j.data().projectName !== (rv.projectName || '') || j.data().name !== rv.name)) await F.updateDoc(dref('users', u.uid, 'joined', rid), { projectName: rv.projectName || '', name: rv.name });
    }
  } catch (e) { console.error(e); }
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  // Un enlace que pide algo concreto (un aviso o una pestaña) manda sobre el lugar guardado
  const ret = takeReturn(rid), back = ret && !q.get('n') && (!q.get('t') || ret.hash === location.hash) ? ret : null;
  let tab = back?.tab || q.get('t') || sessionStorage.getItem('tab:' + rid) || 'maquetas';
  if (!TABS.find((t) => t[0] === tab && (t[2] !== 'admin' || u.admin))) tab = 'maquetas';
  const head = topbar({ title: rv.name, sub: rv.projectName + (rv.locked ? ' · cerrada, solo lectura' : ''), back: '#/', actions: [avisosBtn(), accountMenu()] });
  const tabs = el('nav', { class: 'tabs', role: 'tablist' });
  const body = el('div', { class: 'page' + (tab === 'maquetas' ? ' wide' : '') });
  app.append(head, tabs, body);
  const state = { filter: 'todas', text: '', who: 'todas', st: 'todas', openR: q.get('r') ? q.get('n') : null, ...(back?.st || {}) };

  async function paint() {
    clear(tabs).append(...TABS.filter((t) => t[2] !== 'admin' || u.admin).map(([k, label]) => el('button', { class: 'tab' + (tab === k ? ' on' : ''), role: 'tab', 'aria-selected': tab === k, on: { click: () => { tab = k; sessionStorage.setItem('tab:' + rid, k); paint(); } } },
      label, k === 'revisar' && u.admin ? badge(store.notes.filter((n) => n.status === 'propuesto').length) : k === 'cambios' ? badge(store.notes.length) : null)));
    // La pestaña activa siempre a la vista (al recargar, la de Ajustes quedaba fuera, a la derecha)
    requestAnimationFrame(() => { const on = tabs.querySelector('.tab.on'); if (!on || tabs.scrollWidth <= tabs.clientWidth) return;
      const left = on.offsetLeft - tabs.offsetLeft, w = on.offsetWidth;
      if (left < tabs.scrollLeft || left + w > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = Math.max(0, left - (tabs.clientWidth - w) / 2); });
    body.className = 'page' + (tab === 'maquetas' ? ' wide' : '');
    clear(body);
    if (tab === 'maquetas') maquetas(body, state);
    else if (tab === 'cambios') cambios(body, state, u);
    else {
      const m = await import('./admin.js');
      if (tab === 'revisar') m.revisar(body, state); else if (tab === 'prompt') await m.promptTab(body); else await m.ajustes(body, rid);
    }
  }
  const off = onChange(() => { if (['maquetas', 'cambios', 'revisar'].includes(tab)) paint(); });
  onLeave(() => { off(); saveReview(rid, { hash, tab, y: window.scrollY, st: { ...state } }); });
  await paint();
  if (!app.isConnected) return;
  // Al regresar de una maqueta: mismo lugar de la lista; si se regresa desde otra maqueta, esa queda a la vista
  if (back) {
    window.scrollTo(0, back.y || 0);
    const tile = tab === 'maquetas' && [...body.querySelectorAll('.tile')].find((t) => t.dataset.sid === back.sid);
    if (tile) {
      const r = tile.getBoundingClientRect(), top = head.offsetHeight;
      if (r.bottom < top + 60 || r.top > innerHeight - 60) window.scrollBy(0, r.top + r.height / 2 - innerHeight / 2);
    }
    return;
  }
  // Desde un aviso: la propuesta queda completa a la vista y se resalta
  const nid = q.get('n');
  if (nid && tab === 'cambios') setTimeout(() => focusCard(body.querySelector('[data-id="' + nid + '"]')), state.openR ? 700 : 350);
};
const badge = (n) => n ? el('span', { class: 'badge', text: n }) : null;

// Maquetas que aún no se han hecho: texto libre, una por renglón; lo edita la administración
function faltan() {
  const u = me(); const list = store.review.faltan || [];
  if (!list.length && !u.admin) return null;
  const edit = async () => {
    const t = await promptSheet({ title: 'Maquetas que faltan', label: 'Una por renglón', value: list.join('\n'), multiline: true, rows: 12, maxLength: 6000, ok: 'Guardar',
      hint: 'Escribe una por renglón. Cuando subas la maqueta, bórrala de aquí.' });
    if (t == null) return;
    const items = t.split('\n').map((x) => x.replace(/^[\s·•*-]+/, '').trim().slice(0, 100)).filter(Boolean).slice(0, 60);
    try { await F.updateDoc(dref('reviews', store.rid), { faltan: items }); } catch { toast('No se pudo guardar.', 'err'); }
  };
  return el('details', { class: 'card faltan' }, el('summary', { class: 'strong', text: list.length ? 'Faltan ' + list.length + (list.length === 1 ? ' maqueta' : ' maquetas') : 'Maquetas que faltan' }),
    list.length ? el('ul', { class: 'small' }, ...list.map((x) => el('li', { text: x }))) : el('p', { class: 'muted small', text: 'No hay nada pendiente.' }),
    u.admin ? el('button', { class: 'btn ghost sm', text: 'Editar la lista', on: { click: edit } }) : null);
}

function maquetas(body, st) {
  const u = me();
  if (!store.screens.length) {
    body.append(el('div', { class: 'empty' }, icon('grid', 28), el('p', { text: 'Todavía no hay maquetas en esta revisión.' }),
      u.admin ? el('a', { class: 'btn primary', href: '#/r/' + store.rid + '/importar', text: 'Cargar maquetas' }) : el('p', { class: 'muted', text: 'Pronto las verás aquí.' })), faltan());
    return;
  }
  const search = el('div', { class: 'search' }, icon('search', 20), el('input', { class: 'field', type: 'search', placeholder: 'Buscar por código o título', value: st.text, 'aria-label': 'Buscar' }));
  const chips = el('div', { class: 'chips' });
  const grid = el('div');
  const F_ = [['todas', 'Todas'], ['cambio', 'Cambiaron'], ['con', 'Con propuestas'], ['sin', 'Sin propuestas']];
  const draw = () => {
    clear(chips).append(...F_.map(([k, l]) => el('button', { class: 'chip' + (st.filter === k ? ' on' : ''), text: l, on: { click: () => { st.filter = k; draw(); } } })));
    const t = st.text.toLowerCase();
    let list = store.screens.filter((s) => !t || s.code.toLowerCase().includes(t) || (s.title || '').toLowerCase().includes(t));
    const cnt = (s) => notesOf(s.id).length;
    if (st.filter === 'cambio') list = list.filter((s) => s.changed);
    if (st.filter === 'con') list = list.filter((s) => cnt(s) > 0);
    if (st.filter === 'sin') list = list.filter((s) => cnt(s) === 0);
    clear(grid);
    if (!list.length) { grid.append(el('p', { class: 'muted center', text: 'No encontré maquetas con ese filtro.' })); return; }
    let last = null, g = null;
    for (const s of list) {
      if (s.section !== last) { last = s.section; grid.append(el('div', { class: 'sec-title', text: s.section || 'Maquetas' })); g = el('div', { class: 'grid' }); grid.append(g); }
      const n = cnt(s);
      const th = el('div', { class: 'thumb' }); if (s.thumb) th.style.backgroundImage = 'url(' + s.thumb + ')';
      g.append(el('a', { class: 'tile', 'data-sid': s.id, href: '#/r/' + store.rid + '/s/' + s.id }, s.changed ? el('span', { class: 'tag', text: 'Cambió' }) : null, n ? el('span', { class: 'tag cnt', text: n }) : null, th,
        el('div', { class: 'meta' }, el('div', { class: 'code', text: s.code }), el('div', { class: 'ttl', text: s.title }))));
    }
  };
  search.querySelector('input').addEventListener('input', (e) => { st.text = e.target.value; draw(); });
  const nuevo = isLocked() ? null : el('button', { class: 'btn ghost block', on: { click: () => ideaSheet() } }, icon('plus', 18), 'Proponer algo nuevo');
  body.append(nuevo, search, chips, grid, faltan()); draw();
}

function cambios(body, st, u) {
  const mineBtn = [['todas', 'Todas'], ['mias', 'Mías'], ['nuevas', 'Ideas nuevas']];
  const chips = el('div', { class: 'chips' });
  const list = el('div', { class: 'stack' });
  const draw = () => {
    clear(chips).append(...mineBtn.map(([k, l]) => el('button', { class: 'chip' + (st.who === k ? ' on' : ''), text: l, on: { click: () => { st.who = k; draw(); } } })),
      ...[['todas', 'Todos los estados'], ...Object.entries(ESTADOS)].map(([k, l]) => el('button', { class: 'chip' + (st.st === k ? ' on' : ''), text: l, on: { click: () => { st.st = k; draw(); } } })));
    let ns = [...store.notes].reverse();
    if (st.who === 'mias') ns = ns.filter((n) => n.uid === u.uid);
    if (st.who === 'nuevas') ns = ns.filter(isIdea);
    if (st.st !== 'todas') ns = ns.filter((n) => n.status === st.st);
    clear(list);
    if (!ns.length) { list.append(el('div', { class: 'empty' }, icon('msg', 28), el('p', { text: store.notes.length ? 'No hay propuestas con ese filtro.' : 'Aún no hay propuestas.' }), el('p', { class: 'muted', text: st.who === 'nuevas' ? 'Toca «Proponer algo nuevo» para sugerir una función o una maqueta que falta.' : 'Abre una maqueta y toca «Comentar aquí» o «Dibujar» para proponer un cambio.' }))); return; }
    list.append(...ns.map((n) => noteCard(n, { showScreen: true, openReplies: n.id === st.openR })));
  };
  const nuevo = isLocked() ? null : el('button', { class: 'btn ghost block', on: { click: () => ideaSheet() } }, icon('plus', 18), 'Proponer algo nuevo');
  body.append(nuevo, chips, list); draw();
}
