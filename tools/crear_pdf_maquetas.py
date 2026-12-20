#!/usr/bin/env python3
"""Crea un PDF de maquetas que el Revisor reconoce solo.

Uso:
  python3 tools/crear_pdf_maquetas.py CARPETA SALIDA.pdf [--lista maquetas.csv]

CARPETA: imágenes (png/jpg/webp) con el código al inicio del nombre: «L3 Lectura.png», «E7_Estudio.jpg».
--lista (opcional): CSV con columnas  codigo,titulo,seccion,se_abre,sigue,origen   (UTF-8; sigue = a qué pantallas lleva, con sus códigos; origen = nombre de la pantalla en tu archivo de maquetas). Lo que ponga ahí manda sobre el nombre del archivo.

Cada página queda así (todo el encabezado es TEXTO real, no imagen):
  L3                      ← código (letras y números, en verde y grande)
  LECTURA                 ← sección (mayúsculas, opcional)
  Lectura (primera vez)   ← título
  Se abre: toca ...       ← opcional (el Revisor lo guarda y vuelve enlaces los códigos: «L2» lleva a L2)
  Sigue: Cita = C1        ← opcional (a dónde lleva; los códigos son enlaces)
  Origen: leyendo2        ← opcional (pantalla de origen; solo la ve la administración y va en el mensaje para Claude)
  [ la maqueta, a todo el ancho ]
Requiere:  pip install reportlab pillow
"""
import csv, io, os, re, sys
from PIL import Image
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase.pdfmetrics import stringWidth

W = 520; M = 20; IW = W - 2 * M
GREEN = HexColor('#1A7F37'); GREY = HexColor('#6B6B6B'); INK = HexColor('#161616')

def wrap(text, font, size, width):
    out, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if stringWidth(t, font, size) > width and cur: out.append(cur); cur = w
        else: cur = t
    return out + ([cur] if cur else [])

# Helvetica del PDF solo trae letras latinas: cambia lo que no cabe (flechas, símbolos) para que el texto se lea igual
CAMBIOS = {'→': '>', '←': '<', '⌄': '', '⋮': 'tres puntos', '✓': 'palomita', '×': 'x', '…': '...', '—': '-', '–': '-'}
def limpio(t):
    for a, b in CAMBIOS.items(): t = t.replace(a, b)
    return ''.join(ch for ch in t if ch.encode('cp1252', 'ignore')).replace('  ', ' ').strip()

def jpeg(im, ancho=780):
    # JPEG a 780 px de ancho (lo que guarda el Revisor): el PDF pesa poco y se ve igual
    if im.width > ancho: im = im.resize((ancho, round(im.height * ancho / im.width)), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=88); b.seek(0); return ImageReader(b)

def leer_lista(ruta):
    d = {}
    if ruta:
        with open(ruta, newline='', encoding='utf-8') as f:
            for r in csv.DictReader(f):
                d[r['codigo'].strip().upper()] = r
    return d

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    lista = None
    if '--lista' in sys.argv: lista = sys.argv[sys.argv.index('--lista') + 1]; args = [a for a in args if a != lista]
    if len(args) != 2: print(__doc__); sys.exit(1)
    carpeta, salida = args
    meta = leer_lista(lista)
    files = sorted(f for f in os.listdir(carpeta) if re.match(r'^[A-Za-z]{1,3}\d{1,3}([\s_\-.].*)?\.(png|jpe?g|webp)$', f, re.I))
    def clave(f):
        m = re.match(r'^([A-Za-z]+)(\d+)', f); return (m.group(1).upper(), int(m.group(2)))
    files.sort(key=clave)
    if meta:  # con lista, el orden de la lista (así quedan por secciones)
        pos = {k: i for i, k in enumerate(meta)}
        files.sort(key=lambda f: pos.get(re.match(r'^([A-Za-z]{1,3}\d{1,3})', f).group(1).upper(), 10**6))
    if not files: print('No encontré imágenes con código al inicio del nombre.'); sys.exit(1)
    c = canvas.Canvas(salida)
    c.setTitle('Maquetas'); c.setAuthor('')
    for f in files:
        m = re.match(r'^([A-Za-z]{1,3}\d{1,3})(?:[\s_\-.]+(.*))?\.\w+$', f)
        code = m.group(1).upper(); title = (m.group(2) or '').replace('_', ' ').strip()
        r = meta.get(code, {}); title = limpio(r.get('titulo') or title or code)
        section = limpio(r.get('seccion') or '').upper(); abre = limpio(r.get('se_abre') or ''); origen = limpio(r.get('origen') or ''); sigue = limpio(r.get('sigue') or '')
        im = Image.open(os.path.join(carpeta, f)).convert('RGB')
        ih = IW * im.height / im.width
        lines_title = wrap(title, 'Helvetica-Bold', 14, IW)
        lines_abre = wrap('Se abre: ' + abre, 'Helvetica', 9.5, IW) if abre else []
        if sigue: lines_abre += wrap('Sigue: ' + sigue, 'Helvetica', 9.5, IW)
        if origen: lines_abre += ['Origen: ' + origen]
        head = 14 + 26 + (12 if section else 0) + 18 * len(lines_title) + 13 * len(lines_abre) + 12
        H = head + ih + M
        c.setPageSize((W, H)); y = H - M
        c.setFont('Helvetica-Bold', 26); c.setFillColor(GREEN); y -= 24; c.drawString(M, y, code)
        if section: c.setFont('Helvetica-Bold', 8.5); c.setFillColor(GREY); y -= 14; c.drawString(M, y, section)
        c.setFont('Helvetica-Bold', 14); c.setFillColor(INK)
        for t in lines_title: y -= 18; c.drawString(M, y, t)
        c.setFont('Helvetica', 9.5); c.setFillColor(GREY)
        for t in lines_abre: y -= 13; c.drawString(M, y, t)
        y -= 14
        c.drawImage(jpeg(im), M, y - ih, IW, ih)
        c.showPage()
        print(code, '·', title)
    c.save(); print('Listo:', salida, '(' + str(len(files)) + ' páginas)')

if __name__ == '__main__': main()
