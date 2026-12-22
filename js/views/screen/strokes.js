// Trazos de una propuesta: lectura segura y dibujo sobre un canvas
import { GROSOR_MAX } from '../../config.js';
export const parse = (n) => { try { const a = JSON.parse(n.strokes || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
// Último color y grosor (1 a 20) de cada herramienta en seis cifras: color y grosor al dibujar, color y grosor al resaltar
export function readTrazo(v) {
  const m = /^([0-4])(\d\d)([0-4])(\d\d)$/.exec(v) || [0, 0, 7, 0, 12], w = (n) => Math.min(GROSOR_MAX, Math.max(1, +n));
  return { pencil: { c: +m[1], w: w(m[2]) }, hl: { c: +m[3], w: w(m[4]) } };
}
const two = (n) => String(n).padStart(2, '0');
export const saveTrazo = (t) => t.pencil.c + two(t.pencil.w) + t.hl.c + two(t.hl.w);
// Pinta los trazos de varias propuestas: groups = [{ strokes, alpha }].
// Los resaltados van todos en una sola capa donde cada uno reemplaza lo que tiene debajo: al encimarse no se vuelven más opacos.
let layer = null;
export function paintStrokes(ctx, W, H, groups) {
  const all = groups.flatMap(({ strokes, alpha = 1 }) => strokes.filter((s) => s && Array.isArray(s.p) && s.p.length >= 2).map((s) => ({ s, alpha })));
  const hls = all.filter((x) => x.s.t === 'h').sort((a, b) => a.alpha - b.alpha); // los atenuados, abajo
  if (hls.length) {
    layer = layer || document.createElement('canvas');
    if (layer.width !== W || layer.height !== H) { layer.width = W; layer.height = H; }
    const lx = layer.getContext('2d'); lx.clearRect(0, 0, W, H);
    for (const { s, alpha } of hls) {
      lx.globalCompositeOperation = 'destination-out'; line(lx, W, H, s, 1);
      lx.globalCompositeOperation = 'source-over'; line(lx, W, H, s, 0.5 * alpha);
    }
    ctx.drawImage(layer, 0, 0);
  }
  for (const { s, alpha } of all) if (s.t !== 'h') line(ctx, W, H, s, alpha);
}
function line(ctx, W, H, s, alpha) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha; ctx.strokeStyle = /^#[0-9a-fA-F]{6}$/.test(s.c) ? s.c : '#D1242F';
  ctx.lineWidth = Math.max(1, (s.t === 'h' ? 4 : 1) * (+s.w || 0.005) * W);
  ctx.beginPath(); ctx.moveTo(s.p[0] * W, s.p[1] * H);
  if (s.p.length === 2) ctx.lineTo(s.p[0] * W + 0.1, s.p[1] * H);
  for (let i = 2; i < s.p.length; i += 2) ctx.lineTo(s.p[i] * W, s.p[i + 1] * H);
  ctx.stroke(); ctx.restore();
}
