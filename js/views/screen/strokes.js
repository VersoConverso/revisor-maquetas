// Trazos de una propuesta: lectura segura y dibujo sobre un canvas
export const parse = (n) => { try { const a = JSON.parse(n.strokes || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
export function paintStrokes(ctx, W, H, strokes, alpha = 1) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const s of strokes) {
    if (!s || !Array.isArray(s.p) || s.p.length < 2) continue;
    const hl = s.t === 'h';
    ctx.globalAlpha = (hl ? 0.35 : 1) * alpha; ctx.strokeStyle = /^#[0-9a-fA-F]{6}$/.test(s.c) ? s.c : '#D1242F';
    ctx.lineWidth = Math.max(1, (hl ? 4 : 1) * (+s.w || 0.005) * W);
    ctx.beginPath(); ctx.moveTo(s.p[0] * W, s.p[1] * H);
    if (s.p.length === 2) ctx.lineTo(s.p[0] * W + 0.1, s.p[1] * H);
    for (let i = 2; i < s.p.length; i += 2) ctx.lineTo(s.p[i] * W, s.p[i + 1] * H);
    ctx.stroke();
  }
  ctx.restore();
}
