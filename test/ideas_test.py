# Proponer algo nuevo (sin maqueta): crear, filtrar, editar, aprobar y verlo en el mensaje. Correr después de e2e.py.
import sys; sys.path.insert(0,'.')
from lib import *
revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
OK=[]
def ok(c,m): OK.append(c); print(('PASS ' if c else 'FAIL ')+m)
with sync_playwright() as p:
    b=browser(p); ctx,pg,errs=page_for(b,390,844); ctx.set_default_timeout(15000)
    pg.goto(BASE+'?emu=1#/entrar'); pg.fill('input[type=email]','aclarasiones@gmail.com'); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]'); pg.wait_for_selector('text=Proyectos')
    pg.goto(revurl); pg.wait_for_selector('.tabs'); pg.click('.tab:has-text("Propuestas")')
    ok(pg.locator('button:has-text("Proponer algo nuevo")').count()==1,'botón «Proponer algo nuevo» en Propuestas')
    pg.click('button:has-text("Proponer algo nuevo")'); pg.wait_for_selector('.sheet h2:has-text("Proponer algo nuevo")')
    pg.click('.sheet button:has-text("Guardar")'); time.sleep(.4)
    ok(pg.locator('.sheet').count()==1,'sin título no se guarda')
    pg.fill('.sheet input[aria-label="Título"]','Compartir como imagen'); pg.fill('.sheet textarea','Poder mandar un versículo como imagen'); pg.fill('.sheet input[aria-label="Maquetas relacionadas"]','L2')
    pg.click('.sheet button:has-text("Guardar")'); time.sleep(1.2)
    card=pg.locator('.nitem:has-text("Compartir como imagen")')
    ok(card.count()==1 and 'Idea nueva' in card.inner_text() and 'Función nueva' in card.inner_text(),'la idea aparece como «Idea nueva · Función nueva»')
    ok(card.locator('a.codelink:has-text("L2")').count()==1,'la maqueta relacionada es un enlace')
    # otra: falta una maqueta
    pg.click('button:has-text("Proponer algo nuevo")'); pg.wait_for_selector('.sheet')
    pg.click('.sheet .chip:has-text("Falta una maqueta")'); pg.fill('.sheet input[aria-label="Título"]','Ajustes de avisos'); pg.click('.sheet button:has-text("Guardar")'); time.sleep(1.2)
    pg.click('.chip:has-text("Ideas nuevas")'); time.sleep(.3)
    ok(pg.locator('.nitem').count()==2,'filtro «Ideas nuevas» muestra solo las 2 ideas: '+str(pg.locator('.nitem').count()))
    # editar
    card=pg.locator('.nitem:has-text("Compartir como imagen")'); card.locator('button:has-text("Editar")').click(); pg.wait_for_selector('.sheet h2:has-text("Editar idea")')
    pg.fill('.sheet input[aria-label="Título"]','Compartir versículo como imagen'); pg.click('.sheet button:has-text("Guardar")'); time.sleep(1.2)
    ok(pg.locator('.nitem:has-text("Compartir versículo como imagen")').count()==1,'editar la idea')
    # aprobar las dos (admin) en Revisar
    pg.click('.tab:has-text("Revisar")'); time.sleep(.5)
    for t in ['Compartir versículo como imagen','Ajustes de avisos']:
        pg.locator('.nitem:has-text("'+t+'")').locator('button:has-text("Aprobar")').click(); time.sleep(1)
    pg.click('.tab:has-text("Maquetas")'); time.sleep(.6)
    fal=pg.locator('details.faltan'); fal.locator('summary').click(); time.sleep(.2)
    ok('Ajustes de avisos' in fal.inner_text(),'aprobar «Falta una maqueta» la agrega a «Maquetas que faltan»')
    pg.click('.tab:has-text("Mensaje para Claude")'); pg.wait_for_selector('textarea'); time.sleep(1)
    msg=pg.evaluate("[...document.querySelectorAll('textarea')].map(t=>t.value).join('\\n')")
    ok('## Ideas nuevas' in msg and '«Compartir versículo como imagen»' in msg and '[Falta una maqueta] «Ajustes de avisos»' in msg and 'Maquetas relacionadas: «L2»' in msg,'las ideas aprobadas entran al mensaje en su sección')
    pg.screenshot(path='/tmp/e2e/30_ideas.png')
    print('ERRS',errs); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK))
