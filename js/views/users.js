// Usuarios: rol (Revisor o Administrador) y proyectos/revisiones asignados. Solo administración.
// El dueño (OWNER_EMAIL) siempre es administrador. Asignar una revisión da acceso sin enlace
// (members con assigned); asignar un proyecto da acceso a todas sus revisiones, también a las nuevas.
import { el, icon, clear, sheet, toast, toastUndo, confirmSheet, copyText } from '../util.js';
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
  const [users, roles, altas, projects, reviews] = await Promise.all([
    getAllDocs(col('users')), getAllDocs(col('roles')), getAllDocs(col('altas')).catch(() => []),
    getAllDocs(F.query(col('projects'), F.orderBy('name'))), getAllDocs(F.query(col('reviews'), F.orderBy('createdAt', 'desc')))]);
  return { users, roles, altas, projects, reviews };
}
const mailOf = (x) => (x.email || '').toLowerCase();
// En projects.assigned va el id de la persona, o su correo si se le asignó antes de entrar
const inProject = (p, x) => (p.assigned || []).some((v) => v === x.id || (v && v === mailOf(x)));

async function paint(body) {
  const d = await load();
  const admins = new Set(d.roles.map((r) => r.id));
  const known = new Set(d.users.map(mailOf));
  // Agregados por correo que aún no han entrado
  const pending = [...new Set([...admins, ...d.altas.map((a) => a.id)])].filter((m) => !known.has(m) && m !== OWNER_EMAIL)
    .map((m) => ({ id: null, email: m, name: '', pending: true, reviews: d.altas.find((a) => a.id === m)?.reviews || [] }));
  const roleOf = (x) => mailOf(x) === OWNER_EMAIL ? 2 : admins.has(mailOf(x)) ? 1 : 0;
  const rows = [...d.users, ...pending].sort((a, b) => roleOf(b) - roleOf(a) || (a.name || a.email || '').localeCompare(b.name || b.email || ''));
  clear(body).append(
    el('div', { class: 'row between' }, el('p', { class: 'muted small grow', text: 'Quien administra ve todos los proyectos, aprueba propuestas y maneja a los usuarios. Quien revisa solo ve las revisiones asignadas o a las que entró con un enlace.' }),
      el('button', { class: 'btn primary', on: { click: () => addSheet(d, known, admins, body) } }, icon('plus', 18), 'Usuario')),
    el('div', { class: 'list' }, rows.map((x) => userRow(x, roleOf(x), d, body))));
}

function roleSeg(role, label, pick) {
  return el('div', { class: 'seg', role: 'group', 'aria-label': label }, ['Revisor', 'Admin'].map((t, i) =>
    el('button', { class: role === i ? 'on' : '', 'aria-pressed': role === i, text: t, on: { click: (e) => pick(i, e.currentTarget.parentElement) } })));
}

function userRow(x, role, d, body) {
  const mail = mailOf(x), who = x.name || mail;
  const n = d.projects.filter((p) => inProject(p, x)).length;
  return el('div', { class: 'row-card user-row' },
    el('div', { class: 'grow' }, el('div', { class: 'strong', text: who }), el('div', { class: 'muted small', text: x.pending ? 'Aún no ha entrado' : mail })),
    role === 0 ? el('button', { class: 'btn ghost sm', on: { click: () => assignSheet(x, d, body) } }, icon('grid', 16), 'Asignar' + (n ? ' (' + n + ')' : '')) : null,
    role === 2 ? el('span', { class: 'chip', text: 'Dueño' }) : el('div', { class: 'user-ctl' },
      mail ? roleSeg(role, 'Rol de ' + who, (i) => { if (i !== role) changeRole(x, i === 1, body); }) : el('span'),
      el('div', { class: 'row' }, x.pending ? el('button', { class: 'iconbtn', 'aria-label': 'Compartir enlace con ' + who, title: 'Compartir enlace', on: { click: () => shareAccess(mail) } }, icon('share', 20)) : null,
        el('button', { class: 'iconbtn danger', 'aria-label': 'Eliminar a ' + who, title: 'Eliminar', on: { click: () => removeUser(x, role, d, body) } }, icon('trash', 20)))));
}

