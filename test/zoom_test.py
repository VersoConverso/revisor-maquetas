# Acercar, alejar y ver toda la maqueta. Correr después de e2e.py.
import sys; sys.path.insert(0,'.')
from lib import *
revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
OK=[]
def ok(c,m): OK.append(c); print(('PASS ' if c else 'FAIL ')+m)
with sync_playwright() as p:
    b=browser(p); ctx,pg,errs=page_for(b,390,844); ctx.set_default_timeout(15000)
    pg.goto(BASE+'?emu=1#/entrar'); pg.fill('input[type=email]','aclarasiones@gmail.com'); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]'); pg.wait_for_selector('text=Proyectos')
    pg.goto(revurl+'/s/L2'); pg.wait_for_selector('.stage-in img'); time.sleep(1)
    lbl=lambda: pg.inner_text('.zlbl').strip()
    vis=lambda: pg.evaluate("(()=>{const s=document.querySelector('.stage').getBoundingClientRect(),i=document.querySelector('.stage-in').getBoundingClientRect(),t=document.querySelector('.toolbar').getBoundingClientRect();return {sh:s.height,ih:i.height,iw:i.width,sw:s.width,stageBottom:s.bottom,tbTop:t.top,vh:innerHeight}})()")
    v=vis(); print(v); ok(lbl()=='Toda','empieza con la maqueta completa («Toda»)')
    ok(v['stageBottom']<=v['tbTop']+1,'la maqueta y las herramientas caben juntas en la pantalla')
    ok(v['ih']<=v['sh']+1,'«Toda» muestra la maqueta completa')
    ok(pg.locator('button[aria-label=Alejar]').is_disabled(),'no se puede alejar más que «Toda» (no se pierde)')
    pg.click('button[aria-label=Acercar]'); time.sleep(.3); ok(lbl()!='Toda','acercar desde «Toda»')
    for _ in range(20): 
        if pg.locator('button[aria-label=Acercar]').is_disabled(): break
        pg.click('button[aria-label=Acercar]'); time.sleep(.1)
    ok(lbl()=='400 %' and pg.locator('button[aria-label=Acercar]').is_disabled(),'tope en 400 %: '+lbl())
    pg.click('.zlbl'); time.sleep(.3); ok(lbl()=='Toda','tocar el porcentaje vuelve a «Toda»')
    pg.click('.zlbl'); time.sleep(.3); ok(lbl()=='100 %','y otra vez, al ancho')
    pg.click('button[aria-label=Acercar]'); time.sleep(.3); z1=lbl()
    # al pasar a la siguiente con la flecha se conserva el zoom
    pg.click('a[aria-label=Siguiente]'); pg.wait_for_selector('.stage-in img'); time.sleep(1); ok(lbl()==z1,'conserva el zoom al pasar a la siguiente: '+z1+' → '+lbl())
    pg.keyboard.press('ArrowLeft'); time.sleep(1.2); ok(lbl()==z1,'y al volver con el teclado: '+lbl())
    # abrir una maqueta desde la lista empieza otra vez completa
    pg.goto(revurl); time.sleep(1); pg.goto(revurl+'/s/E1'); pg.wait_for_selector('.stage-in img'); time.sleep(1); ok(lbl()=='Toda','al abrirla de nuevo empieza completa')
    # marcar sigue cayendo en el lugar correcto con la maqueta chica
    pg.click('button[aria-label="Comentar aquí"]'); box=pg.locator('.stage-in').bounding_box()
    pg.mouse.click(box['x']+box['width']*.5,box['y']+box['height']*.5); pg.wait_for_selector('.sheet'); pg.keyboard.press('Escape'); time.sleep(.3)
    pb=pg.locator('.pin.draft').bounding_box(); cx=pb['x']+pb['width']/2
    ok(abs(cx-(box['x']+box['width']*.5))<20,'el pin queda donde se tocó')
    pg.screenshot(path='/tmp/e2e/21_toda.png')
    # doble clic alterna entre 100 % y «Toda»
    pg.goto(revurl+'/s/L2'); pg.wait_for_selector('.stage-in img'); time.sleep(1.2)
    bx=pg.locator('.stage').bounding_box(); dx,dy=bx['x']+bx['width']/2,bx['y']+bx['height']/3
    pg.mouse.dblclick(dx,dy); time.sleep(.5); ok(lbl()=='100 %','doble clic desde «Toda» pasa a 100 %: '+lbl())
    pg.mouse.dblclick(dx,dy); time.sleep(.5); ok(lbl()=='Toda','doble clic otra vez vuelve a «Toda»: '+lbl())
    pg.click('button[aria-label="Dibujar"]'); pg.mouse.dblclick(dx,dy); time.sleep(.4); ok(lbl()=='Toda','con una herramienta de dibujo el doble clic no cambia el zoom: '+lbl())
    pg.click('button[aria-label="Mover"]')
    # pellizcar con dos dedos (pantalla táctil, dedos casi a la vez y uno detrás del otro)
    ctx2=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True)
    ctx2.add_init_script("try{localStorage.setItem('rm-guia','1')}catch(e){}")
    p2=ctx2.new_page(); ctx2.set_default_timeout(15000)
    p2.goto(BASE+'?emu=1#/entrar'); p2.fill('input[type=email]','aclarasiones@gmail.com'); p2.fill('input[type=password]','secreto123'); p2.click('button[type=submit]'); p2.wait_for_selector('text=Proyectos')
    p2.goto(revurl+'/s/L2'); p2.wait_for_selector('.stage-in img'); time.sleep(1.5)
    cdp=ctx2.new_cdp_session(p2)
    def tp(typ,pts): cdp.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
    bx=p2.locator('.stage').bounding_box(); mx=bx['x']+bx['width']/2; my=bx['y']+bx['height']/2
    l2=lambda: p2.inner_text('.zlbl').strip()
    tp('touchStart',[(mx-30,my),(mx+30,my)])
    for k in range(1,11): tp('touchMove',[(mx-30-k*8,my),(mx+30+k*8,my)]); time.sleep(.02)
    tp('touchEnd',[]); time.sleep(.3)
    ok(l2()!='Toda','pellizcar (dos dedos a la vez) acerca: '+l2())
    zb=p2.evaluate("document.querySelector('.zoombox').getBoundingClientRect().right")
    ok(zb<=390,'la pantalla no se ensancha al acercar (botones a la vista)')
    p2.goto(revurl+'/s/L2'); p2.wait_for_selector('.stage-in img'); time.sleep(1.5); p2.reload(); p2.wait_for_selector('.stage-in img'); time.sleep(1.5)
    tp('touchStart',[(mx-30,my)]); tp('touchMove',[(mx-30,my+8)]); tp('touchStart',[(mx-30,my+8),(mx+30,my)])
    for k in range(1,11): tp('touchMove',[(mx-30-k*8,my+8),(mx+30+k*8,my)]); time.sleep(.02)
    tp('touchEnd',[]); time.sleep(.3)
    ok(l2()!='Toda','pellizcar (un dedo y luego el otro) acerca: '+l2())
    print('ERRS',errs); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK))
