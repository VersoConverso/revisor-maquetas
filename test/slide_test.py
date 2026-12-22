# Pasar de maqueta como en una galería, dos dedos al dibujar y «3 de 130». Correr después de e2e.py.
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
    cdp=ctx.new_cdp_session(pg); T=lambda t,pts: cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
    here=lambda: pg.evaluate("location.hash.split('?')[0].split('/s/')[1]")
    def open_(sid): pg.goto('about:blank'); pg.goto(revurl+'/s/'+sid); pg.wait_for_selector('.stage-in img[src]'); time.sleep(1)
    def drag(x0,x1,y=300,n=10,hold=0,shot=None,wait=1.0,dt=.016,look=True):
        T('touchStart',[(x0,y)])
        for i in range(1,n+1): T('touchMove',[(x0+(x1-x0)*i/n,y)]); time.sleep(dt)
        if hold: time.sleep(hold); T('touchMove',[(x1,y)])
        g=look and pg.evaluate("(()=>{const g=document.querySelector('.slide-ghost');if(!g)return null;const r=g.getBoundingClientRect(),i=g.querySelector('img');return [Math.round(r.left),i.naturalWidth,i.offsetWidth]})()")
        if shot: pg.screenshot(path=shot)
        T('touchEnd',[]); time.sleep(wait); return g
    clean=lambda: pg.evaluate("!document.querySelector('.slide-ghost')&&document.querySelector('.stage').style.transform===''&&!document.querySelector('.sliding')")
    open_('L1'); sub=pg.inner_text('.topbar .tb-sub'); ok(sub.startswith('1 de 3'),'dice dónde vas: '+sub)
    g=drag(250,130,hold=.3,shot='/tmp/sl_entra.png'); ok(g and 150<g[0]<330 and g[1]>200,'la siguiente entra junto al dedo %s'%g)
    ok(here()=='L1' and clean(),'si no llega a la mitad, regresa a su lugar')
    w=pg.evaluate("document.querySelector('.stage-in img').offsetWidth"); g=drag(290,60,hold=.3); ok(here()=='L2','pasando de la mitad: siguiente'); ok(clean(),'no deja nada encima')
    ok(pg.inner_text('.topbar .tb-sub').startswith('2 de 3'),'y el número avanza'); ok(g and abs(g[2]-pg.evaluate("document.querySelector('.stage-in img').offsetWidth"))<=1,'entra ya con su tamaño final')
    drag(100,200,n=3,look=False); ok(here()=='L1','un gesto rápido y corto también pasa (anterior)')
    drag(100,300,hold=.3); ok(here()=='L1' and clean(),'en la primera solo cede')
    # sin parpadeo: en ningún cuadro queda vacío el lugar de la maqueta
    pg.evaluate("""()=>{window.__v=0;window.__n=0;const f=()=>{window.__n++;const e=document.elementsFromPoint(180,300);const im=[...document.querySelectorAll('.stage-in img[src],.slide-ghost img')].some(i=>{const r=i.getBoundingClientRect();return i.naturalWidth&&r.width>100&&r.left<360&&r.right>0});if(!im)window.__v++;if(window.__n<90)requestAnimationFrame(f)};f()}""")
    drag(290,60); time.sleep(1); v=pg.evaluate("[window.__v,window.__n]"); ok(here()=='L2' and v[0]==0,'cambia sin parpadear (cuadros vacíos %s)'%v)
    # acercada: solo se recorre
    [pg.tap('button[aria-label=Acercar]') for _ in range(5)]; time.sleep(.3)
    while pg.evaluate("(()=>{const s=document.querySelector('.stage');return s.scrollWidth<=s.clientWidth+150})()"): pg.tap('button[aria-label=Acercar]')
    pg.evaluate("document.querySelector('.stage').scrollLeft=0"); drag(290,100); ok(here()=='L2' and pg.evaluate("document.querySelector('.stage').scrollLeft")>50,'acercada: se recorre y no cambia')
    pg.evaluate("document.querySelector('.stage').scrollLeft=9999"); drag(290,60); ok(here()=='L2','acercada, en su orilla: tampoco cambia')
    # herramientas de dibujo
    pg.tap('.zlbl'); time.sleep(.3)
    if pg.inner_text('.zlbl').strip()!='Toda': pg.tap('.zlbl')
    pg.tap('button[aria-label=Dibujar]'); time.sleep(.3); drag(250,110); ok(here()=='L2' and not pg.locator('button[aria-label=Deshacer]').is_disabled(),'con «Dibujar» deslizar dibuja, no cambia')
    pg.tap('button[aria-label=Deshacer]')
    def two(a0,b0,a1,b1,first=0):
        T('touchStart',[a0])
        for i in range(first): T('touchMove',[(a0[0]+i*3,a0[1]+i*3)]); time.sleep(.016)
        a0=(a0[0]+first*3,a0[1]+first*3); T('touchStart',[a0,b0])
        for i in range(1,11): T('touchMove',[tuple(a0[k]+(a1[k]-a0[k])*i/10 for k in (0,1)),tuple(b0[k]+(b1[k]-b0[k])*i/10 for k in (0,1))]); time.sleep(.016)
        T('touchEnd',[]); time.sleep(.4)
    for tool in ('Dibujar','Resaltar','Comentar aquí','Borrar'):
        pg.tap('button[aria-label="%s"]'%tool); time.sleep(.3)
        while pg.inner_text('.zlbl').strip()!='Toda': pg.tap('.zlbl'); time.sleep(.2)
        two((150,250),(210,310),(90,190),(270,370),first=3)
        ok(pg.inner_text('.zlbl').strip()!='Toda' and pg.locator('button[aria-label=Deshacer]').is_disabled() and pg.locator('.pin.draft').count()==0 and pg.locator('.composer').count()==0,'dos dedos con «%s»: acerca sin dejar marca (%s)'%(tool,pg.inner_text('.zlbl')))
        ok('on' in pg.locator('button[aria-label="%s"]'%tool).get_attribute('class'),'  y sigue elegida')
    pg.tap('button[aria-label=Dibujar]'); time.sleep(.3); s0=pg.evaluate("(()=>{const s=document.querySelector('.stage');s.scrollTop=100;s.scrollLeft=20;return [s.scrollLeft,s.scrollTop]})()"); z0=pg.inner_text('.zlbl')
    two((120,320),(220,320),(120,260),(220,260)); s1=pg.evaluate("(()=>{const s=document.querySelector('.stage');return [s.scrollLeft,s.scrollTop]})()"); ok(s1[1]-s0[1]>40 and pg.inner_text('.zlbl')==z0,'dos dedos también la mueven %s → %s'%(s0,s1))
    drag(150,220); ok(not pg.locator('button[aria-label=Deshacer]').is_disabled(),'después, con un dedo sigue dibujando')
    # marcas sin guardar: pregunta
    pg.tap('button[aria-label=Mover]'); time.sleep(.2)
    while pg.inner_text('.zlbl').strip()!='Toda': pg.tap('.zlbl'); time.sleep(.2)
    drag(290,60); ok(here()=='L2' and pg.locator('.sheet:has-text("marcas sin guardar")').count()==1,'con marcas sin guardar vuelve y pregunta'); pg.click('.sheet button:has-text("Pasar")'); time.sleep(1); ok(here()=='E1' and clean(),'y al aceptar, pasa')
    drag(290,60); ok(here()=='E1' and clean(),'en la última solo cede')
    # controles y orilla
    m=pg.locator('button[aria-label=Dibujar]').bounding_box(); y=m['y']+20; g=drag(100,240,y=y,shot='/tmp/sl_ctl.png'); ok(g and here()=='L2','sobre los controles, la vecina también entra %s'%g)
    g=drag(20,240); ok(g and here()=='L1','desde la orilla también')
    # pantalla completa
    pg.tap('.fullbtn'); pg.wait_for_selector('.full img[src]'); time.sleep(.8); tit=lambda: pg.evaluate("[...document.querySelectorAll('.full-bar .tb-title > *')].map(x=>x.textContent)")
    ok(tit()[1]=='1 de 3','pantalla completa: %s'%tit()); g=drag(250,130,hold=.3,shot='/tmp/sl_full.png'); ok(g and tit()[0].startswith('L1'),'a medias regresa'); drag(300,60); ok(tit()[0].startswith('L2') and pg.locator('.full .slide-ghost').count()==0,'y pasa a la siguiente')
    pg.touchscreen.tap(180,300); time.sleep(.6); pg.screenshot(path='/tmp/sl_bar.png')
    ok(not errs,'sin errores '+str(errs)); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK)); sys.exit(0 if all(OK) else 1)