// Agregar por correo, aunque la persona no haya entrado nunca
function addSheet(d, known, admins, body) {
  sheet((b, close) => {
    let role = 0;
    const email = el('input', { class: 'field', type: 'email', inputMode: 'email', autocomplete: 'off', placeholder: 'Ej. nombre@gmail.com', maxLength: 120, 'aria-label': 'Correo de Google' });
    const msg = el('p', { class: 'error small', role: 'alert' });
    const seg = roleSeg(0, 'Rol', (i, box) => { role = i; [...box.children].forEach((c, k) => { c.classList.toggle('on', k === i); c.setAttribute('aria-pressed', k === i); }); });
    const save = el('button', { class: 'btn primary', text: 'Agregar y compartir', on: { click: async () => {
      msg.textContent = ''; const m = email.value.trim().toLowerCase();
      if (!MAIL_RE.test(m)) { msg.textContent = 'Escribe un correo válido.'; return; }
      if (m === OWNER_EMAIL || known.has(m) || admins.has(m) || d.altas.some((a) => a.id === m)) { msg.textContent = 'Ese correo ya está en la lista. Cambia ahí su rol.'; return; }
      save.disabled = true;
      try {
        if (role) await setRole(m, true); else await saveAlta(m, []);
        const msgOk = role ? 'Administrador agregado. ' : 'Usuario agregado. ';
        close(); toast(msgOk); shareAccess(m, msgOk); await paint(body);
        // Lo que sigue para quien revisa: decirle qué puede ver
        if (!role && d.projects.length) assignSheet({ id: null, email: m, name: '', pending: true, reviews: [] }, d, body);
      } catch (e) { console.error(e); msg.textContent = 'No se pudo. ¿Ya pegaste las reglas nuevas de Firebase?'; save.disabled = false; }
    } } });
    b.append(el('h2', { text: 'Agregar usuario' }), el('label', { class: 'label', text: 'Correo de su cuenta de Google' }), email,
      el('label', { class: 'label', text: 'Rol' }), seg, msg,
      el('p', { class: 'muted small', text: 'Se agrega y enseguida eliges por dónde mandarle el enlace. El revisor no le envía ningún correo.' }),
      el('div', { class: 'row end' }, save));
  });
}
// Enlace del revisor para alguien agregado por correo: abre «Compartir» del teléfono o, si no hay, lo copia
async function shareAccess(mail, before = '') {
  const url = location.origin + location.pathname, text = 'Te agregué al revisor de maquetas. Entra con tu cuenta de Google ' + mail + ':';
  if (navigator.share) {
    try { await navigator.share({ title: 'Revisor de maquetas', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  toast(before + ((await copyText(text + ' ' + url)) ? 'Enlace copiado: mándaselo' : 'Usa el botón de compartir de su fila'));
}
const saveAlta = (mail, reviews) => F.setDoc(dref('altas', mail), { reviews, by: me().uid, at: ts() });

// Le quita el rol y todos los accesos y la saca de la lista. Sus propuestas se conservan.
async function removeUser(x, role, d, body) {
  const mail = mailOf(x), self = x.id === me().uid;
  if (!(await confirmSheet({ title: self ? '¿Eliminarte del revisor?' : '¿Eliminar a ' + (x.name || mail) + '?', ok: 'Eliminar', danger: true,
    text: (role === 1 ? 'Dejará de ser administrador y perderá' : 'Perderá') + ' el acceso a todas las revisiones. ' + (x.pending ? '' : 'Sus propuestas se conservan. ') + 'Podría volver a entrar si tiene un enlace de invitación activo.' }))) return;
  try {
    for (const p of d.projects) if (inProject(p, x)) await setAssigned(p, x, false);
    for (const r of d.reviews) {
      if (x.id) await F.deleteDoc(dref('reviews', r.id, 'members', x.id));
      // Sus invitaciones personales sin usar dejan de servir
      if (mail) for (const iv of await getAllDocs(F.query(col('reviews', r.id, 'invites'), F.where('email', '==', mail)))) if (iv.state === 'pending') await F.updateDoc(dref('reviews', r.id, 'invites', iv.id), { state: 'off', offAt: ts() });
    }
    if (mail) await F.deleteDoc(dref('altas', mail));
    if (x.id) {
      for (const j of await getAllDocs(col('users', x.id, 'joined'))) await F.deleteDoc(dref('users', x.id, 'joined', j.id));
      await F.deleteDoc(dref('users', x.id));
    }
    if (role === 1) await setRole(mail, false); // al final: si se elimina a sí mismo, hasta aquí necesita el permiso
    if (self) { location.hash = '#/'; location.reload(); return; }
    toast('Eliminado'); await paint(body);
  } catch (e) { console.error(e); toast('No se pudo eliminar por completo. ¿Ya pegaste las reglas nuevas?', 'err'); await paint(body).catch(() => {}); }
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
    // Quien aún no ha entrado sigue en la lista como revisor
    if (!admin && x.pending) await saveAlta(mail, x.reviews);
    await setRole(mail, admin);
    if (self) { location.reload(); return; }
    toastUndo(admin ? (x.name || mail) + ' ahora es administrador' : (x.name || mail) + ' ahora es revisor', async () => { await setRole(mail, !admin); await paint(body); });
    await paint(body);
  } catch (e) { console.error(e); toast('No se pudo cambiar el rol.', 'err'); }
}

// Asignar proyectos (todas sus revisiones, también las nuevas) y revisiones sueltas
async function assignSheet(x, d, body) {
  const joined = new Set(x.pending ? x.reviews : (await getAllDocs(col('users', x.id, 'joined')).catch(() => [])).map((j) => j.id));
  const projOn = new Set(d.projects.filter((p) => inProject(p, x)).map((p) => p.id));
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
      try { await applyAssign(x, d, joined, projOn, revOn); toast('Guardado'); close(); await paint(body); }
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

// Revisión nueva: quienes tienen asignado todo el proyecto entran también (o quedan anotados si aún no han entrado)
export async function grantToAssigned(p, r) {
  if (!(p.assigned || []).length) return;
  const users = await getAllDocs(col('users'));
  for (const v of p.assigned) {
    try {
      const x = users.find((y) => y.id === v || mailOf(y) === v);
      if (x) await grantReview(x.id, x.name, r);
      else if (v.includes('@')) { const a = await F.getDoc(dref('altas', v)); await saveAlta(v, [...new Set([...(a.data()?.reviews || []), r.id])]); }
    } catch (e) { console.warn(e); }
  }
}

async function setAssigned(p, x, on) {
  // Se lee otra vez por si otro administrador lo cambió mientras tanto
  const cur = ((await F.getDoc(dref('projects', p.id))).data()?.assigned || []).filter((v) => v !== x.id && v !== mailOf(x));
  await F.updateDoc(dref('projects', p.id), { assigned: on ? [...cur, x.id || mailOf(x)] : cur });
}

async function applyAssign(x, d, joined, projOn, revOn) {
  const want = new Set(revOn);
  d.reviews.forEach((r) => { if (projOn.has(r.projectId)) want.add(r.id); });
  if (x.pending) await saveAlta(mailOf(x), d.reviews.filter((r) => want.has(r.id)).map((r) => r.id));
  else for (const r of d.reviews) {
    if (want.has(r.id) && !joined.has(r.id)) await grantReview(x.id, x.name, r);
    else if (!want.has(r.id) && joined.has(r.id)) {
      await F.deleteDoc(dref('reviews', r.id, 'members', x.id)).catch(() => {});
      await F.deleteDoc(dref('users', x.id, 'joined', r.id)).catch(() => {});
    }
  }
  for (const p of d.projects) if (inProject(p, x) !== projOn.has(p.id)) await setAssigned(p, x, projOn.has(p.id));
}
