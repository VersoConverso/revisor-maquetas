// Utilidades: construir elementos sin innerHTML (todo texto va con textContent), íconos, hojas, avisos, zip, imágenes.

// append ignora null, false y undefined, y acepta listas (así no aparece el texto «null» en pantalla)
const _append = Element.prototype.append;
Element.prototype.append = function (...kids) { return _append.apply(this, kids.flat(2).filter((c) => c != null && c !== false)); };

export function el(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) n.addEventListener(ev, fn);
    else if (k === 'text') n.textContent = v;
    else if (k === 'icon') n.append(icon(v));
    else if (k in n && k !== 'list' && k !== 'form') { try { n[k] = v; } catch { n.setAttribute(k, v); } }
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c)));
  return n;
}
export const $ = (s, r = document) => r.querySelector(s);
export const clear = (n) => { while (n.firstChild) n.removeChild(n.firstChild); return n; };

// Íconos (trazo, estilo Lucide, licencia ISC)
const P = {
  back: 'M19 12H5M12 19l-7-7 7-7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  x: 'M18 6 6 18M6 6l12 12',
  check: 'M20 6 9 17l-5-5',
  pencil: 'M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z',
  highlighter: 'M9 11l-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4',
  eraser: 'M20 20H9L3.6 14.6a2 2 0 0 1 0-2.8l8.8-8.8a2 2 0 0 1 2.8 0l5.8 5.8a2 2 0 0 1 0 2.8L13 20M8 9l7 7',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0ZM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  hand: 'M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-5.9-2.4L3.4 16a2 2 0 0 1 3.2-2.4L8 15',
  undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  redo: 'm15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
  more: 'M12 12h.01M12 5h.01M12 19h.01',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  download: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  upload: 'M12 15V3M7 8l5-5 5 5M5 21h14',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6',
  chevL: 'M15 18l-6-6 6-6',
  chevR: 'M9 18l6-6-6-6',
  up: 'M7 14l5-5 5 5',
  down: 'M7 10l5 5 5-5',
  thumbUp: 'M7 10v12M15 5.9 14 10h5.8a2 2 0 0 1 1.9 2.5l-2.3 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8a2 2 0 0 0 1.8-1.1L12 2a3.1 3.1 0 0 1 3 3.9Z',
  thumbDown: 'M17 14V2M9 18.1 10 14H4.2a2 2 0 0 1-1.9-2.5l2.3-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.8a2 2 0 0 0-1.8 1.1L12 22a3.1 3.1 0 0 1-3-3.9Z',
  msg: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  share: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  clipboard: 'M9 2h6a1 1 0 0 1 1 1v2H8V3a1 1 0 0 1 1-1ZM8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2',
  expand: 'M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  columns: 'M3 3h18v18H3zM12 3v18',
  zoom: 'M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM21 21l-4.3-4.3M11 8v6M8 11h6',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  search: 'M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM21 21l-4.3-4.3',
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0',
  help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01'
};
export function icon(name, size = 20) {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.75'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true'); s.classList.add('ico');
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', P[name] || P.help); s.append(p);
  return s;
}

