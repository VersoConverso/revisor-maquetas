# Ajustes personales: × de las ayudas, «Mi cuenta» y que viajen con la cuenta a otro dispositivo. Correr después de e2e.py.
import sys; sys.path.insert(0,'.')
from lib import *
revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
OK=[]
def ok(c,m): OK.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
errs=[]
def device(b,w=360,h=780):
    ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,color_scheme='light',service_workers='block'); ctx.set_default_timeout(12000); pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE+'?emu=1#/entrar'); pg.fill('input[type=email]','isperval@gmail.com'); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]'); pg.wait_for_selector('section.proj'); return pg
def shot(pg): pg.goto(revurl+'/s/L1'); pg.wait_for_selector('.stage-in img'); time.sleep(1)
bg=lambda pg: pg.evaluate("getComputedStyle(document.body).backgroundColor")
with sync_playwright() as p:
    b=browser(p); a=device(b); shot(a)
    ok(a.locator('.sheet').count()==1,'la guía sale la primera vez'); a.keyboard.press('Escape'); time.sleep(.5)
    if a.locator('.sheet').count(): a.locator('.sheet button').last.click(); time.sleep(.5)
    r=a.evaluate("()=>{const h=document.querySelector('.hint').getBoundingClientRect(),x=document.querySelector('.hint-x').getBoundingClientRect();return [x.left-h.left,x.width,h.height]}"); ok(r[0]<4 and r[1]>=44,'la × está a la izquierda %s'%r); a.screenshot(path='/tmp/p_ayuda.png')
    a.click('button[aria-label=Dibujar]'); a.locator('.dot').nth(1).click(); a.click('.wbtn'); a.click('.wpop [aria-label="Más grueso"]'); a.keyboard.press('Escape'); time.sleep(.3)
    h0=a.evaluate("document.querySelector('.stage').clientHeight"); a.click('.hint-x'); time.sleep(.5); ok(a.locator('.hint').count()==0,'la × oculta la ayuda'); a.click('button[aria-label=Mover]'); time.sleep(.3)
    ok(a.locator('.hint').count()==0,'tampoco sale con otra herramienta'); a.screenshot(path='/tmp/p_sin.png')
    a.goto(BASE+'?emu=1#/'); a.wait_for_selector('.avatar'); a.click('.avatar'); a.wait_for_selector('.sheet .switch'); time.sleep(.4); ok(not a.locator('.sheet .switch input').is_checked(),'Mi cuenta dice que están ocultas'); a.screenshot(path='/tmp/p_cuenta.png')
    a.click('.sheet .seg button:has-text("Oscura")'); time.sleep(.6); ok(bg(a)=='rgb(14, 14, 14)','Oscura se aplica al tocarla '+bg(a)); a.screenshot(path='/tmp/p_oscura.png'); time.sleep(.6)
    # otro dispositivo, misma cuenta
    c=device(b); time.sleep(1); ok(bg(c)=='rgb(14, 14, 14)','otro dispositivo: misma apariencia'); shot(c)
    ok(c.locator('.sheet').count()==0,'otro dispositivo: la guía no se repite'); ok(c.locator('.hint').count()==0,'otro dispositivo: ayudas ocultas')
    c.click('button[aria-label=Dibujar]'); time.sleep(.3); ok('on' in c.locator('.dot').nth(1).get_attribute('class') and c.evaluate("()=>{document.querySelector('.wbtn').click();return document.querySelector('.wpop input').value}")=='8','otro dispositivo: mismo color y grosor de trazo')
    c.goto(BASE+'?emu=1#/'); c.wait_for_selector('.avatar'); c.click('.avatar'); c.locator('.sheet .switch input').check(); c.click('.sheet .seg button:has-text("Automática")'); time.sleep(.8); ok(bg(c)=='rgb(255, 255, 255)','Automática sigue al teléfono'); shot(c); ok(c.locator('.hint').count()==1,'el interruptor vuelve a mostrar las ayudas')
    a.reload(); time.sleep(2); ok(bg(a)=='rgb(255, 255, 255)','el primer dispositivo recibe el cambio al abrir')
    # sin poder guardar en la cuenta: queda aquí y se sube después
    a.evaluate("async()=>{const p=await import('./js/prefs.js');await p.setPref('ayudas',false)}"); time.sleep(.5); ok(a.evaluate("Object.keys(JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('rm-prefs-')))).dirty).length")==0,'nada queda pendiente de subir')
    ok(not errs,'sin errores '+str(errs)); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK)); sys.exit(0 if all(OK) else 1)
