// Usuarios: rol (Revisor o Administrador) y proyectos/revisiones asignados. Solo administración.
// El dueño (OWNER_EMAIL) siempre es administrador. Asignar una revisión da acceso sin enlace
// (members con assigned); asignar un proyecto da acceso a todas sus revisiones, también a las nuevas.
import { el, icon, clear, sheet, toast, toastUndo, confirmSheet } from '../util.js';
import { F, db, dref, col, ts, me, getAllDocs } from '../fb.js';
import { go, topbar } from '../app.js';
import { avisosBtn } from '../avisos.js';
import { OWNER_EMAIL } from '../config.js';

const MAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

export default async (app) => {
  const u = me();
  if (!u) { go('#/entrar'); return; }
  if (!u.admin) { go('#/'); return; }
  const body = el('div', { class: 'page narrow' });
  app.append(topbar({ title: 'Usuarios', back: '#/', actions: [avisosBtn()] }), body);
  await paint(body);
};

async function load() {
  const [users, roles, projects, reviews] = await Promise.all([
    getAllDocs(col('users')), getAllDocs(col('roles')),
    getAllDocs(F.query(col('projects'), F.orderBy('name'))), getAllDocs(F.query(col('reviews'), F.orderBy('createdAt', 'desc')))]);
  return { users, roles, projects, reviews };
}

async function paint(body) {
  const d = await load();
  const admins = new Set(d.roles.map((r) => r.id));
  const byMail = new Map(d.users.filter((x) => x.email).map((x) => [x.email.toLowerCase(), x]));
  // Correos con rol que aún no han entrado
  const pending = [...admins].filter((m) => !byMail.has(m));
  const rows = [...d.users].sort((a, b) => roleOf(b) - roleOf(a) || (a.name || '').localeCompare(b.name || ''));
  function roleOf(x) { const m = (x.email || '').toLowerCase(); return m === OWNER_EMAIL ? 2 : admins.has(m) ? 1 : 0; }

  const email = el('input', { class: 'field', type: 'email', inputMode: 'email', autocomplete: 'off', placeholder: 'Ej. nombre@gmail.com', maxLength: 120, 'aria-label': 'Correo de Google' });
  const msg = el('p', { class: 'error small', role: 'alert' });
  const addAdmin = async () => {
    msg.textContent = ''; const m = email.value.trim().toLowerCase();
    if (!MAIL_RE.test(m)) { msg.textContent = 'Escribe un correo válido.'; return; }
    if (m === OWNER_EMAIL || admins.has(m)) { msg.textContent = 'Ese correo ya es administrador.'; return; }
    try { await setRole(m, true); toast('Ahora es administrador'); clear(body); await paint(body); }
    catch (e) { console.error(e); msg.textContent = 'No se pudo. ¿Ya pegaste las reglas nuevas de Firebase?'; }
  };

  clear(body).append(
    el('p', { class: 'muted small', text: 'Quien administra ve todos los proyectos, aprueba propuestas y maneja a los usuarios. Quien revisa solo ve las revisiones asignadas o a las que entró con un enlace.' }),
    el('div', { class: 'list' }, rows.map((x) => userRow(x, roleOf(x), d, body))),
    pending.length ? el('div', { class: 'list' }, pending.map((m) => el('div', { class: 'row-card' },
      el('div', { class: 'grow' }, el('div', { class: 'strong', text: m }), el('div', { class: 'muted small', text: 'Administrador · aún no ha entrado' })),
      el('button', { class: 'btn ghost sm', on: { click: () => changeRole({ email: m }, false, body) } }, 'Quitar')))) : null,
    el('h2', { text: 'Agregar administrador' }),
    el('div', { class: 'card stack' },
      el('p', { class: 'muted small', text: 'Escribe su correo de Google. Tendrá el rol en cuanto entre al revisor, aunque todavía no haya entrado nunca.' }),
      email, msg, el('div', { class: 'row' }, el('button', { class: 'btn primary', on: { click: addAdmin } }, icon('plus', 18), 'Hacer administrador'))));
}

function userRow(x, role, d, body) {
  const mail = (x.email || '').toLowerCase();
  const assignedProj = d.projects.filter((p) => (p.assigned || []).includes(x.id)).length;
  const seg = role === 2 ? el('span', { class: 'chip', text: 'Dueño' }) : el('div', { class: 'seg', role: 'group', 'aria-label': 'Rol de ' + x.name },
    el('button', { class: role === 0 ? 'on' : '', 'aria-pressed': role === 0, on: { click: () => role !== 0 && changeRole(x, false, body) } }, 'Revisor'),
    el('button', { class: role === 1 ? 'on' : '', 'aria-pressed': role === 1, on: { click: () => role !== 1 && changeRole(x, true, body) } }, 'Admin'));
  return el('div', { class: 'row-card user-row' },
    el('div', { class: 'grow' }, el('div', { class: 'strong', text: x.name || mail }), el('div', { class: 'muted small', text: mail })),
    role === 0 ? el('button', { class: 'btn ghost sm', on: { click: () => assignSheet(x, d, body) } }, icon('grid', 16), 'Asignar' + (assignedProj ? ' (' + assignedProj + ')' : '')) : null,
    seg);
}

