import { el, icon, sheet, toast, promptSheet, confirmSheet, randomToken, fmtDate } from '../util.js';
import { F, db, dref, col, ts, me, getAllDocs } from '../fb.js';
import { go, render, accountMenu } from '../app.js';
import { avisosBtn } from '../avisos.js';
import { closeReview } from '../store.js';
import { installBlock } from '../install.js';
import { APP_NAME } from '../config.js';

export default async (app) => {
  const u = me();
  closeReview();
  if (!u) { go('#/entrar'); return; }
  const page = el('div', { class: 'page' });
  const head = el('header', { class: 'bigbar' }, el('h1', { text: APP_NAME }), el('div', { class: 'tb-actions' }, u.admin ? el('a', { class: 'iconbtn', href: '#/usuarios', 'aria-label': 'Usuarios', title: 'Usuarios' }, icon('users')) : null, avisosBtn(), accountMenu()));
  app.append(head, page);
  const ib = installBlock(); if (ib) page.prepend(ib);
  if (u.pendingAdmin) page.append(el('div', { class: 'note warn' },
    el('p', { text: 'Tu correo es de administración, pero falta confirmarlo para activar los permisos. Toca tu inicial arriba para reenviar el correo.' })));
  if (u.admin) await adminHome(page); else await memberHome(page, u);
};

async function memberHome(page, u) {
  const list = await getAllDocs(F.query(col('users', u.uid, 'joined'), F.orderBy('joinedAt', 'desc')));
  page.append(el('h2', { text: 'Mis revisiones' }));
  if (!list.length) { page.append(el('div', { class: 'empty' }, icon('link', 28), el('p', { text: 'Aún no tienes revisiones.' }), el('p', { class: 'muted', text: 'Abre el enlace que te compartieron y aparecerá aquí.' }))); return; }
  page.append(el('div', { class: 'list' }, list.map((r) => el('a', { class: 'row-card', href: '#/r/' + r.id }, el('div', { class: 'grow' }, el('div', { class: 'strong', text: r.name }), el('div', { class: 'muted small', text: r.projectName })), icon('chevR')))));
}

async function adminHome(page) {
  const [projects, reviews] = await Promise.all([
    getAllDocs(F.query(col('projects'), F.orderBy('name'))),
    getAllDocs(F.query(col('reviews'), F.orderBy('createdAt', 'desc')))
  ]);
  page.append(el('div', { class: 'row between' }, el('h2', { text: 'Proyectos' }),
    el('button', { class: 'btn primary', on: { click: () => newProject() } }, icon('plus', 18), 'Proyecto')));
  if (!projects.length) {
    page.append(el('div', { class: 'empty' }, icon('grid', 28), el('p', { text: 'Crea tu primer proyecto.' }),
      el('p', { class: 'muted', text: 'Un proyecto es una app (por ejemplo, «Conexiones de la Biblia»). Dentro van las revisiones por versión.' })));
    return;
  }
  for (const p of projects) {
    const rs = reviews.filter((r) => r.projectId === p.id);
    page.append(el('section', { class: 'proj' },
      el('div', { class: 'row between' }, el('h3', {}, el('button', { class: 'proj-name', title: 'Editar el proyecto', text: p.name, on: { click: () => editProject(p, rs) } })),
        el('div', { class: 'row' },
          el('button', { class: 'iconbtn', 'aria-label': 'Más sobre el proyecto', on: { click: () => projectMenu(p, rs) } }, icon('more')),
          el('button', { class: 'btn ghost sm', on: { click: () => newReview(p) } }, icon('plus', 16), 'Revisión'))),
      rs.length ? el('div', { class: 'list' }, rs.map((r) => el('a', { class: 'row-card', href: '#/r/' + r.id },
        el('div', { class: 'grow' }, el('div', { class: 'strong', text: r.name }), el('div', { class: 'muted small', text: fmtDate(r.createdAt) + (r.locked ? ' · cerrada' : '') })), icon('chevR'))))
        : el('p', { class: 'muted small', text: 'Sin revisiones todavía.' })));
  }
}

