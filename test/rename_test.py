# Renombrar un proyecto: la revisión muestra el nombre nuevo (y se pone al día aunque ya estuviera desfasado). Correr después de e2e.py.
import sys; sys.path.insert(0,'.')
from lib import *
revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
OK=[]
def ok(c,m): OK.append(c); print(('PASS ' if c else 'FAIL ')+m)
with sync_playwright() as p:
    b=browser(p); ctx,pg,errs=page_for(b,390,844); ctx.set_default_timeout(15000)
    pg.goto(BASE+'?emu=1#/entrar'); pg.fill('input[type=email]','isperval@gmail.com'); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]'); pg.wait_for_selector('text=Proyectos')
    pg.goto(revurl); pg.wait_for_selector('.tabs'); old=pg.inner_text('.topbar').strip(); print('antes:',old.replace('\n',' | '))
    pg.goto(BASE+'?emu=1#/'); pg.wait_for_selector('section.proj')
    ok(pg.locator('section.proj button[aria-label="Más sobre el proyecto"]').count()==0,'el proyecto ya no tiene botón de tres puntos')
    pg.locator('section.proj').first.locator('.proj-name').click(); ok(pg.locator('.sheet button:has-text("Borrar proyecto")').count()==0,'con revisiones no se ofrece borrarlo')
    pg.wait_for_selector('.sheet input'); pg.fill('.sheet input','Biblia renombrada'); pg.click('.sheet button:has-text("Guardar")'); time.sleep(2)
    pg.goto(revurl); pg.wait_for_selector('.tabs'); time.sleep(.8); t=pg.inner_text('.topbar')
    ok('Biblia renombrada' in t,'la revisión muestra el nombre nuevo del proyecto')
    # desfase ya existente: se cambia el nombre solo en la revisión y se corrige al abrirla
    pg.evaluate("""async()=>{const m=await import('./js/fb.js');const F=m.F;await F.updateDoc(m.dref('reviews',location.hash.split('/')[2].split('?')[0]),{projectName:'Nombre viejo'});}""")
    time.sleep(.5); pg.goto(BASE+'?emu=1#/'); time.sleep(.5); pg.goto(revurl); pg.wait_for_selector('.tabs'); time.sleep(1.2)
    ok('Biblia renombrada' in pg.inner_text('.topbar') and 'Nombre viejo' not in pg.inner_text('.topbar'),'un nombre desfasado se corrige al abrir la revisión')
    # un proyecto sin revisiones se borra desde la hoja del nombre
    pg.goto(BASE+'?emu=1#/'); pg.wait_for_selector('section.proj'); n=pg.locator('section.proj').count()
    pg.click('button:has-text("Proyecto")'); pg.fill('.sheet input','Vacío'); pg.click('.sheet button:has-text("Crear")')
    pg.click('.proj-name:has-text("Vacío")'); pg.screenshot(path='/tmp/n_hoja.png'); pg.click('.sheet button:has-text("Borrar proyecto")'); pg.click('.sheet button:has-text("Borrar")'); time.sleep(2)
    ok(pg.locator('.proj-name:has-text("Vacío")').count()==0 and pg.locator('section.proj').count()==n,'un proyecto sin revisiones se puede borrar')
    ok(not errs,'sin errores '+str(errs)); pg.screenshot(path='/tmp/n_inicio.png')
    print('ERRS',errs); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK))
