import sys; sys.path.insert(0,'.')
from lib import *
clear_emulators(); make_user('aclarasiones@gmail.com','secreto123','Aclara',verified=True)
srv=start_server(); time.sleep(1)
OK=[]
def ok(c,m): OK.append(c); print(('PASS ' if c else 'FAIL ')+m)
with sync_playwright() as p:
    b=browser(p); ctx,pg,errs=page_for(b)
    pg.goto(BASE+'?emu=1#/entrar'); pg.fill('input[type=email]','aclarasiones@gmail.com'); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]'); pg.wait_for_selector('text=Proyectos')
    pg.click('button.btn.primary:has-text("Proyecto")'); pg.fill('.sheet input','P'); pg.click('.sheet button:has-text("Crear")'); pg.wait_for_selector('h3:has-text("P")')
    pg.click('button:has-text("Revisión")'); pg.fill('.sheet input','V1'); pg.click('.sheet button:has-text("Crear")'); pg.wait_for_selector('text=Todavía no hay maquetas')
    pg.click('a:has-text("Cargar maquetas")'); pg.wait_for_selector('#files',state='attached')
    pg.set_input_files('#files','/tmp/e2e/prueba.pdf'); pg.wait_for_selector('.imp-row',timeout=40000); time.sleep(1)
    n=pg.locator('.imp-row').count(); ok(n==4,f'{n} páginas leídas')
    codes=[pg.locator('.imp-row input[aria-label=Código]').nth(i).input_value() for i in range(n)]
    titles=[pg.locator('.imp-row input[aria-label=Título]').nth(i).input_value() for i in range(n)]
    print(codes,titles)
    ok(codes==['E1','L1','L2','L2'] ,'códigos detectados del texto del PDF')
    ok(titles[0]=='Estudio con filtros' and titles[1]=='Lectura','títulos detectados')
    pg.screenshot(path='/tmp/e2e/16_pdf_import.png',full_page=True)
    # el duplicado L2 debe bloquear
    ok('Corrige' in pg.locator('button.btn.primary.block').inner_text(),'código repetido bloquea la subida')
    pg.locator('.imp-row input[type=checkbox]').nth(3).uncheck(); time.sleep(.3)
    pg.click('button:has-text("Subir 3")'); pg.wait_for_selector('.tile',timeout=30000); ok(pg.locator('.tile').count()==3,'3 maquetas desde el PDF')
    pg.click('.tile:has-text("L1")'); pg.wait_for_selector('.stage-in img'); time.sleep(.5)
    d=pg.evaluate("[document.querySelector('.stage-in img').naturalWidth, document.querySelector('.stage-in img').naturalHeight]"); print('img',d)
    ok(d[0]>=700 and d[1]/d[0]>1.8,'imagen recortada sin encabezado (proporción %.2f)'%(d[1]/d[0]))
    pg.screenshot(path='/tmp/e2e/17_pdf_pantalla.png')
    print('ERRS',errs); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK))