async function newProject() {
  const name = await promptSheet({ title: 'Nuevo proyecto', label: 'Nombre de la app', ok: 'Crear' });
  if (!name) return;
  await F.addDoc(col('projects'), { name, createdAt: ts(), createdBy: me().uid, promptHeader: '' });
  toast('Proyecto creado'); go('#/'); location.reload();
}
async function renameProject(p, rs, n) {
  await F.updateDoc(dref('projects', p.id), { name: n });
  // Cada revisión guarda una copia del nombre del proyecto: se actualiza en todas
  try { const wb = F.writeBatch(db); rs.forEach((r) => wb.update(dref('reviews', r.id), { projectName: n })); if (rs.length) await wb.commit(); } catch (e) { console.error(e); }
}
// Al tocar el nombre: nombre e instrucciones base en una sola hoja
function editProject(p, rs) {
  sheet((b, close) => {
    const name = el('input', { class: 'field', id: 'pj-name', value: p.name, maxLength: 80 });
    const base = el('textarea', { class: 'field', id: 'pj-base', rows: 6, value: p.promptHeader || '', placeholder: 'Ej. «Usa el verde de la app y textos cortos».' });
    const save = el('button', { class: 'btn primary', text: 'Guardar', on: { click: async () => {
      const n = name.value.trim(); if (!n) { name.focus(); return; }
      const t = base.value.trim(); save.disabled = true;
      try {
        if (t !== (p.promptHeader || '')) await F.updateDoc(dref('projects', p.id), { promptHeader: t });
        if (n !== p.name) await renameProject(p, rs, n);
        close(); toast('Guardado'); render();
      } catch (e) { console.error(e); toast('No se pudo guardar.', 'err'); save.disabled = false; }
    } } });
    b.append(el('h2', { text: 'Proyecto' }), el('label', { class: 'label', htmlFor: 'pj-name', text: 'Nombre' }), name,
      el('label', { class: 'label', htmlFor: 'pj-base', text: 'Instrucciones base para Claude' }), base,
      el('p', { class: 'muted small', text: 'Van al inicio de cada mensaje con los cambios aprobados: criterios de diseño, tono, reglas.' }),
      el('div', { class: 'row end' }, save));
  });
}
function projectMenu(p, rs) {
  sheet((b, close) => {
    b.append(el('h2', { text: p.name }),
      el('button', { class: 'menu-item', on: { click: async () => { close(); const n = await promptSheet({ title: 'Cambiar nombre', value: p.name }); if (n) { await renameProject(p, rs, n); location.reload(); } } } }, icon('pencil'), 'Cambiar nombre'),
      el('button', { class: 'menu-item', on: { click: async () => { close(); const n = await promptSheet({ title: 'Instrucciones base para Claude', multiline: true, value: p.promptHeader || '',
        hint: 'Se ponen al inicio de cada mensaje que armes con los cambios aprobados: criterios de diseño, tono, reglas.', ok: 'Guardar' });
        if (n != null) { await F.updateDoc(dref('projects', p.id), { promptHeader: n }); toast('Guardado'); } } } }, icon('clipboard'), 'Instrucciones base para Claude'),
      rs.length ? null : el('button', { class: 'menu-item danger', on: { click: async () => { close(); if (await confirmSheet({ title: '¿Borrar el proyecto?', ok: 'Borrar', danger: true })) { await F.deleteDoc(dref('projects', p.id)); location.reload(); } } } }, icon('trash'), 'Borrar proyecto'));
  });
}
function newReview(p) {
  sheet((b, close) => {
    const name = el('input', { class: 'field', placeholder: 'Ej. Diseño 2.0', maxLength: 80 });
    b.append(el('h2', { text: 'Nueva revisión de ' + p.name }), el('p', { class: 'muted', text: 'Una revisión es una versión del diseño con sus maquetas.' }), name,
      el('div', { class: 'row end' }, el('button', { class: 'btn primary', text: 'Crear', on: { click: async () => {
        if (!name.value.trim()) return;
        const ref = F.doc(col('reviews')); const b = F.writeBatch(db);
        b.set(ref, { projectId: p.id, projectName: p.name, name: name.value.trim(), createdAt: ts(), createdBy: me().uid, shareEnabled: true, locked: false });
        b.set(dref('reviews', ref.id, 'secret', 'share'), { token: randomToken() });
        await b.commit();
        // Quienes tienen asignado todo el proyecto entran también a esta revisión
        if ((p.assigned || []).length) {
          const { grantReview } = await import('./users.js');
          const r = { id: ref.id, name: name.value.trim(), projectName: p.name };
          for (const uid of p.assigned) { const ud = await F.getDoc(dref('users', uid)).catch(() => null); await grantReview(uid, ud?.data()?.name, r).catch((e) => console.warn(e)); }
        }
        close(); go('#/r/' + ref.id); } } })));
  });
}
