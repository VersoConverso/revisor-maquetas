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
export function paintStrokes(ctx, W, H, strokes, alpha = 1) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const s of strokes) {
    if (!s || !Array.isArray(s.p) || s.p.length < 2) continue;
    const hl = s.t === 'h';
    ctx.globalAlpha = (hl ? 0.5 : 1) * alpha; ctx.strokeStyle = /^#[0-9a-fA-F]{6}$/.test(s.c) ? s.c : '#D1242F';
    ctx.lineWidth = Math.max(1, (hl ? 4 : 1) * (+s.w || 0.005) * W);
    ctx.beginPath(); ctx.moveTo(s.p[0] * W, s.p[1] * H);
    if (s.p.length === 2) ctx.lineTo(s.p[0] * W + 0.1, s.p[1] * H);
    for (let i = 2; i < s.p.length; i += 2) ctx.lineTo(s.p[i] * W, s.p[i + 1] * H);
    ctx.stroke();
  }
  ctx.restore();
}
