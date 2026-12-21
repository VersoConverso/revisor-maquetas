// Pin en forma de gota con número. La PUNTA (abajo) es el punto exacto al que se refiere la propuesta:
// el elemento se coloca con left/top en ese punto (ver .pin en app.css).
const NS = 'http://www.w3.org/2000/svg';
export function pinEl(num, { cls = '', label } = {}) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'pin' + (cls ? ' ' + cls : '');
  if (label) b.setAttribute('aria-label', label);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 30 40'); svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', 'M15 39 C15 39 2.5 25.5 2.5 15 A12.5 12.5 0 1 1 27.5 15 C27.5 25.5 15 39 15 39 Z');
  const t = document.createElementNS(NS, 'text');
  t.setAttribute('x', '15'); t.setAttribute('y', '19.5'); t.setAttribute('text-anchor', 'middle'); t.textContent = String(num);
  svg.append(p, t); b.append(svg);
  return b;
}
