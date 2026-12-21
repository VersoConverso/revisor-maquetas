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
    pg.evaluate("localStorage.removeItem('rm-zoom')")
    pg.goto(revurl+'/s/L2'); pg.wait_for_selector('.stage-in img'); time.sleep(1)
    lbl=lambda: pg.inner_text('.zlbl').strip()
    vis=lambda: pg.evaluate("(()=>{const s=document.querySelector('.stage').getBoundingClientRect(),i=document.querySelector('.stage-in').getBoundingClientRect(),t=document.querySelector('.toolbar').getBoundingClientRect();return {sh:s.height,ih:i.height,iw:i.width,sw:s.width,stageBottom:s.bottom,tbTop:t.top,vh:innerHeight}})()")
    v=vis(); print(v); ok(lbl()=='100 %','empieza al ancho (100 %)')
    ok(v['stageBottom']<=v['tbTop']+1,'la maqueta y las herramientas caben juntas en la pantalla')
    pg.click('.zlbl'); time.sleep(.4); v=vis(); print(v)
    ok(lbl()=='Toda' and v['ih']<=v['sh']+1,'«Toda» muestra la maqueta completa')
    ok(pg.locator('button[aria-label=Alejar]').is_disabled(),'no se puede alejar más que «Toda» (no se pierde)')
    pg.click('button[aria-label=Acercar]'); time.sleep(.3); ok(lbl()!='Toda','acercar desde «Toda»')
    for _ in range(20): 
        if pg.locator('button[aria-label=Acercar]').is_disabled(): break
        pg.click('button[aria-label=Acercar]'); time.sleep(.1)
    ok(lbl()=='400 %' and pg.locator('button[aria-label=Acercar]').is_disabled(),'tope en 400 %: '+lbl())
    pg.click('.zlbl'); time.sleep(.3); ok(lbl()=='Toda','tocar el porcentaje vuelve a «Toda»')
    pg.click('.zlbl'); time.sleep(.3); ok(lbl()=='100 %','y otra vez, al ancho')
    pg.click('.zlbl'); time.sleep(.3)
    # se recuerda al pasar a otra maqueta
    pg.goto(revurl+'/s/E1'); pg.wait_for_selector('.stage-in img'); time.sleep(1); ok(lbl()=='Toda','recuerda «Toda» en la siguiente maqueta')
    # marcar sigue cayendo en el lugar correcto con la maqueta chica
    pg.click('button[aria-label="Comentar aquí"]'); box=pg.locator('.stage-in').bounding_box()
    pg.mouse.click(box['x']+box['width']*.5,box['y']+box['height']*.5); pg.wait_for_selector('.sheet'); pg.keyboard.press('Escape'); time.sleep(.3)
    pb=pg.locator('.pin.draft').bounding_box(); cx=pb['x']+pb['width']/2
    ok(abs(cx-(box['x']+box['width']*.5))<20,'el pin queda donde se tocó')
    pg.screenshot(path='/tmp/e2e/21_toda.png')
    print('ERRS',errs); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK))
