# Tocar el nombre del proyecto, regresar al mismo lugar de la lista y escribir con el teclado abierto. Correr después de e2e.py.
# El teclado se simula encogiendo visualViewport (Chrome de escritorio no lo abre).
import sys; sys.path.insert(0,'.')
from lib import *
revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
OK=[]
def ok(c,m): OK.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
FAKE="""(()=>{const t=new EventTarget();let h=null,top=0;Object.defineProperties(t,{height:{get:()=>h??innerHeight},width:{get:()=>innerWidth},offsetTop:{get:()=>top},offsetLeft:{get:()=>0},scale:{get:()=>1}});
Object.defineProperty(window,'visualViewport',{value:t,configurable:true});window.__kb=(a,b=0)=>{h=a;top=b;t.dispatchEvent(new Event('resize'))}})()"""
with sync_playwright() as p:
    b=browser(p); ctx=b.new_context(viewport={'width':360,'height':780},device_scale_factor=2,has_touch=True,is_mobile=True); ctx.set_default_timeout(15000)
    ctx.add_init_script("try{localStorage.setItem('rm-guia','1')}catch(e){}"); ctx.add_init_script(FAKE)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE+'?emu=1#/entrar'); pg.fill('input[type=email]','isperval@gmail.com'); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]'); pg.wait_for_selector('section.proj')
    # 1 nombre del proyecto
    pg.click('.proj-name'); pg.wait_for_selector('#pj-base'); pg.screenshot(path='/tmp/r_proyecto.png')
    pg.fill('#pj-name','Biblia tocada'); pg.fill('#pj-base','Textos cortos.'); pg.click('.sheet button:has-text("Guardar")')
    pg.wait_for_selector('.proj-name:has-text("Biblia tocada")'); ok(True,'tocar el nombre permite cambiarlo')
    pg.click('.proj-name'); ok(pg.input_value('#pj-base')=='Textos cortos.','las instrucciones base quedan guardadas'); pg.keyboard.press('Escape'); time.sleep(.4)
    # 2 regresar: lista larga (mosaicos altos para que haya qué recorrer)
    pg.goto(revurl); pg.wait_for_selector('.tile'); pg.evaluate("const c=new CSSStyleSheet();c.replaceSync('.tile{min-height:560px}');document.adoptedStyleSheets=[c]")
    n=pg.locator('.tile').count(); sids=pg.eval_on_selector_all('.tile','e=>e.map(x=>x.dataset.sid)'); print('maquetas',n,sids)
    ok('Biblia tocada' in pg.inner_text('.topbar'),'la revisión muestra el nombre nuevo')
    pg.evaluate('scrollTo(0,500)'); time.sleep(.2); y=pg.evaluate('scrollY'); ok(y>300,'la lista se recorrió (%d)'%y)
    vis="s=>{const r=document.querySelector('.tile[data-sid=\"'+s+'\"]').getBoundingClientRect();return [r.top,r.bottom,innerHeight]}"
    sid=pg.evaluate("[...document.querySelectorAll('.tile')].find(t=>{const r=t.getBoundingClientRect();return r.bottom>200&&r.top<innerHeight-200})?.dataset.sid"); print('visible',sid)
    def enter(s): pg.evaluate("s=>document.querySelector('.tile[data-sid=\"'+s+'\"]').click()",s); pg.wait_for_selector('.stage-in img'); time.sleep(.8)
    enter(sid or sids[-1]); pg.click('a[aria-label=Volver]'); pg.wait_for_selector('.tile'); time.sleep(.6)
    y2=pg.evaluate('scrollY'); ok(abs(y2-y)<3,'con la flecha, la lista queda donde estaba (%d → %d)'%(y,y2))
    pg.evaluate('scrollTo(0,450)'); time.sleep(.2); y=pg.evaluate('scrollY'); enter(sid or sids[-1]); pg.go_back(); pg.wait_for_selector('.tile'); time.sleep(.6)
    y2=pg.evaluate('scrollY'); r=pg.evaluate(vis,sid or sids[-1]); ok(abs(y2-y)<3,'con regresar del sistema también (%d → %d)'%(y,y2))
    pg.evaluate('scrollTo(0,0)'); time.sleep(.2); enter(sids[0])
    for s in sids[1:]: pg.click('a[aria-label=Siguiente]'); time.sleep(.9)
    pg.go_back(); pg.wait_for_selector('.tile'); time.sleep(.6)
    r=pg.evaluate(vis,sids[-1]); ok(r[0]>=56 and r[1]<=r[2]+1,'tras pasar a otra maqueta, regresar una vez vuelve a la lista con esa a la vista %s'%r)
    # 3 pin arriba y teclado
    pg.goto(revurl+'/s/'+sids[0]); pg.wait_for_selector('.stage-in img'); time.sleep(1)
    pg.click('button[aria-label="Comentar aquí"]'); time.sleep(.3); bx=pg.locator('.stage-in').bounding_box()
    pg.mouse.click(bx['x']+bx['width']*.6,bx['y']+bx['height']*.03); pg.wait_for_selector('.composer'); time.sleep(.4)
    inside="()=>{const a=document.querySelector('.pin.draft').getBoundingClientRect(),s=document.querySelector('.stage').getBoundingClientRect();return a.top>=s.top-1&&a.bottom<=s.bottom+1}"
    ok(pg.evaluate(inside),'el pin puesto hasta arriba se ve completo'); pg.screenshot(path='/tmp/r_pin.png')
    pg.click('button[aria-label=Mover]'); pg.tap('.composer textarea'); pg.evaluate('__kb(430,250)'); time.sleep(.4); pg.screenshot(path='/tmp/r_teclado.png')
    box="()=>{const f=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.top,r.bottom]};return {st:f('.stage'),tb:f('.toolbar'),tx:f('.composer textarea'),g:f('.toolbar .btn.primary')}}"
    g=pg.evaluate(box); print(g)
    ok(g['st'][0]>=250 and g['st'][1]<=g['tb'][0]+1 and abs(g['tb'][1]-680)<=2,'con teclado: maqueta arriba y caja pegada al teclado')
    ok(g['tx'][0]>=250 and g['g'][1]<=680 and pg.evaluate(inside),'se ven a la vez el pin, el texto y Guardar')
    pg.keyboard.type('Quitar esto')
    cdp=ctx.new_cdp_session(pg); s0=pg.evaluate("document.querySelector('.stage').scrollTop"); mx=(g['st'][0]+g['st'][1])/2
    def tp(t,pts): cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':yy} for x,yy in pts]})
    tp('touchStart',[(120,mx+50)]); [tp('touchMove',[(120,mx+50-i*12)]) or time.sleep(.03) for i in range(1,9)]; tp('touchEnd',[]); time.sleep(.5)
    s1=pg.evaluate("document.querySelector('.stage').scrollTop"); g2=pg.evaluate(box); foc=pg.evaluate("document.activeElement.tagName")
    ok(s1>s0+20 and g2['tx']==g['tx'] and foc=='TEXTAREA','la maqueta se recorre con el dedo y la caja sigue ahí (%d → %d, %s)'%(s0,s1,foc))
    pg.evaluate("document.querySelector('.stage').scrollTop=0"); pb=pg.locator('.pin.draft').bounding_box(); x,yy=pb['x']+15,pb['y']+20
    a=pg.evaluate("document.querySelector('.pin.draft').style.top"); tp('touchStart',[(x,yy)]); time.sleep(.4); tp('touchMove',[(x-30,yy+120)]); time.sleep(.1); tp('touchEnd',[]); time.sleep(.4)
    ok(pg.evaluate("document.querySelector('.pin.draft').style.top")!=a and pg.input_value('.composer textarea')=='Quitar esto' and pg.evaluate("document.activeElement.tagName")=='TEXTAREA','mover el pin mientras se escribe no pierde el texto ni el teclado')
    pg.evaluate('__kb(null,0)'); time.sleep(.4); ok(not pg.evaluate("document.body.classList.contains('typing')") and pg.locator('.topbar').is_visible(),'al cerrar el teclado vuelve la vista normal')
    ok(pg.input_value('.composer textarea')=='Quitar esto','el texto sigue ahí')
    pg.tap('.composer textarea'); pg.evaluate('__kb(430,0)'); time.sleep(.3); pg.tap('.toolbar .btn.primary:has-text("Guardar")'); pg.wait_for_selector('.nitem:has-text("Quitar esto")',state='attached'); time.sleep(.3)
    ok(not pg.evaluate("document.body.classList.contains('typing')"),'Guardar funciona con el teclado abierto')
    ok(not errs,'sin errores '+str(errs)); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK)); sys.exit(0 if all(OK) else 1)
