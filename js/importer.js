// Lectura de maquetas desde imágenes o PDF y guardado en Firestore.
import { F, db, dref, col, ts } from './fb.js';
import { loadImage, shrinkCanvas, imageHash, hashDistance, blobToDataURL } from './util.js';

export const CODE_RE = /^[A-Z]{1,3}\d{1,3}$/;

export async function processCanvas(c) {
  const full = await shrinkCanvas(c, 780, 700000);
  const th = await shrinkCanvas(c, 240, 24000);
  return { url: full.url, w: full.w, h: full.h, thumb: th.url, hash: imageHash(c) };
}
export async function processImageFile(file) {
  const img = await loadImage(await blobToDataURL(file));
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
  return { ...(await processCanvas(c)), canvas: c };
}
// «L3 Título.png», «L3_Titulo.png», «L3-Titulo.jpg», «L3.png»
export function parseFileName(name) {
  const base = name.replace(/\.[a-z0-9]+$/i, '');
  const m = base.match(/^([A-Za-z]{1,3}\d{1,3})(?:[\s_\-.]+(.*))?$/);
  if (!m) return { code: '', title: base.replace(/[_]+/g, ' ') };
  return { code: m[1].toUpperCase(), title: (m[2] || '').replace(/[_]+/g, ' ').trim() };
}

// ---------- PDF ----------
async function pdfjs() {
  const lib = await import('./vendor/pdf.min.mjs');
  lib.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;
  return lib;
}
function lines(items, vp) {
  const rows = [];
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue;
    const [, , , , tx, ty] = it.transform; const h = it.height || Math.abs(it.transform[3]) || 10;
    const top = vp.height - ty - h * 0.9, bottom = vp.height - ty + h * 0.25;
    const r = rows.find((x) => Math.abs(x.top - top) < h * 0.5);
    if (r) { r.parts.push({ x: tx, s: it.str }); r.bottom = Math.max(r.bottom, bottom); r.size = Math.max(r.size, h); }
    else rows.push({ top, bottom, size: h, parts: [{ x: tx, s: it.str }] });
  }
  rows.sort((a, b) => a.top - b.top);
  rows.forEach((r) => { r.parts.sort((a, b) => a.x - b.x); r.text = r.parts.map((p) => p.s).join(' ').replace(/\s+/g, ' ').trim(); });
  return rows;
}
export function parseHeader(rows) {
  let code = '', title = '', section = '', i = rows.findIndex((r) => /^[A-Z]{1,3}\d{1,3}(\s|$|[·:\-–])/.test(r.text));
  if (i < 0) return { code, title, section, opens: '', source: '', next: '', headerBottom: 0, part: null };
  const m = rows[i].text.match(/^([A-Z]{1,3}\d{1,3})\s*(?:[·:\-–]\s*)?(.*)$/);
  code = m[1]; let rest = m[2];
  let k = i + 1; let bottom = rows[i].bottom;
  const take = () => { const r = rows[k++]; bottom = Math.max(bottom, r.bottom); return r.text; };
  if (!rest && k < rows.length) { const t = rows[k].text; if (t === t.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(t) && !/^SE ABRE/i.test(t)) section = take(); }
  if (!rest && k < rows.length && !/^Se abre/i.test(rows[k].text)) rest = take();
  // «Se abre: …» y «Origen: …» (opcionales); las líneas que siguen, más chicas y pegadas, son continuación
  const EXTRA = /^(Se abre|Origen|Sigue)\b/i; let opens = '', source = '', next = '';
  while (k < rows.length && rows[k].top < bottom + 30 && EXTRA.test(rows[k].text)) {
    const isSource = /^Origen/i.test(rows[k].text), isNext = /^Sigue/i.test(rows[k].text); let t = take();
    while (k < rows.length && rows[k].top < bottom + 4 && rows[k].size < 12 && !EXTRA.test(rows[k].text)) t += ' ' + take();
    t = t.replace(EXTRA, '').replace(/^\s*:\s*/, '').trim();
    if (isSource) source = t.slice(0, 80); else if (isNext) next = t.slice(0, 500); else opens = t.slice(0, 300);
  }
  title = rest; let part = null;
  const pm = title.match(/\s*\((\d+)\/(\d+)\)\s*$/); if (pm) { part = [+pm[1], +pm[2]]; title = title.replace(pm[0], '').trim(); }
  return { code, title, section, opens, source, next, headerBottom: bottom, part };
}
const mulM = (m, c) => [m[0] * c[0] + m[1] * c[2], m[0] * c[1] + m[1] * c[3], m[2] * c[0] + m[3] * c[2], m[2] * c[1] + m[3] * c[3], m[4] * c[0] + m[5] * c[2] + c[4], m[4] * c[1] + m[5] * c[3] + c[5]];
// Rectángulo (en px del lienzo) de la imagen más grande de la página, o null
async function imageBox(page, vp, lib) {
  const { OPS } = lib; const ol = await page.getOperatorList();
  let ctm = [1, 0, 0, 1, 0, 0]; const stack = []; let best = null;
  for (let i = 0; i < ol.fnArray.length; i++) {
    const fn = ol.fnArray[i], a = ol.argsArray[i];
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
    else if (fn === OPS.transform) ctm = mulM(a, ctm);
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageXObjectRepeat) {
      const pts = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => vp.convertToViewportPoint(ctm[0] * u + ctm[2] * v + ctm[4], ctm[1] * u + ctm[3] * v + ctm[5]));
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
      if (!best || box.w * box.h > best.w * best.h) best = box;
    }
  }
  return best && best.w > vp.width * 0.4 && best.h > 80 ? best : null;
}
export async function readPdf(file, onProgress) {
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  const out = []; let pending = null;
  for (let p = 1; p <= doc.numPages; p++) {
    onProgress && onProgress(p, doc.numPages);
    const page = await doc.getPage(p);
    const vp1 = page.getViewport({ scale: 1 });
    const text = await page.getTextContent();
    const info = parseHeader(lines(text.items, vp1));
    const scale = Math.min(2.2, 1100 / vp1.width); const vp = page.getViewport({ scale });
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: x, viewport: vp }).promise;
    let body = c; const box = await imageBox(page, vp, lib).catch(() => null);
    if (box) { // recorta exactamente la imagen (sin encabezado ni márgenes)
      const bx = Math.max(0, Math.round(box.x)), by = Math.max(0, Math.round(box.y)), bw = Math.min(c.width - bx, Math.round(box.w)), bh = Math.min(c.height - by, Math.round(box.h));
      body = document.createElement('canvas'); body.width = bw; body.height = bh; body.getContext('2d').drawImage(c, bx, by, bw, bh, 0, 0, bw, bh);
    } else if (info.code) { // sin imagen incrustada: quita el encabezado y el blanco sobrante de abajo
      const top = Math.min(c.height - 10, Math.round((info.headerBottom + 8) * scale));
      body = document.createElement('canvas'); body.width = c.width; body.height = c.height - top;
      body.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, top, c.width, c.height - top, 0, 0, c.width, c.height - top);
      body = trimBottom(body);
    }
    const item = { code: info.code, title: info.title, section: info.section, opens: info.opens, source: info.source, next: info.next, canvas: body, page: p };
    if (info.part) {
      if (!pending || pending.code !== info.code) pending = { ...item, parts: [] };
      pending.parts.push(item.canvas);
      if (info.part[0] === info.part[1]) { pending.canvas = stitch(pending.parts); delete pending.parts; out.push(pending); pending = null; }
    } else { if (pending) { pending.canvas = stitch(pending.parts); delete pending.parts; out.push(pending); pending = null; } out.push(item); }
  }
  if (pending) { pending.canvas = stitch(pending.parts); delete pending.parts; out.push(pending); }
  return out;
}
function stitch(parts) {
  const w = parts[0].width, h = parts.reduce((a, c) => a + c.height, 0);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); let y = 0;
  for (const p of parts) { x.drawImage(p, 0, y, w, p.height); y += p.height; } return c;
}
function trimBottom(c) { // quita el blanco sobrante al final (relleno de la página)
  const x = c.getContext('2d', { willReadFrequently: true }); const w = c.width; let y = c.height - 1;
  const row = (yy) => { const d = x.getImageData(0, yy, w, 1).data; for (let i = 0; i < d.length; i += 16) if (d[i] < 250 || d[i + 1] < 250 || d[i + 2] < 250) return false; return true; };
  while (y > 40 && row(y)) y -= 1;
  const h = Math.min(c.height, y + 24); if (h >= c.height - 4) return c;
  const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').drawImage(c, 0, 0); return o;
}

