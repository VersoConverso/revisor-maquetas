import sys; sys.path.insert(0,'.')
from lib import *
import glob
OK=[]; 
def ok(c,m):
    OK.append((c,m)); print(('PASS ' if c else 'FAIL ')+m)
clear_emulators()
make_user('isperval@gmail.com','secreto123','Aclara',verified=True)
srv=start_server(); time.sleep(1)
with sync_playwright() as p:
    b=browser(p); ctx,pg,errs=page_for(b)
    pg.goto(BASE+'?emu=1#/entrar'); pg.wait_for_selector('form')
    pg.fill('input[type=email]','isperval@gmail.com'); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]')
    pg.wait_for_selector('text=Proyectos')
    # proyecto
    pg.click('button.btn.primary:has-text("Proyecto")'); pg.fill('.sheet input','Conexiones de la Biblia'); pg.click('.sheet button:has-text("Crear")')
    pg.wait_for_selector('h3:has-text("Conexiones de la Biblia")'); ok(True,'proyecto creado')
    pg.click('button:has-text("Revisión")'); pg.fill('.sheet input','Diseño 2.0'); pg.click('.sheet button:has-text("Crear")')
    pg.wait_for_selector('text=Todavía no hay maquetas'); ok(True,'revisión creada'); pg.screenshot(path='/tmp/e2e/03_review_vacia.png')
    rev_url=pg.url
    # importar imágenes
    pg.click('a:has-text("Cargar maquetas")'); pg.wait_for_selector('#files',state='attached')
    pg.set_input_files('#files',['/tmp/e2e/imgs/L1 Lectura.png','/tmp/e2e/imgs/L2 Estudio.png','/tmp/e2e/imgs/E1 Estudio con filtros.png'])
    pg.wait_for_selector('.imp-row'); n=pg.locator('.imp-row').count(); ok(n==3,f'3 filas de importación ({n})')
    codes=[pg.locator('.imp-row input[aria-label=Código]').nth(i).input_value() for i in range(3)]; ok(codes==['L1','L2','E1'],f'códigos {codes}')
    pg.screenshot(path='/tmp/e2e/04_importar.png',full_page=True)
    pg.click('button:has-text("Subir 3")'); pg.wait_for_selector('.tile',timeout=20000); ok(pg.locator('.tile').count()==3,'3 maquetas en la revisión')
    pg.screenshot(path='/tmp/e2e/05_maquetas.png')
    # abrir pantalla, pin + trazo + propuesta
    pg.click('.tile:has-text("L1")'); pg.wait_for_selector('.stage-in img'); time.sleep(.6)
    pg.click('button[aria-label="Comentar aquí"]')
    box=pg.locator('.stage-in').bounding_box()
    pg.mouse.click(box['x']+box['width']*0.3, box['y']+box['height']*0.2)
    pg.wait_for_selector('.composer:has-text("Comentario del pin 1")'); ok(pg.locator('.sheet').count()==0,'al poner el pin no se abre hoja: la caja va abajo'); time.sleep(.3)
    pg.click('button[aria-label="Dibujar"]')
    x0=box['x']+box['width']*0.2; y0=box['y']+box['height']*0.4
    pg.mouse.move(x0,y0); pg.mouse.down()
    for i in range(1,12): pg.mouse.move(x0+i*12,y0+(i%3)*6)
    pg.mouse.up()
    pg.screenshot(path='/tmp/e2e/06_marcas.png')
    pg.fill('.composer textarea','El encabezado verde debería ser más delgado.'); pg.click('.composer .chip:has-text("Cambiar")')
    pg.click('.toolbar .btn.primary:has-text("Guardar")'); pg.wait_for_selector('.vbtn'); ok('1 propuesta' in pg.inner_text('.vbtn'),'propuesta guardada')
    time.sleep(.8); ok(pg.locator('.pin').count()==1,'pin visible'); pg.screenshot(path='/tmp/e2e/07_propuesta.png',full_page=True)
    # aprobar
    c=ver(pg,'encabezado verde'); c.locator('button:has-text("Aprobar")').click(); time.sleep(.5); ok('Aprobado' in pg.locator('.toolbar .nitem .stt').inner_text(),'aprobada')
    # prompt
    pg.goto(rev_url+'?t=prompt'); pg.wait_for_selector('textarea.promptbox'); time.sleep(.8)
    t=pg.locator('textarea.promptbox').input_value(); print(t); ok('L1' in t and 'encabezado verde' in t and 'pin 1' in t,'mensaje con la propuesta')
    pg.screenshot(path='/tmp/e2e/08_prompt.png',full_page=True)
    # enlace
    pg.goto(rev_url+'?t=ajustes'); pg.wait_for_selector('input[aria-label="Enlace de la revisión"]')
    link=pg.locator('input[aria-label="Enlace de la revisión"]').input_value(); print(link)
    pg.screenshot(path='/tmp/e2e/09_ajustes.png',full_page=True)
    open('/tmp/e2e/link.txt','w').write(link.replace('http://localhost:8830/','http://localhost:8830/?emu=1'))
    open('/tmp/e2e/revurl.txt','w').write(rev_url)
    print('ERRS',errs)
    b.close()
srv.terminate()
print('RESUMEN', sum(1 for c,_ in OK if c),'de',len(OK))
