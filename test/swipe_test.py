# Deslizar desde las orillas para pasar de maqueta. Correr después de e2e.py.
import sys; sys.path.insert(0,'.')
from lib import *
revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
OK=[]
def ok(c,m): OK.append(c); print(('PASS ' if c else 'FAIL ')+m)
with sync_playwright() as p:
    b=browser(p); ctx,pg,errs=page_for(b); ctx.set_default_timeout(15000)
    pg.goto(BASE+'?emu=1#/entrar'); pg.fill('input[type=email]','aclarasiones@gmail.com'); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]'); pg.wait_for_selector('text=Proyectos')
    here=lambda: pg.evaluate("location.hash.split('?')[0].split('/s/')[1]")
    pg.goto(revurl+'/s/L2'); pg.wait_for_selector('.stage-in img'); time.sleep(.8); ok(here()=='L2','empieza en L2')
    def swipe(x0,x1,y=400):
        pg.mouse.move(x0,y); pg.mouse.down(); 
        for i in range(1,9): pg.mouse.move(x0+(x1-x0)*i/8,y)
        pg.mouse.up(); time.sleep(1.2)
    swipe(20,220); ok(here()=='L1','desliza de la orilla izquierda hacia el centro: maqueta anterior (L1)')
    swipe(370,150); ok(here()=='L2','desliza de la orilla derecha hacia el centro: siguiente (L2)')
    swipe(370,150); ok(here()=='E1','otra vez: E1')
    swipe(370,150); ok(here()=='E1','en la última no pasa nada')
    swipe(20,60); ok(here()=='E1','un deslizamiento corto no cambia')
    # con una herramienta de dibujo no se activa
    pg.click('button[aria-label="Dibujar"]'); swipe(20,220); ok(here()=='E1','con el lápiz, la orilla no cambia de maqueta')
    bx=pg.locator('.stage-in').bounding_box(); swipe(bx['x']+10,bx['x']+bx['width']-10)  # un trazo sobre la maqueta (empieza completa, más angosta)
    pg.click('button[aria-label="Mover"]'); swipe(20,220)
    ok(pg.locator('.sheet:has-text("marcas sin guardar")').count()==1 and here()=='E1','con marcas sin guardar pregunta antes de pasar')
    pg.click('.sheet button:has-text("Pasar")'); time.sleep(1.2); ok(here()=='L2','con Mover sí pasa (anterior de E1 = L2)')
    pg.keyboard.press('ArrowLeft'); time.sleep(1); ok(here()=='L1','flecha del teclado ←')
    # deslizar el recuadro verde de la ayuda
    pg.goto(revurl+'/s/L2'); pg.wait_for_selector('.stage-in img'); time.sleep(.8)
    hb=pg.locator('.toolbar .hint').bounding_box(); hy=hb['y']+hb['height']/2; hx=hb['x']+hb['width']/2
    swipe(hx+80,hx-80,hy); ok(here()=='E1','deslizar el recuadro de ayuda a la izquierda: siguiente (E1)')
    hb=pg.locator('.toolbar .hint').bounding_box(); hy=hb['y']+hb['height']/2
    swipe(hx-80,hx+80,hy); ok(here()=='L2','deslizarlo a la derecha: anterior (L2)')
    pg.click('.toolbar .hint button[aria-label="Maqueta anterior"]'); time.sleep(1); ok(here()=='L1','la flecha del recuadro también pasa de maqueta')
    print('ERRS',errs); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK))
