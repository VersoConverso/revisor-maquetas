// Pruebas de las reglas de Firestore con el emulador (puerto 8080).
// Uso: NODE_PATH=/ruta/node_modules node test/rules.test.cjs
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const fs = require('fs'); const path = require('path');
const { doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, getDocs, serverTimestamp, deleteField } = require('firebase/firestore');
let pass = 0, fail = 0;
async function t(name, p, expectOk) {
  try { await (expectOk ? assertSucceeds(p()) : assertFails(p())); pass++; console.log('PASS', name); }
  catch (e) { fail++; console.log('FAIL', name, '-', String(e.message).split('\n')[0]); }
}
const ok = (n, p) => t(n, p, true), no = (n, p) => t(n, p, false);
(async () => {
  const env = await initializeTestEnvironment({ projectId: 'revisor-maquetas', firestore: { host: '127.0.0.1', port: 8080, rules: fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8') } });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore();
    await setDoc(doc(d, 'reviews/R1'), { name: 'R1', projectName: 'P', shareEnabled: true, locked: false });
    await setDoc(doc(d, 'reviews/R2'), { name: 'R2', projectName: 'P', shareToken: 'viejo', shareEnabled: true, locked: false });
    await setDoc(doc(d, 'reviews/RL'), { name: 'RL', projectName: 'P', shareEnabled: false, locked: true });
    await setDoc(doc(d, 'reviews/R1/secret/share'), { token: 'tok' });
    await setDoc(doc(d, 'reviews/R2/secret/share'), { token: 'tok2' });
    await setDoc(doc(d, 'reviews/RL/secret/share'), { token: 'tokl' });
    for (const r of ['R1', 'RL']) {
      await setDoc(doc(d, `reviews/${r}/screens/L1`), { code: 'L1', title: 'x', order: 0, rev: 1 });
      await setDoc(doc(d, `reviews/${r}/shots/L1`), { img: 'data:image/jpeg;base64,AAAA' });
      await setDoc(doc(d, `reviews/${r}/members/m1`), { name: 'M1', token: 't', anon: true });
      await setDoc(doc(d, `reviews/${r}/members/m2`), { name: 'M2', token: 't', anon: true });
    }
    await setDoc(doc(d, 'reviews/R1/notes/N1'), { sid: 'L1', code: 'L1', uid: 'm1', authorName: 'M1', tipo: 'cambiar', text: 'hola', pin: null, strokes: '[]', status: 'propuesto', votes: {}, rev: 1 });
    await setDoc(doc(d, 'reviews/R1/notes/N2'), { sid: 'L1', code: 'L1', uid: 'm2', authorName: 'M2', tipo: 'cambiar', text: 'otra', pin: null, strokes: '[]', status: 'propuesto', votes: {}, rev: 1 });
    await setDoc(doc(d, 'reviews/R1/notes/NA'), { sid: 'L1', code: 'L1', uid: 'm1', authorName: 'M1', tipo: 'cambiar', text: 'aprobada', pin: null, strokes: '[]', status: 'aprobado', votes: {}, rev: 1 });
    await setDoc(doc(d, 'reviews/RL/notes/NL'), { sid: 'L1', code: 'L1', uid: 'm1', authorName: 'M1', tipo: 'cambiar', text: 'x', pin: null, strokes: '[]', status: 'propuesto', votes: {}, rev: 1 });
    await setDoc(doc(d, 'reviews/R1/notes/N1/replies/RP1'), { uid: 'm2', authorName: 'M2', text: 'r', admin: false });
    await setDoc(doc(d, 'reviews/RL/notes/NL/replies/RPL'), { uid: 'm1', authorName: 'M1', text: 'r', admin: false });
    await setDoc(doc(d, 'projects/P1'), { name: 'P' });
  });
  const anon = (uid) => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  const user = (uid, email, verified) => env.authenticatedContext(uid, { email, email_verified: verified }).firestore();
  const m1 = anon('m1'), m2 = anon('m2'), s = anon('stranger');
  const adm = user('adm', 'aclarasiones@gmail.com', true), adm2 = user('adm2', 'isperval@gmail.com', true);
  const admUnv = user('admU', 'aclarasiones@gmail.com', false), other = user('oth', 'otro@gmail.com', true);
  const note = (o = {}) => ({ sid: 'L1', code: 'L1', uid: 'm1', authorName: 'M1', tipo: 'cambiar', text: 'nueva', pin: { x: .1, y: .2 }, strokes: '[]', status: 'propuesto', votes: {}, rev: 1, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...o });

  // --- sin acceso ---
  await no('sin sesión no lee la revisión', () => getDoc(doc(env.unauthenticatedContext().firestore(), 'reviews/R1')));
  await no('persona ajena no lee la revisión', () => getDoc(doc(s, 'reviews/R1')));
  await no('persona ajena no lee maquetas', () => getDoc(doc(s, 'reviews/R1/screens/L1')));
  await no('persona ajena no lee imágenes', () => getDoc(doc(s, 'reviews/R1/shots/L1')));
  await no('persona ajena no lee notas', () => getDocs(collection(s, 'reviews/R1/notes')));
  await no('persona ajena no crea notas', () => setDoc(doc(s, 'reviews/R1/notes/Z'), note({ uid: 'stranger' })));
  // --- unirse con el enlace ---
  await no('unirse con token incorrecto', () => setDoc(doc(s, 'reviews/R1/members/stranger'), { name: 'S', token: 'mal', anon: true, joinedAt: serverTimestamp() }));
  await no('unirse a revisión con enlace apagado', () => setDoc(doc(anon('s2'), 'reviews/RL/members/s2'), { name: 'S', token: 'tokl', anon: true, joinedAt: serverTimestamp() }));
  await no('unirse en nombre de otra persona', () => setDoc(doc(s, 'reviews/R1/members/m1'), { name: 'S', token: 'tok', anon: true, joinedAt: serverTimestamp() }));
  await no('unirse con campos de más', () => setDoc(doc(s, 'reviews/R1/members/stranger'), { name: 'S', token: 'tok', anon: true, role: 'admin' }));
  await no('unirse sin nombre', () => setDoc(doc(s, 'reviews/R1/members/stranger'), { name: '', token: 'tok', anon: true }));
  await no('unirse con la clave vieja que quedó dentro de la revisión', () => setDoc(doc(anon('s3'), 'reviews/R2/members/s3'), { name: 'S', token: 'viejo', anon: true, joinedAt: serverTimestamp() }));
  await no('persona ajena no lee la clave del enlace', () => getDoc(doc(s, 'reviews/R1/secret/share')));
  await ok('unirse con token correcto', () => setDoc(doc(s, 'reviews/R1/members/stranger'), { name: 'Sol', token: 'tok', anon: true, joinedAt: serverTimestamp() }));
  await ok('ya integrante lee la revisión', () => getDoc(doc(s, 'reviews/R1')));
  await no('integrante de R1 no lee R2', () => getDoc(doc(s, 'reviews/R2')));
  await ok('integrante guarda su acceso rápido', () => setDoc(doc(s, 'users/stranger/joined/R1'), { name: 'R1', projectName: 'P', joinedAt: serverTimestamp() }));
  await no('acceso rápido a revisión donde no es integrante', () => setDoc(doc(s, 'users/stranger/joined/R2'), { name: 'R2', projectName: 'P', joinedAt: serverTimestamp() }));
  await no('lee el perfil de otra persona', () => getDoc(doc(m1, 'users/m2')));
  await no('perfil con un correo que no es el suyo', () => setDoc(doc(m1, 'users/m1'), { name: 'M1', email: 'isperval@gmail.com', updatedAt: serverTimestamp() }));
  await no('perfil con nombre enorme', () => setDoc(doc(m1, 'users/m1'), { name: 'x'.repeat(61), email: '', updatedAt: serverTimestamp() }));
  await ok('lee y escribe su perfil', () => setDoc(doc(m1, 'users/m1'), { name: 'M1', email: '', updatedAt: serverTimestamp() }));
  // --- integrantes ---
  await ok('integrante lee maquetas, imágenes y notas', async () => { await getDoc(doc(m1, 'reviews/R1/screens/L1')); await getDoc(doc(m1, 'reviews/R1/shots/L1')); await getDocs(collection(m1, 'reviews/R1/notes')); });
  await no('integrante no modifica la revisión', () => updateDoc(doc(m1, 'reviews/R1'), { shareToken: 'mio' }));
  await no('integrante no cambia maquetas', () => updateDoc(doc(m1, 'reviews/R1/screens/L1'), { title: 'z' }));
  await no('integrante no cambia imágenes', () => setDoc(doc(m1, 'reviews/R1/shots/L1'), { img: 'data:image/jpeg;base64,BBBB' }));
  await no('integrante no lee huellas', () => getDoc(doc(m1, 'reviews/R1/hashes/L1')));
  await no('integrante no lee proyectos', () => getDoc(doc(m1, 'projects/P1')));
  await no('integrante no lista a los demás integrantes', () => getDocs(collection(m1, 'reviews/R1/members')));
  await no('integrante no lee a otro integrante', () => getDoc(doc(m1, 'reviews/R1/members/m2')));
  await ok('integrante lee su propio registro', () => getDoc(doc(m1, 'reviews/R1/members/m1')));
  await no('integrante no lee la clave del enlace', () => getDoc(doc(m1, 'reviews/R1/secret/share')));
  await ok('integrante cambia su nombre', () => updateDoc(doc(m2, 'reviews/R1/members/m2'), { name: 'Nuevo' }));
  await no('integrante cambia su token', () => updateDoc(doc(m1, 'reviews/R1/members/m1'), { token: 'otro' }));
  // --- notas ---
  await ok('crea propuesta', () => setDoc(doc(m1, 'reviews/R1/notes/C1'), note()));
  await no('crea propuesta ya aprobada', () => setDoc(doc(m1, 'reviews/R1/notes/C2'), note({ status: 'aprobado' })));
  await no('crea propuesta a nombre de otra persona', () => setDoc(doc(m1, 'reviews/R1/notes/C3'), note({ uid: 'm2' })));
  await no('crea propuesta con tipo inventado', () => setDoc(doc(m1, 'reviews/R1/notes/C4'), note({ tipo: 'hackear' })));
  await no('crea propuesta con texto enorme', () => setDoc(doc(m1, 'reviews/R1/notes/C5'), note({ text: 'x'.repeat(2001) })));
  await no('crea propuesta con trazos enormes', () => setDoc(doc(m1, 'reviews/R1/notes/C6'), note({ strokes: 'x'.repeat(60001) })));
  await no('crea propuesta con campo extra', () => setDoc(doc(m1, 'reviews/R1/notes/C7'), note({ adminNote: 'ya' })));
  await no('crea propuesta con votos falsos', () => setDoc(doc(m1, 'reviews/R1/notes/C8'), note({ votes: { m2: 1 } })));
  await no('crea propuesta en maqueta inexistente', () => setDoc(doc(m1, 'reviews/R1/notes/C9'), note({ sid: 'ZZ' })));
  await no('crea propuesta firmada con otro nombre', () => setDoc(doc(m1, 'reviews/R1/notes/C10'), note({ authorName: 'Ismael' })));
  await no('crea propuesta con pin fuera de la imagen', () => setDoc(doc(m1, 'reviews/R1/notes/C11'), note({ pin: { x: 5, y: .2 } })));
  await no('crea propuesta con pin con datos de más', () => setDoc(doc(m1, 'reviews/R1/notes/C12'), note({ pin: { x: .1, y: .2, z: 'x'.repeat(5000) } })));
  await no('crea propuesta con fecha inventada', () => setDoc(doc(m1, 'reviews/R1/notes/C13'), note({ createdAt: new Date(2099, 0, 1) })));
  await ok('crea propuesta sin pin', () => setDoc(doc(m1, 'reviews/R1/notes/C14'), note({ pin: null })));
  await no('crea propuesta en revisión cerrada', () => setDoc(doc(m1, 'reviews/RL/notes/C1'), note()));
  await ok('edita su propuesta', () => updateDoc(doc(m1, 'reviews/R1/notes/N1'), { text: 'editada', updatedAt: serverTimestamp() }));
  await no('edita su propuesta con pin inválido', () => updateDoc(doc(m1, 'reviews/R1/notes/N1'), { pin: { x: 'a', y: 1 }, updatedAt: serverTimestamp() }));
  await no('edita la propuesta de otra persona', () => updateDoc(doc(m1, 'reviews/R1/notes/N2'), { text: 'robada' }));
  await no('se aprueba a sí mismo', () => updateDoc(doc(m1, 'reviews/R1/notes/N1'), { status: 'aprobado' }));
  await no('escribe nota de administración', () => updateDoc(doc(m1, 'reviews/R1/notes/N1'), { adminNote: 'ok' }));
  await no('cambia el autor', () => updateDoc(doc(m1, 'reviews/R1/notes/N1'), { uid: 'm2' }));
  await no('edita propuesta ya aprobada', () => updateDoc(doc(m1, 'reviews/R1/notes/NA'), { text: 'cambio tardío' }));
  await no('edita en revisión cerrada', () => updateDoc(doc(m1, 'reviews/RL/notes/NL'), { text: 'tarde' }));
  await ok('vota con su propio voto', () => updateDoc(doc(m2, 'reviews/R1/notes/N1'), { 'votes.m2': 1 }));
  await no('vota con el voto de otra persona', () => updateDoc(doc(m2, 'reviews/R1/notes/N1'), { 'votes.m1': 1 }));
  await no('vota con un valor raro', () => updateDoc(doc(m2, 'reviews/R1/notes/N1'), { 'votes.m2': 50 }));
  await no('vota y edita a la vez', () => updateDoc(doc(m2, 'reviews/R1/notes/N1'), { 'votes.m2': 1, text: 'x' }));
  await ok('quita su voto', () => updateDoc(doc(m2, 'reviews/R1/notes/N1'), { 'votes.m2': deleteField() }));
  await no('vota en revisión cerrada', () => updateDoc(doc(m2, 'reviews/RL/notes/NL'), { 'votes.m2': 1 }));
  await ok('borra su propuesta', () => deleteDoc(doc(m1, 'reviews/R1/notes/C1')));
  // --- ideas nuevas (sin maqueta) ---
  const idea = (o = {}) => note({ sid: '_nuevo', code: '', tipo: 'funcion', title: 'Compartir como imagen', rel: 'L1', text: 'Sería útil', pin: null, strokes: '[]', ...o });
  await ok('propone una función nueva', () => setDoc(doc(m1, 'reviews/R1/notes/I1'), idea()));
  await ok('propone una maqueta que falta, sin relacionadas', () => setDoc(doc(m1, 'reviews/R1/notes/I2'), (({ rel, ...x }) => x)(idea({ tipo: 'falta', title: 'Ajustes de avisos' }))));
  await no('idea sin título', () => setDoc(doc(m1, 'reviews/R1/notes/I3'), idea({ title: '' })));
  await no('idea con título enorme', () => setDoc(doc(m1, 'reviews/R1/notes/I4'), idea({ title: 'x'.repeat(121) })));
  await no('idea con tipo de maqueta (cambiar)', () => setDoc(doc(m1, 'reviews/R1/notes/I5'), idea({ tipo: 'cambiar' })));
  await no('idea con pin', () => setDoc(doc(m1, 'reviews/R1/notes/I6'), idea({ pin: { x: .1, y: .1 } })));
  await no('idea con trazos', () => setDoc(doc(m1, 'reviews/R1/notes/I7'), idea({ strokes: '[{"p":[]}]' })));
  await no('idea con relacionadas enormes', () => setDoc(doc(m1, 'reviews/R1/notes/I8'), idea({ rel: 'x'.repeat(201) })));
  await no('idea ya aprobada', () => setDoc(doc(m1, 'reviews/R1/notes/I9'), idea({ status: 'aprobado' })));
  await no('idea firmada con otro nombre', () => setDoc(doc(m1, 'reviews/R1/notes/I10'), idea({ authorName: 'Ismael' })));
  await no('idea en revisión cerrada', () => setDoc(doc(m1, 'reviews/RL/notes/I1'), idea()));
  await no('propuesta de maqueta con título (campo de idea)', () => setDoc(doc(m1, 'reviews/R1/notes/I11'), note({ title: 'x' })));
  await no('propuesta de maqueta con tipo de idea', () => setDoc(doc(m1, 'reviews/R1/notes/I12'), note({ tipo: 'funcion' })));
  await ok('edita su idea (título y relacionadas)', () => updateDoc(doc(m1, 'reviews/R1/notes/I1'), { title: 'Otra', rel: 'L1, E1', tipo: 'falta', updatedAt: serverTimestamp() }));
  await no('edita su idea con tipo de maqueta', () => updateDoc(doc(m1, 'reviews/R1/notes/I1'), { tipo: 'cambiar', updatedAt: serverTimestamp() }));
  await no('edita su idea dejando el título vacío', () => updateDoc(doc(m1, 'reviews/R1/notes/I1'), { title: '', updatedAt: serverTimestamp() }));
  await no('agrega título a una propuesta de maqueta', () => updateDoc(doc(m1, 'reviews/R1/notes/N1'), { title: 'x', updatedAt: serverTimestamp() }));
  await no('edita la idea de otra persona', () => updateDoc(doc(m2, 'reviews/R1/notes/I1'), { title: 'robada', updatedAt: serverTimestamp() }));
  await ok('otra persona vota la idea', () => updateDoc(doc(m2, 'reviews/R1/notes/I1'), { 'votes.m2': 1 }));
  await ok('admin aprueba la idea', () => updateDoc(doc(adm, 'reviews/R1/notes/I2'), { status: 'aprobado' }));
  await no('borra la de otra persona', () => deleteDoc(doc(m1, 'reviews/R1/notes/N2')));
  await no('borra su propuesta ya aprobada', () => deleteDoc(doc(m1, 'reviews/R1/notes/NA')));
  // --- respuestas ---
  await ok('responde', () => addDoc(collection(m1, 'reviews/R1/notes/N1/replies'), { uid: 'm1', authorName: 'M1', text: 'sí', admin: false, createdAt: serverTimestamp() }));
  await no('responde como administración', () => addDoc(collection(m1, 'reviews/R1/notes/N1/replies'), { uid: 'm1', authorName: 'M1', text: 'sí', admin: true, createdAt: serverTimestamp() }));
  await no('responde a nombre de otra persona', () => addDoc(collection(m1, 'reviews/R1/notes/N1/replies'), { uid: 'm2', authorName: 'M2', text: 'sí', admin: false }));
  await no('responde firmando con otro nombre', () => addDoc(collection(m1, 'reviews/R1/notes/N1/replies'), { uid: 'm1', authorName: 'Ismael', text: 'sí', admin: false, createdAt: serverTimestamp() }));
  await no('responde vacío', () => addDoc(collection(m1, 'reviews/R1/notes/N1/replies'), { uid: 'm1', authorName: 'M1', text: '', admin: false }));
  await no('responde en revisión cerrada', () => addDoc(collection(m1, 'reviews/RL/notes/NL/replies'), { uid: 'm1', authorName: 'M1', text: 'x', admin: false }));
  await no('borra respuesta de otra persona', () => deleteDoc(doc(m1, 'reviews/R1/notes/N1/replies/RP1')));
  await no('borra su respuesta en revisión cerrada', () => deleteDoc(doc(m1, 'reviews/RL/notes/NL/replies/RPL')));
  await ok('borra su respuesta', () => deleteDoc(doc(m2, 'reviews/R1/notes/N1/replies/RP1')));
  await no('persona ajena no lee respuestas', () => getDocs(collection(anon('zz'), 'reviews/R1/notes/N1/replies')));
  // --- administración ---
  await ok('admin lee todo', async () => { await getDoc(doc(adm, 'reviews/R2')); await getDocs(collection(adm, 'reviews/R1/members')); await getDoc(doc(adm, 'projects/P1')); });
  await ok('admin lee y cambia la clave del enlace', async () => { await getDoc(doc(adm, 'reviews/R1/secret/share')); await setDoc(doc(adm, 'reviews/R2/secret/share'), { token: 'tok2' }); });
  await ok('segundo admin también', () => getDoc(doc(adm2, 'reviews/R2')));
  await ok('admin crea proyecto', () => setDoc(doc(adm, 'projects/P2'), { name: 'Nuevo' }));
  await ok('admin crea revisión', () => setDoc(doc(adm, 'reviews/R9'), { name: 'R9', shareToken: 'z', shareEnabled: true, locked: false }));
  await ok('admin aprueba', () => updateDoc(doc(adm, 'reviews/R1/notes/N2'), { status: 'aprobado' }));
  await ok('admin pide detalle', () => updateDoc(doc(adm, 'reviews/R1/notes/N2'), { status: 'detalle', adminNote: '¿cuál?' }));
  await no('admin con estado inventado', () => updateDoc(doc(adm, 'reviews/R1/notes/N2'), { status: 'dios' }));
  await no('admin cambia autor', () => updateDoc(doc(adm, 'reviews/R1/notes/N2'), { uid: 'adm' }));
  await ok('admin propone y responde sin ser integrante', async () => { await setDoc(doc(adm, 'reviews/R1/notes/AD1'), note({ uid: 'adm', authorName: 'Aclara' })); await addDoc(collection(adm, 'reviews/R1/notes/AD1/replies'), { uid: 'adm', authorName: 'Aclara', text: 'ok', admin: true, createdAt: serverTimestamp() }); });
  await ok('admin sube imagen', () => setDoc(doc(adm, 'reviews/R1/shots/L2'), { img: 'data:image/jpeg;base64,CCCC' }));
  await no('admin sube imagen que no es imagen', () => setDoc(doc(adm, 'reviews/R1/shots/L3'), { img: 'https://malo.example/x.png' }));
  await no('admin sube imagen demasiado grande', () => setDoc(doc(adm, 'reviews/R1/shots/L3'), { img: 'data:image/jpeg;base64,' + 'A'.repeat(990000) }));
  await ok('admin guarda y lee huellas', async () => { await setDoc(doc(adm, 'reviews/R1/hashes/L1'), { h: 'abc' }); await getDoc(doc(adm, 'reviews/R1/hashes/L1')); });
  await ok('admin borra una propuesta ajena', () => deleteDoc(doc(adm, 'reviews/R1/notes/N2')));
  await no('admin con correo sin verificar', () => getDoc(doc(admUnv, 'reviews/R2')));
  await no('admin sin verificar no crea proyectos', () => setDoc(doc(admUnv, 'projects/P3'), { name: 'x' }));
  await no('correo verificado que no es de administración', () => getDoc(doc(other, 'reviews/R2')));
  await no('correo verificado ajeno no crea proyectos', () => setDoc(doc(other, 'projects/P3'), { name: 'x' }));
  await no('invitado anónimo no crea proyectos', () => setDoc(doc(m1, 'projects/P3'), { name: 'x' }));
  await no('invitado anónimo no crea revisiones', () => setDoc(doc(m1, 'reviews/R10'), { name: 'x', shareToken: 'z', shareEnabled: true }));
  await ok('admin cierra la revisión y los demás ya no escriben', () => updateDoc(doc(adm, 'reviews/R1'), { locked: true }));
  await no('tras cerrar, integrante no propone', () => setDoc(doc(m1, 'reviews/R1/notes/C20'), note()));
  await ok('tras cerrar, admin sigue revisando', () => updateDoc(doc(adm, 'reviews/R1/notes/N1'), { status: 'aprobado' }));
  console.log(`\nRESUMEN reglas: ${pass} bien, ${fail} mal`);
  await env.cleanup(); process.exit(fail ? 1 : 0);
})();
