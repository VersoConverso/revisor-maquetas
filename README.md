# Revisor de maquetas

Herramienta para que varias personas revisen maquetas (pantallas diseñadas) de una app: marcan sobre la imagen, escriben qué cambiar y votan. Quien administra aprueba lo que sirve y la herramienta arma **un solo mensaje para Claude** con los cambios aprobados.

Sirve para cualquier app y cualquier versión: cada app es un **proyecto** y cada versión del diseño, una **revisión**.

Página: `https://versoconverso.github.io/revisor-maquetas/` (GitHub Pages) · Datos: Firebase `revisor-maquetas` (plan gratis).

## Qué hace

- **Entrar**: solo con **Google**, también quien recibe un enlace de invitación (no se necesita cuenta de Claude).
- **Maquetas** por sección, con buscador, filtros y etiqueta «Cambió» cuando una versión nueva trae una imagen distinta.
- **Proponer cambios** sobre cada maqueta: pin numerado, lápiz, resaltador, borrador (4 colores), ampliar, y un texto con tipo (Cambiar, Quitar, Agregar, Pregunta).
- **Proponer algo nuevo** (pestaña Propuestas), para lo que todavía no tiene maqueta: «Función nueva» o «Falta una maqueta», con título, descripción y maquetas relacionadas. Pasa por la misma aprobación; al aprobar «Falta una maqueta» se agrega a «Maquetas que faltan», y lo aprobado va al mensaje para Claude en la sección «Ideas nuevas».
- **Votos** (de acuerdo / no) y **respuestas** en cada propuesta.
- **Administración** (solo las cuentas de `js/config.js` y `firestore.rules`, con el correo verificado): aprobar, descartar, pedir más detalle, marcar como hecha; ver quién entró; cerrar la revisión (solo lectura); cambiar o apagar el enlace.
- **Mensaje para Claude**: con lo aprobado, arma el texto (con lugar de cada pin y trazos, votos y notas), instrucciones base del proyecto editables, y un `.zip` con las **capturas anotadas** (pines y trazos dibujados) para adjuntar.
- **Cargar maquetas** desde un **PDF** con formato, o desde **imágenes** nombradas con el código. Si el código ya existe, se actualiza la imagen y se marca «Cambió» solo si de verdad cambió; las propuestas se conservan (y se avisa si la maqueta cambió después de una propuesta).
- **Comparar** una maqueta con la misma de otra revisión del proyecto (administración).
- Diseño 2.0 de Conexiones de la Biblia (verde, sans, claro y oscuro automático).

## Puesta en marcha (una sola vez)

1. **Firebase → Authentication → Método de acceso**: activar **Google**. **Anónimo** y **Correo/contraseña** deben quedar **desactivados** (solo se usan en las pruebas con emulador).
2. **Firebase → Authentication → Configuración → Dominios autorizados**: `versoconverso.github.io`.
3. **Firebase → Firestore Database → Reglas**: pegar el contenido de `firestore.rules` y **Publicar**.
4. **GitHub → Settings → Pages**: Source = rama `main`, carpeta `/ (root)`.
5. Las cuentas de administración entran con su cuenta de Google (correo ya verificado por Google). Las reglas exigen correo verificado, así nadie puede hacerse pasar por ellas.

Recomendado: en **Google Cloud → APIs y servicios → Credenciales**, limitar la clave de API del navegador a los sitios `https://versoconverso.github.io/*`, `https://revisor-maquetas.firebaseapp.com/*` y `http://localhost/*`.

Administradores: el dueño fijo es isperval@gmail.com (en `firestore.rules` y `js/config.js`). Los demás se agregan y quitan desde la pantalla **Usuarios** (inicio → «Usuarios»), que guarda `roles/{correo}`; cualquier administrador puede cambiar roles, pero nadie le quita el rol al dueño. Con «+ Usuario» se agrega a alguien por correo antes de que entre (`altas/{correo}`; al entrar se registra en lo que se le asignó) y con el cesto se elimina: pierde rol y accesos, sus propuestas se conservan. Ahí también se asignan proyectos (todas sus revisiones, también las nuevas) y revisiones sueltas a cada revisor, que así entra sin enlace.

## Formato del PDF

Cada página trae **arriba, como texto** (no como imagen):

```
L3                          ← código: 1 a 3 letras + 1 a 3 números (L3, E7, AB12)
LECTURA                     ← sección, en MAYÚSCULAS (opcional)
Lectura (primera vez)       ← título
Se abre: toca el libro...   ← opcional, se ignora
[ la maqueta como imagen, abajo ]
```

- Líneas opcionales debajo del título: `Se abre: …` (qué tocar para llegar), `Sigue: …` (a dónde lleva; los códigos como L2 se vuelven enlaces) y `Origen: …` (nombre de la pantalla en tu archivo de maquetas; solo la ve la administración y va en el mensaje para Claude).
- Si una maqueta se partió en varias páginas, el título termina en `(1/2)`, `(2/2)`… y se unen solas.
- Se recorta exactamente la imagen; el encabezado no entra a la maqueta.
- Páginas sin texto: se leen igual, pero hay que escribir el código a mano en la vista previa.

Para crear un PDF así desde una carpeta de imágenes:

```
pip install reportlab pillow
python3 tools/crear_pdf_maquetas.py CARPETA salida.pdf [--lista maquetas.csv]
```

Las imágenes se llaman `L3 Lectura.png`, `E7_Estudio.jpg`… (código al inicio). `maquetas.csv` (opcional, UTF-8) con columnas `codigo,titulo,seccion,se_abre,sigue,origen`.

**Imágenes sueltas**: se pueden subir directo (varias a la vez) con el código al inicio del nombre.

### Lineamientos para que todo entre solo