async function setRole(mail, admin) {
  if (admin) await F.setDoc(dref('roles', mail), { role: 'admin', by: me().uid, at: ts() });
  else {
    await F.deleteDoc(dref('roles', mail));
    // Deja de recibir avisos de la administración
    const s = await F.getDocs(F.query(col('admins'), F.where('email', '==', mail))).catch(() => null);
    for (const a of s ? s.docs : []) await F.deleteDoc(a.ref).catch(() => {});
  }
}

async function changeRole(x, admin, body) {
  const mail = (x.email || '').toLowerCase(); if (!mail) return;
  const self = mail === (me().email || '').toLowerCase();
  if (!admin && self && !(await confirmSheet({ title: '¿Quitarte el rol de administrador?', text: 'Dejarás de ver los proyectos y esta pantalla. Solo otro administrador podrá devolvértelo.', ok: 'Quitar', danger: true }))) return;
  try {
    await setRole(mail, admin);
    if (self) { location.reload(); return; }
    toastUndo(admin ? (x.name || mail) + ' ahora es administrador' : (x.name || mail) + ' ahora es revisor', async () => { await setRole(mail, !admin); clear(body); await paint(body); });
    clear(body); await paint(body);
  } catch (e) { console.error(e); toast('No se pudo cambiar el rol.', 'err'); }
}

// Asignar proyectos (todas sus revisiones, también las nuevas) y revisiones sueltas
async function assignSheet(x, d, body) {
  const joined = new Set((await getAllDocs(col('users', x.id, 'joined')).catch(() => [])).map((j) => j.id));
  const projOn = new Set(d.projects.filter((p) => (p.assigned || []).includes(x.id)).map((p) => p.id));
  const revOn = new Set(joined);
  sheet((b, close) => {
    const list = el('div', { class: 'assign' });
    const draw = () => {
      clear(list).append(...d.projects.map((p) => {
        const rs = d.reviews.filter((r) => r.projectId === p.id); const all = projOn.has(p.id);
        return el('div', { class: 'assign-proj' },
          el('label', { class: 'check strong' }, el('input', { type: 'checkbox', checked: all, on: { change: (e) => { e.target.checked ? projOn.add(p.id) : projOn.delete(p.id); draw(); } } }),
            el('span', {}, p.name, el('span', { class: 'muted small', text: ' · todo el proyecto' }))),
          rs.map((r) => el('label', { class: 'check sub' + (all ? ' dim' : '') },
            el('input', { type: 'checkbox', checked: all || revOn.has(r.id), disabled: all, on: { change: (e) => { e.target.checked ? revOn.add(r.id) : revOn.delete(r.id); } } }),
            el('span', { text: r.name }))));
      }));
    };
    draw();
    const save = el('button', { class: 'btn primary', text: 'Guardar', on: { click: async () => {
      save.disabled = true;
      try { await applyAssign(x, d, joined, projOn, revOn); toast('Guardado'); close(); clear(body); await paint(body); }
      catch (e) { console.error(e); toast('No se pudo guardar. ¿Ya pegaste las reglas nuevas?', 'err'); save.disabled = false; }
    } } });
    b.append(el('h2', { text: 'Asignar a ' + (x.name || x.email) }),
      el('p', { class: 'muted small', text: 'Verá estas revisiones sin necesitar el enlace. «Todo el proyecto» incluye las revisiones que crees después.' }),
      d.projects.length ? list : el('p', { class: 'muted', text: 'Todavía no hay proyectos.' }),
      el('div', { class: 'row end' }, save));
  });
}

export async function grantReview(uid, name, r) {
  const m = await F.getDoc(dref('reviews', r.id, 'members', uid)).catch(() => null);
  if (!m || !m.exists()) await F.setDoc(dref('reviews', r.id, 'members', uid), { name: (name || 'Sin nombre').slice(0, 60), assigned: true, anon: false, joinedAt: ts() });
  await F.setDoc(dref('users', uid, 'joined', r.id), { name: r.name, projectName: r.projectName || '', joinedAt: ts() }).catch(() => {});
}

async function applyAssign(x, d, joined, projOn, revOn) {
  const want = new Set(revOn);
  d.reviews.forEach((r) => { if (projOn.has(r.projectId)) want.add(r.id); });
  for (const r of d.reviews) {
    if (want.has(r.id) && !joined.has(r.id)) await grantReview(x.id, x.name, r);
    else if (!want.has(r.id) && joined.has(r.id)) {
      await F.deleteDoc(dref('reviews', r.id, 'members', x.id)).catch(() => {});
      await F.deleteDoc(dref('users', x.id, 'joined', r.id)).catch(() => {});
    }
  }
  for (const p of d.projects) {
    const had = (p.assigned || []).includes(x.id), has = projOn.has(p.id);
    if (had !== has) {
      // Se lee otra vez por si otro administrador lo cambió mientras tanto
      const cur = (await F.getDoc(dref('projects', p.id))).data()?.assigned || [];
      await F.updateDoc(dref('projects', p.id), { assigned: has ? [...new Set([...cur, x.id])] : cur.filter((v) => v !== x.id) });
    }
  }
}