// Aviso breve
let toastT;
export function toast(msg, kind) {
  let t = $('#toast');
  if (!t) { t = el('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); }
  t.textContent = msg; t.className = 'show' + (kind ? ' ' + kind : '');
  clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 3200);
}

// Aviso con botón «Deshacer» (dura unos segundos)
export function toastUndo(msg, onUndo, ms = 7000) {
  let t = $('#toast');
  if (!t) { t = el('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); }
  t.textContent = '';
  t.append(el('span', { text: msg }), el('button', { type: 'button', class: 'toast-act', text: 'Deshacer', on: { click: async () => {
    clearTimeout(toastT); t.className = '';
    try { await onUndo(); toast('Listo, se deshizo'); } catch (e) { console.error(e); toast('No se pudo deshacer.', 'err'); } } } }));
  t.className = 'show act'; clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, ms);
}

// Hoja desde abajo: sin ×, se cierra tocando fuera o con la barrita
export function sheet(build, { onClose } = {}) {
  const back = el('div', { class: 'sheet-back' });
  const box = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' });
  const grab = el('div', { class: 'grab', title: 'Cerrar' });
  const body = el('div', { class: 'sheet-body' });
  box.append(grab, body); back.append(box);
  const close = () => { back.remove(); document.removeEventListener('keydown', esc); onClose && onClose(); };
  const esc = (e) => { if (e.key === 'Escape' && back === [...document.querySelectorAll('.sheet-back')].pop()) close(); }; // solo la hoja de arriba
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  grab.addEventListener('click', close);
  document.addEventListener('keydown', esc);
  document.body.append(back);
  build(body, close);
  const f = body.querySelector('input,textarea,button'); if (f && matchMedia('(pointer:fine)').matches) f.focus();
  return close;
}
export function confirmSheet({ title, text, ok = 'Aceptar', danger = false }) {
  return new Promise((res) => {
    let done = false;
    sheet((b, close) => {
      b.append(el('h2', { text: title }), text ? el('p', { class: 'muted', text }) : null,
        el('div', { class: 'row end' },
          el('button', { class: 'btn ghost', text: 'Cancelar', on: { click: () => { done = true; close(); res(false); } } }),
          el('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), text: ok, on: { click: () => { done = true; close(); res(true); } } })));
    }, { onClose: () => { if (!done) res(false); } });
  });
}
export function promptSheet({ title, label, value = '', ok = 'Guardar', multiline = false, hint, rows = 4, maxLength = 1000 }) {
  return new Promise((res) => {
    let done = false;
    sheet((b, close) => {
      const inp = el(multiline ? 'textarea' : 'input', { class: 'field', value, rows, maxLength, placeholder: label || '' });
      const go = () => { done = true; close(); res(inp.value.trim()); };
      if (!multiline) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      b.append(el('h2', { text: title }), hint ? el('p', { class: 'muted', text: hint }) : null, inp,
        el('div', { class: 'row end' },
          el('button', { class: 'btn ghost', text: 'Cancelar', on: { click: () => { done = true; close(); res(null); } } }),
          el('button', { class: 'btn primary', text: ok, on: { click: go } })));
      setTimeout(() => inp.focus(), 50);
    }, { onClose: () => { if (!done) res(null); } });
  });
}

// Texto con los códigos de maqueta (L3, E7…) convertidos en enlaces a esa maqueta, si existe en la revisión
export function linkCodes(text, screens, rid) {
  const by = new Map(screens.map((s) => [s.code, s])); const out = []; let last = 0;
  for (const m of String(text).matchAll(/\b[A-Z]{1,3}\d{1,3}\b/g)) {
    const s = by.get(m[0]); if (!s) continue;
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(el('a', { class: 'codelink', href: '#/r/' + rid + '/s/' + s.id, text: m[0], title: s.title })); last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
export const esc2 = (s) => String(s ?? '');
export function fmtDate(ts) {
  const d = ts?.toDate ? ts.toDate() : ts instanceof Date ? ts : null;
  if (!d) return '';
  return d.toLocaleDateString('es', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
}
// Hace cuánto, en corto; después de una semana, la fecha
export function fmtAgo(ts) {
  const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : new Date(), m = Math.floor((Date.now() - d) / 60000);
  if (m < 1) return 'ahora'; if (m < 60) return 'hace ' + m + ' min'; if (m < 1440) return 'hace ' + Math.floor(m / 60) + ' h';
  const days = Math.floor(m / 1440); return days === 1 ? 'hace 1 día' : days < 7 ? 'hace ' + days + ' días' : fmtDate(ts);
}
export function initials(n) { return (n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?'; }
export function randomToken(n = 24) {
  const a = new Uint8Array(n); crypto.getRandomValues(a);
  return [...a].map((b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
}
export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch {
    const ta = el('textarea', { value: t, style: 'position:fixed;opacity:0' }); document.body.append(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {} ta.remove(); return ok;
  }
}
export function download(name, blobOrText, type = 'text/plain') {
  const b = blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type: type + ';charset=utf-8' });
  const a = el('a', { href: URL.createObjectURL(b), download: name }); document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}

// ---------- Imágenes ----------
export function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('imagen')); i.src = src; });
}
export function canvasToBlob(c, type = 'image/jpeg', q = 0.85) { return new Promise((r) => c.toBlob(r, type, q)); }
export function blobToDataURL(b) { return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }
// Reduce a un ancho máximo y devuelve data URL JPEG que cabe en un documento de Firestore
export async function shrinkCanvas(src, maxW = 780, maxBytes = 700000) {
  let w = Math.min(maxW, src.width), h = Math.round(src.height * (w / src.width));
  for (let q = 0.84; ; q -= 0.08) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(src, 0, 0, w, h);
    const url = c.toDataURL('image/jpeg', Math.max(q, 0.45));
    if (url.length * 0.75 <= maxBytes || (q <= 0.5 && w <= 420)) return { url, w, h };
    if (q <= 0.5) { w = Math.round(w * 0.85); h = Math.round(h * 0.85); q = 0.84 + 0.08; }
  }
}
// Huella de la imagen: 48×96 grises en 16 niveles. Sirve para saber si una maqueta cambió, aunque sea un botón.
export const HASH_W = 48, HASH_H = 96;
export function imageHash(src) {
  const c = document.createElement('canvas'); c.width = HASH_W; c.height = HASH_H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, HASH_W, HASH_H);
  x.drawImage(src, 0, 0, HASH_W, HASH_H);
  const d = x.getImageData(0, 0, HASH_W, HASH_H).data; let hex = '';
  for (let i = 0; i < d.length; i += 4) hex += ((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) >> 4).toString(16);
  return hex;
}
// Cuántas celdas difieren al menos 2 niveles (de 16). 999 si no se pueden comparar.
export function hashDistance(a, b) {
  if (!a || !b || a.length !== b.length) return 999;
  let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(parseInt(a[i], 16) - parseInt(b[i], 16)) >= 2) n++;
  return n;
}

// ---------- ZIP sin compresión (los PNG ya vienen comprimidos) ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
export async function makeZip(files) { // files: [{name, data: Uint8Array|Blob|string}]
  const enc = new TextEncoder(); const parts = []; const central = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
    h.setUint16(8, 0, true); h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true); c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true);
    c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name); off += 30 + name.length + data.length;
  }
  const csize = central.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
}

export function slug(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'archivo'; }

// Lleva una tarjeta a la vista completa (entre la barra de arriba y la de herramientas) y la resalta con un brillo suave.
export function focusCard(node) {
  if (!node || !node.isConnected) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const side = node.closest('.side');
  if (side && side.scrollHeight > side.clientHeight + 2 && getComputedStyle(side).overflowY !== 'visible') {
    node.scrollIntoView({ block: node.offsetHeight > side.clientHeight ? 'start' : 'center', behavior: reduce ? 'auto' : 'smooth' });
  } else {
    const top = document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0;
    const tb = document.querySelector('.toolbar');
    const bottom = tb ? tb.getBoundingClientRect().top : innerHeight;
    const avail = bottom - top - 24, r = node.getBoundingClientRect();
    const want = r.height > avail ? top + 12 : top + 12 + (avail - r.height) / 2;
    window.scrollBy({ top: r.top - want, behavior: reduce ? 'auto' : 'smooth' });
  }
  node.classList.remove('flash'); void node.offsetWidth; node.classList.add('flash');
  setTimeout(() => node.classList.remove('flash'), 2600);
}
