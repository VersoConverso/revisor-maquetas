# Rebote: la maqueta completa cede con el dedo y vuelve a su lugar; si hay más que recorrer, se recorre normal. Correr después de e2e.py.
import sys; sys.path.insert(0,'.')
from lib import *
revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
OK=[]
def ok(c,m): OK.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
with sync_playwright() as p:
    b=browser(p); ctx=b.new_context(viewport={'width':360,'height':780},device_scale_factor=2,has_touch=True,is_mobile=True); ctx.set_default_timeout(12000)
    ctx.add_init_script("try{localStorage.setItem('rm-guia','1')}catch(e){}"); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE+'?emu=1#/entrar'); pg.fill('input[type=email]','isperval@gmail.com'); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]'); pg.wait_for_selector('section.proj')
    pg.goto(revurl+'/s/L1'); pg.wait_for_selector('.stage-in img'); time.sleep(1)
    cdp=ctx.new_cdp_session(pg); T=lambda t,pts: cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y} for x,y in pts]})
    P=lambda sel='.stage-in': pg.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect();return [Math.round(r.left),Math.round(r.top)]}",sel)
    top=lambda: pg.evaluate("document.querySelector('.stage').scrollTop")
    def drag(dx,dy,shot=None,sel='.stage-in',y0=300):
        a=P(sel); T('touchStart',[(180,y0)])
        for i in range(1,11): T('touchMove',[(180+dx*i/10,y0+dy*i/10)]); time.sleep(.016)
        m=P(sel)
        if shot: pg.screenshot(path=shot)
        T('touchEnd',[]); time.sleep(.5); return a,m,P(sel)
    a,m,z=drag(0,150,'/tmp/b_abajo.png'); ok(30<m[1]-a[1]<90 and z==a,'hacia abajo: cede y vuelve %s'%[a,m,z])
    a,m,z=drag(0,-150); ok(-90<m[1]-a[1]<-30 and z==a,'hacia arriba: cede y vuelve %s'%[a,m,z])
    a,m,z=drag(100,0); ok(20<m[0]-a[0]<90 and z==a and pg.evaluate('location.hash').endswith('/s/L1'),'a los lados: cede y vuelve, sin cambiar de maqueta')
    ok(pg.evaluate("(()=>{const s=document.querySelector('.stage');return s.style.overflow===''&&document.querySelector('.stage-in').style.transform===''&&s.scrollHeight<=s.clientHeight+1})()"),'no deja nada movido')
    ok(pg.inner_text('.zlbl').strip()=='Toda','sigue en «Toda»')
    # con zoom: se recorre normal y rebota solo en la orilla
    pg.tap('.zlbl'); time.sleep(.3); pg.evaluate("document.querySelector('.stage').scrollTop=0")
    drag(0,-120); t=top(); ok(t>40,'al 100 %% se recorre normal (%s)'%t)
    pg.evaluate("document.querySelector('.stage').scrollTop=0"); a,m,z=drag(0,120); ok(m[1]-a[1]>20 and z==a and top()==0,'en la orilla de arriba también rebota')
    # con otra herramienta no estorba
    pg.tap('.zlbl'); pg.tap('button[aria-label=Dibujar]'); time.sleep(.3); a,m,z=drag(0,100); ok(m==a,'al dibujar la maqueta no se mueve'); pg.tap('button[aria-label=Deshacer]'); pg.tap('button[aria-label=Mover]')
    # doble toque sigue funcionando
    pg.touchscreen.tap(180,300); pg.touchscreen.tap(180,300); time.sleep(.4); ok(pg.inner_text('.zlbl').strip()=='100 %','el doble toque sigue acercando')
    # pantalla completa
    pg.tap('.fullbtn'); pg.wait_for_selector('.full img[src]'); time.sleep(.7); a,m,z=drag(0,150,sel='.full-in'); ok(m[1]-a[1]>30 and z==a,'en pantalla completa también rebota')
    ok(not errs,'sin errores '+str(errs)); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK)); sys.exit(0 if all(OK) else 1)
