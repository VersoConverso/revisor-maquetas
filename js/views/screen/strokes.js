// Trazos de una propuesta: lectura segura y dibujo sobre un canvas
export const parse = (n) => { try { const a = JSON.parse(n.strokes || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
// Último color y grosor de cada herramienta, en cuatro cifras: color y grosor al dibujar, color y grosor al resaltar
export function readTrazo(v) {
  const m = (/^[0-4][0-2][0-4][0-2]$/.test(v) ? v : '0101').split('').map(Number);
  return { pencil: { c: m[0], w: m[1] }, hl: { c: m[2], w: m[3] } };
}
export const saveTrazo = (t) => '' + t.pencil.c + t.pencil.w + t.hl.c + t.hl.w;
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
