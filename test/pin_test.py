# Pines: la punta marca el punto exacto, el pin se ve arriba del dedo (táctil), arrastrar (mantener y mover), editar sin duplicar. Correr después de e2e.py.
import sys; sys.path.insert(0,'.')
from lib import *
revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
OK=[]
def ok(c,m): OK.append(c); print(('PASS ' if c else 'FAIL ')+m)
def login(pg):
    pg.goto(BASE+'?emu=1#/entrar'); pg.fill('input[type=email]','aclarasiones@gmail.com'); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]'); pg.wait_for_selector('text=Proyectos')
tip=lambda pg,sel='.pin.draft': pg.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect(),m=document.querySelector('.stage-in').getBoundingClientRect();return [r.left+r.width/2,r.bottom,(r.left+r.width/2-m.left)/m.width,(r.bottom-m.top)/m.height]}",sel)
fr=lambda box,x,y:((x-box['x'])/box['width'],(y-box['y'])/box['height'])
near=lambda t,f,e=.004:abs(t[2]-f[0])<e and abs(t[3]-f[1])<e
with sync_playwright() as p:
    b=browser(p); ctx,pg,errs=page_for(b); ctx.set_default_timeout(15000)
    login(pg); pg.goto(revurl+'/s/L2'); pg.wait_for_selector('.stage-in img'); time.sleep(1)
    pg.click('button[aria-label="Comentar aquí"]'); time.sleep(.4)
    box=pg.locator('.stage-in').bounding_box(); X,Y=box['x']+box['width']*.55,box['y']+box['height']*.45
    pg.mouse.click(X,Y); pg.wait_for_selector('.composer'); time.sleep(.3)
    t=tip(pg); ok(near(t,fr(box,X,Y)),'la punta del pin queda justo donde se tocó %s vs %s'%(t[2:],fr(box,X,Y)))
    # mantener y arrastrar el pin del borrador (ratón); la caja de abajo reajustó la maqueta: se mide otra vez
    box=pg.locator('.stage-in').bounding_box()
    pb=pg.locator('.pin.draft').bounding_box(); gx,gy=pb['x']+pb['width']/2,pb['y']+pb['height']/3
    X2,Y2=box['x']+box['width']*.3,box['y']+box['height']*.7
    pg.mouse.move(gx,gy); pg.mouse.down(); time.sleep(.35); pg.mouse.move((gx+X2)/2,(gy+Y2)/2,steps=4); pg.mouse.move(X2,Y2,steps=4); pg.mouse.up(); time.sleep(.3)
    t=tip(pg); ok(near(t,(.3,.7)),'mantener y arrastrar mueve el pin: la punta queda donde se soltó')
    ok(pg.locator('.pin.draft').count()==1 and pg.locator('.composer').count()==1,'sigue un solo pin y la caja de comentario')
    pg.fill('.composer textarea','Pin movido a otro lugar'); pg.click('.toolbar .btn.primary:has-text("Guardar")'); pg.wait_for_selector('.nitem:has-text("Pin movido a otro lugar")'); time.sleep(.6)
    # mover un pin ya guardado (propio) con Deshacer
    box=pg.locator('.stage-in').bounding_box(); X2,Y2=box['x']+box['width']*.3,box['y']+box['height']*.7
    sv=pg.locator('.pin:not(.draft)'); n0=sv.count(); ok(n0>=1,'pin guardado visible (%d)'%n0)
    cand=pg.locator('.pin[aria-label^="Propuesta"]').last; pb=cand.bounding_box(); gx,gy=pb['x']+pb['width']/2,pb['y']+pb['height']/3
    X3,Y3=box['x']+box['width']*.7,box['y']+box['height']*.2
    pg.mouse.move(gx,gy); pg.mouse.down(); time.sleep(.35); pg.mouse.move(X3,Y3,steps=6); pg.mouse.up(); time.sleep(1)
    t=tip(pg,'.pin[aria-label^="Propuesta"]:last-of-type'); ok(near(t,(.7,.2)),'un pin guardado propio también se mueve %s'%(t[2:],))
    ok('Pin movido' in pg.inner_text('#toast'),'aviso «Pin movido» con Deshacer')
    pg.click('#toast button.toast-act'); time.sleep(1.2); t=tip(pg,'.pin[aria-label^="Propuesta"]:last-of-type'); ok(near(t,(.3,.7)),'Deshacer lo regresa a su lugar')
    # editar: un solo pin, mismo número, el editor dice cuál
    num=(pg.locator('.nitem:has-text("Pin movido") .pinno').first.text_content() or '').strip()
    pg.locator('.nitem:has-text("Pin movido")').locator('button:has-text("Editar")').click(); pg.wait_for_selector('.composer:has-text("Editar el pin")'); time.sleep(.4)
    title=pg.inner_text('.composer-head strong'); ok(title=='Editar el pin '+num,'el editor dice qué pin edita: «%s» (tarjeta %s)'%(title,num))
    nums=pg.eval_on_selector_all('.pin','e=>e.map(x=>x.textContent.trim())'); print(nums)
    ok(nums.count(num)==1,'al editar sale un solo pin con ese número')
    pg.click('.toolbar .btn.ghost:has-text("Cancelar edición")'); time.sleep(.4)
    ok(pg.locator('.composer').count()==0,'cancelar edición cierra la caja')
    # táctil: el pin se ve 56 px arriba del dedo y la punta queda ahí al soltar
    ctx2=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True)
    ctx2.add_init_script("try{localStorage.setItem('rm-guia','1')}catch(e){}")
    p2=ctx2.new_page(); ctx2.set_default_timeout(15000); login(p2)
    p2.goto(revurl+'/s/E1'); p2.wait_for_selector('.stage-in img'); time.sleep(1.5)
    cdp=ctx2.new_cdp_session(p2)
    def tp(typ,pts): cdp.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[{'x':x,'y':y,'id':0} for (x,y) in pts]})
    p2.click('button[aria-label="Comentar aquí"]'); time.sleep(.5)
    bx=p2.locator('.stage-in').bounding_box(); fx,fy=bx['x']+bx['width']*.5,bx['y']+bx['height']*.6
    tp('touchStart',[(fx,fy)]); time.sleep(.2)
    t1=tip(p2); ok(abs(t1[0]-fx)<2 and abs(t1[1]-(fy-56))<2,'con el dedo puesto, el pin se ve 56 px arriba (%.1f,%.1f)'%tuple(t1[:2]))
    tp('touchMove',[(fx+20,fy+30)]); time.sleep(.2); tp('touchEnd',[]); time.sleep(.5)
    t2=tip(p2); ok(near(t2,fr(bx,fx+20,fy+30-56)),'al soltar la punta queda donde se veía %s'%(t2[2:],))
    ok(p2.locator('.composer').count()==1,'aparece la caja de comentario')
    # mantener presionado el pin y arrastrar con el dedo
    pb=p2.locator('.pin.draft').bounding_box(); sx,sy=pb['x']+pb['width']/2,pb['y']+pb['height']/2
    tp('touchStart',[(sx,sy)]); time.sleep(.4); tp('touchMove',[(sx-40,sy+20)]); time.sleep(.1); tp('touchMove',[(sx-60,sy+60)]); time.sleep(.2)
    t3=tip(p2); ok(abs(t3[0]-(sx-60))<2 and abs(t3[1]-(sy+60-56))<2,'arrastrar el pin con el dedo: se ve sobre el dedo (%.1f,%.1f)'%tuple(t3[:2]))
    tp('touchEnd',[]); time.sleep(.4); ok(p2.locator('.pin.draft').count()==1,'un solo pin al terminar')
    print('ERRS',[e for e in errs if 'autocomplete' not in e]); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK))