1. **Una maqueta por página**, captura de la pantalla a 390 px de ancho y escala 2 (sale de 780 px, el ancho que guarda el Revisor). Las pantallas largas pueden ir completas en una sola página; si pasan de unos 4000 px de alto, mejor partirlas con `(1/2)`, `(2/2)`.
2. **El código es la identidad de la maqueta.** Entre versiones, la misma pantalla conserva su código: así el Revisor la compara y la marca «Cambió» o «Igual», y las propuestas viejas siguen pegadas a ella. No renumerar: una pantalla nueva toma el siguiente número de su sección; una que se quita deja su código sin usar.
3. **Letra de sección fija** (G guía, L lectura, C citas, E estudio…), y la misma sección escrita igual en todas las páginas.
4. **Títulos cortos y en palabras**: sin símbolos como ⋮ o →; el generador los cambia por texto.
5. **«Se abre»**: una línea con qué tocar para llegar a esa pantalla.
6. Para generar: carpeta con `CÓDIGO.png` + `maquetas.csv` en el orden deseado; el PDF sale en el orden de la lista.

## Datos y seguridad (resumen)

```
projects/{pid}                    administración
reviews/{rid}                     administración y quien entró con el enlace
  secret/share                    clave del enlace para invitar (solo administración)
  members/{uid}                   cada quien su registro (entra con la clave del enlace)
  screens/{código}                datos y miniatura de cada maqueta
  shots/{código}                  imagen completa (se pide una por una)
  hashes/{código}                 huella para detectar cambios (solo administración)
  notes/{id}  replies/{id}        propuestas, votos y respuestas (sid «_nuevo» = idea sin maqueta, con title y rel)
users/{uid}  joined/{rid}         perfil y revisiones a las que entró
  avisos/{id}                     avisos de la campana (los escribe quien hizo algo; solo la dueña o el dueño los lee)
admins/{uid}                      id, nombre y correo de cada administrador (cada uno se anota solo; sirve para avisarles)
roles/{correo}                    administradores además del dueño (sin documento = revisor)
```

- Las reglas están en `firestore.rules`. Sin enlace no se ve nada. Quien propone solo edita lo suyo mientras no esté aprobado; los votos son de cada quien; el estado y la nota de administración son solo de administración.
- La clave del enlace vive aparte de la revisión: quien ya entró no ve la clave nueva cuando se cambia el enlace.
- Las propuestas y respuestas se firman con el nombre con que la persona entró a la revisión (las reglas lo comprueban); la administración firma con el suyo.
- Pines, fechas y tamaños de cada campo se validan en las reglas; las fechas las pone el servidor.
- En el mensaje para Claude, el texto de cada persona va entre «» y en un renglón, con un aviso de tratarlo solo como descripción del cambio.
- Las estadísticas registran el tipo de pantalla (p. ej. `r/s`), nunca la dirección completa (que lleva la clave del enlace).
- Todo texto se muestra con `textContent` (nunca `innerHTML`); hay política CSP en `index.html`.
- La configuración de Firebase en `js/config.js` es pública por diseño.
- Avisos (campana, `js/avisos.js`): a la administración, propuesta o idea nueva y respuestas; a quien propuso, le piden detalle, se aprueba o se marca hecha (descartar NO avisa) y le responden; a quienes participaron en otras revisiones del proyecto, revisión nueva (botón en Ajustes, con el enlace para unirse). Las reglas comprueban quién avisa a quién; «Deshacer» quita el aviso. Solo se ven dentro del revisor (y el número en el ícono de la app instalada); avisos en el teléfono con el revisor cerrado necesitarían el plan Blaze.

## Pruebas

```
cd tools && npm install            # solo para pruebas y para reconstruir js/vendor
npx firebase emulators:start --only auth,firestore --project revisor-maquetas   # en la raíz, necesita Java 11+
NODE_PATH=tools/node_modules node test/rules.test.cjs   # 100 pruebas de reglas
cd test && python3 mkimgs.py && python3 e2e.py && python3 e2e2.py && python3 pdf_test.py && python3 e2e.py && python3 undo_test.py && python3 e2e.py && python3 swipe_test.py && python3 zoom_test.py && python3 e2e.py && python3 pin_test.py && python3 e2e.py && python3 ideas_test.py && python3 e2e.py && python3 rename_test.py && python3 e2e.py && python3 avisos_test.py && python3 e2e.py && python3 invite_test.py && python3 e2e.py && python3 users_test.py && python3 e2e.py && python3 return_test.py && python3 full_test.py && python3 e2e.py && python3 prefs_test.py && python3 e2e.py && python3 ink_test.py && python3 e2e.py && python3 bounce_test.py && python3 slide_test.py && python3 e2e.py && python3 viewer_test.py   # (undo_test usa la revisión que deja e2e)
```

(`pip install playwright`, Chrome instalado; las pruebas usan `?emu=1` en localhost para hablar con el emulador.)

## Ideas pendientes

Flujo entre pantallas (qué botón lleva a cuál), cuadrícula comparativa de dos versiones, exportar todas las propuestas a CSV, avisos por correo cuando alguien propone, límite de propuestas por persona, App Check.

## Invitaciones de un solo uso

En Ajustes → «Invitar a una cuenta», la administración escribe el correo de Google de una persona y se crea un enlace `#/invitacion/<revisión>/<clave>` (documento `reviews/{rid}/invites/{clave}`: `email`, `state` = pending | used | off, `by`, `createdAt`). Solo sirve con esa cuenta (correo verificado) y se gasta al entrar: en la misma escritura se crea `members/{uid}` (con `invite`, sin `token`) y la invitación pasa a `used`. La administración puede desactivar las que no se han usado (y deshacerlo) o borrarlas de la lista. El enlace general de la revisión sigue igual.
