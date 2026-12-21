// Al regresar de una maqueta, la revisión vuelve a donde estaba (o a la maqueta desde la que se regresa).
const saved = new Map(); // rid → { tab, y, st }
let from = null;         // última maqueta abierta: { rid, sid }

export const setReturn = (rid, sid) => { from = { rid, sid }; };
export const saveReview = (rid, data) => { saved.set(rid, data); };
// Solo cuenta si se viene de una maqueta de esa revisión, y una sola vez
export function takeReturn(rid) {
  const f = from; from = null;
  return f && f.rid === rid ? { sid: f.sid, ...(saved.get(rid) || {}) } : null;
}
