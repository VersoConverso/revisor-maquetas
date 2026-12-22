# Color y grosor al dibujar y resaltar. Correr después de e2e.py.
import sys; sys.path.insert(0,'.')
from lib import *
revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
OK=[]
def ok(c,m): OK.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
with sync_playwright() as p:
    b=browser(p); ctx,pg,errs=page_for(b,360,780); ctx.set_default_timeout(12000)
    pg.goto(BASE+'?emu=1#/entrar'); pg.fill('input[type=email]','isperval@gmail.com'); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]'); pg.wait_for_selector('section.proj')
    pg.goto(revurl+'/s/L2'); pg.wait_for_selector('.stage-in img'); time.sleep(.8)
    def line(y):
        r=pg.evaluate("()=>{const r=document.querySelector('.stage-in').getBoundingClientRect();return [r.left,r.top,r.width,r.height]}"); x0=r[0]+r[2]*.2; yy=r[1]+r[3]*y
        pg.mouse.move(x0,yy); pg.mouse.down(); [pg.mouse.move(x0+r[2]*.06*i,yy) for i in range(1,10)]; pg.mouse.up(); time.sleep(.2)
    ok(pg.locator('.inks').count()==0,'sin herramienta de trazo no hay colores')
    pg.click('button[aria-label=Resaltar]'); time.sleep(.2)
    r=pg.evaluate("()=>{const q=s=>document.querySelector(s).getBoundingClientRect();const i=q('.inks'),t=q('button[aria-label=Mover]');return [i.bottom,t.top,...[...document.querySelectorAll('.inks button')].map(b=>b.getBoundingClientRect()).reduce((a,r)=>[Math.min(a[0],r.left),Math.max(a[1],r.right)],[999,0])]}")
    ok(r[0]<=r[1]+1,'los colores están arriba de los controles %s'%r); ok(r[2]>=8 and r[3]<=352,'caben en 360 px')
    ok(pg.locator('.inks .dot').count()==5 and pg.locator('.inks .wbtn').count()==3,'5 colores y 3 grosores')
    line(.25); pg.click('.inks [aria-label=Grueso]'); pg.click('.inks [aria-label=Rosa]'); line(.4)
    pg.click('button[aria-label=Dibujar]'); time.sleep(.2); ok('on' in pg.locator('.inks [aria-label=Medio]').get_attribute('class'),'cada herramienta recuerda su grosor')
    pg.click('.inks [aria-label=Fino]'); line(.55); pg.click('.inks [aria-label=Grueso]'); pg.click('.inks [aria-label=Azul]'); line(.65); pg.screenshot(path='/tmp/i_dibujar.png')
    pg.click('button[aria-label=Resaltar]'); time.sleep(.2); ok('on' in pg.locator('.inks [aria-label=Rosa]').get_attribute('class'),'y su color'); pg.screenshot(path='/tmp/i_resaltar.png')
    pg.click('button:has-text("Guardar propuesta")'); pg.wait_for_selector('.toolbar textarea, .sheet textarea'); pg.locator('.toolbar textarea, .sheet textarea').first.fill('Colores'); pg.locator('.toolbar button:text-is("Guardar"), .sheet button:text-is("Guardar")').first.click(); time.sleep(2)
    st=pg.evaluate("async()=>{const m=await import('./js/store.js');return m.notesOf('L2').filter(n=>n.text==='Colores').map(n=>JSON.parse(n.strokes).map(s=>[s.t,s.c,s.w]))[0]}")
    ok(st==[['h','#FFE500',.012],['h','#FF3DA5',.02],['p','#FF1744',.004],['p','#0091FF',.013]],'se guardan color y grosor de cada trazo '+str(st))
    bad=[e for e in errs if 'PAGEERROR' in e]; ok(not bad,'sin errores '+str(bad)); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK)); sys.exit(0 if all(OK) else 1)