// ---------- Guardado ----------
export const SAME_LIMIT = 2; // celdas (de 4608) que pueden diferir y aún contarse como «igual»
export async function loadHashes(rid) {
  const m = new Map(); const ds = await F.getDocs(col('reviews', rid, 'hashes')); ds.forEach((d) => m.set(d.id, d.data().h)); return m;
}
export function compareTo(existing, hash, hashes) {
  if (!existing) return 'nueva';
  return hashDistance(hashes?.get(existing.id), hash) <= SAME_LIMIT ? 'igual' : 'cambiada';
}
export async function saveScreenImage(rid, sc, r) {
  const b = F.writeBatch(db);
  b.update(dref('reviews', rid, 'screens', sc.id), { thumb: r.thumb, w: r.w, h: r.h, rev: (sc.rev || 1) + 1, changed: true, changedAt: ts(), updatedAt: ts() });
  b.set(dref('reviews', rid, 'shots', sc.id), { img: r.url });
  b.set(dref('reviews', rid, 'hashes', sc.id), { h: r.hash });
  await b.commit();
}
export async function commitRows(rid, rows, existing, onProgress) {
  const by = new Map(existing.map((s) => [s.code, s]));
  let order = existing.reduce((m, s) => Math.max(m, s.order ?? 0), -1) + 1;
  let done = 0, nuevas = 0, cambiadas = 0;
  for (const r of rows) {
    onProgress && onProgress(done, rows.length);
    const ex = by.get(r.code); const b = F.writeBatch(db);
    const base = { code: r.code, title: r.title || r.code, section: r.section || '', thumb: r.thumb, w: r.w, h: r.h, updatedAt: ts(),
      // solo si el archivo los trae; si no, se conserva lo que ya había
      ...(r.opens ? { opens: r.opens } : {}), ...(r.source ? { source: r.source } : {}), ...(r.next ? { next: r.next } : {}) };
    if (ex) { b.update(dref('reviews', rid, 'screens', ex.id), { ...base, rev: (ex.rev || 1) + 1, changed: r.status === 'cambiada', ...(r.status === 'cambiada' ? { changedAt: ts() } : {}) }); cambiadas++; }
    else { b.set(dref('reviews', rid, 'screens', r.code), { ...base, order: order++, rev: 1, changed: false, createdAt: ts() }); nuevas++; }
    b.set(dref('reviews', rid, 'shots', r.code), { img: r.url });
    b.set(dref('reviews', rid, 'hashes', r.code), { h: r.hash });
    await b.commit(); done++;
  }
  onProgress && onProgress(done, rows.length);
  return { nuevas, cambiadas };
}
