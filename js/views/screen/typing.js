// Escribir el comentario con el teclado del teléfono abierto: la maqueta se queda fija arriba con el pin a la vista,
// se puede recorrer con el dedo, y la caja de texto va pegada al teclado.
import { onLeave } from '../../app.js';

const KEYBOARD = 120; // px: menos que esto es la barra del navegador, no el teclado

export function setupTyping(C) {
  const { S, stage, stageIn, toolbar } = C;
  const vv = window.visualViewport; if (!vv) { C.syncTyping = () => {}; return; }
  const root = document.body;
  let on = false, fullH = vv.height, fullW = vv.width, keepY = 0;
  const writing = () => (S.composing || S.view) && toolbar.contains(document.activeElement) && document.activeElement.matches('textarea, input.field');

  // El pin (o el centro de lo que se veía) queda al centro del espacio libre
  C.showPin = () => {
    if (S.view) { C.showNote(); return; }
    const p = S.draft.pin; if (!p) return;
    stage.scrollTop = p.y * stageIn.offsetHeight - stage.clientHeight / 2;
    stage.scrollLeft = p.x * stageIn.offsetWidth - stage.clientWidth / 2;
  };
  const place = () => {
    const h = toolbar.offsetHeight, top = vv.offsetTop;
    toolbar.style.top = Math.round(top + vv.height - h) + 'px';
    stage.parentElement.style.top = Math.round(top) + 'px';
    stage.style.height = Math.max(60, Math.round(vv.height - h - 16)) + 'px';
  };
  const sync = C.syncTyping = () => {
    if (Math.abs(vv.width - fullW) > 40 && vv.scale === 1) { fullW = vv.width; fullH = vv.height; } // giró el teléfono
    if (!writing()) fullH = Math.max(fullH, vv.height);
    const want = writing() && fullH - vv.height > KEYBOARD;
    if (want && !on) { on = true; keepY = scrollY; root.classList.add('typing'); place(); C.showPin(); return; }
    if (want) { place(); return; }
    if (!on) return;
    on = false; root.classList.remove('typing');
    toolbar.style.top = ''; stage.parentElement.style.top = '';
    C.fitStage(); C.paintEdges(); window.scrollTo(0, keepY);
  };
  C.isTyping = () => on;

  // Tocar la maqueta o un botón no cierra el teclado (ni mueve el botón antes de que cuente el toque)
  const hold = (e) => { if (on && !e.target.closest('textarea, input')) e.preventDefault(); };
  stage.addEventListener('mousedown', hold); toolbar.addEventListener('mousedown', hold);
  const later = () => setTimeout(sync, 0);
  toolbar.addEventListener('focusin', later); toolbar.addEventListener('focusout', later);
  vv.addEventListener('resize', sync); vv.addEventListener('scroll', sync);
  onLeave(() => { vv.removeEventListener('resize', sync); vv.removeEventListener('scroll', sync); root.classList.remove('typing'); });
}
