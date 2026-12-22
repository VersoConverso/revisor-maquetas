import sys; sys.path.insert(0,'.')
from lib import *
OK=[]
def ok(c,m): OK.append(c); print(('PASS ' if c else 'FAIL ')+m)
link=open('/tmp/e2e/link.txt').read().strip(); revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
with sync_playwright() as p:
    b=browser(p)
    ctx,pg,errs=page_for(b)
    pg.goto(link); pg.wait_for_selector('text=Te invitaron'); pg.screenshot(path='/tmp/e2e/10_join.png')
    pg.fill('input[placeholder="Tu nombre"]','Beto'); pg.click('button:has-text("Entrar con mi nombre")')
    pg.wait_for_selector('.tile',timeout=10000); ok(pg.locator('.tile').count()==3,'invitado ve 3 maquetas')
    tabs=pg.locator('.tab').all_inner_texts(); ok(not any('Revisar' in t or 'Ajustes' in t or 'Mensaje' in t for t in tabs),f'sin pestañas de admin {tabs}')
    pg.screenshot(path='/tmp/e2e/11_guest_maquetas.png')
    pg.click('.tile:has-text("L1")'); pg.wait_for_selector('.vbtn'); time.sleep(.6); pg.click('.pin'); pg.wait_for_selector('.toolbar .nitem')
    ok(pg.locator('.pin').count()==1,'ve el pin de la propuesta de Aclara')
    ok(pg.locator('.nitem button:has-text("Aprobar")').count()==0,'sin botones de aprobar')
    pg.click('.toolbar .nact >> nth=0'); time.sleep(.6); ok(pg.locator('.toolbar .nact.on').count()==1,'votó a favor')
    pg.click('.toolbar button[aria-label="Respuestas"]'); pg.fill('.toolbar input[placeholder="Escribe una respuesta"]','Estoy de acuerdo, además el texto es chico.'); pg.click('.toolbar button:has-text("Enviar")'); pg.wait_for_selector('.toolbar .reply'); ok(True,'respuesta enviada'); cerrar(pg)
    # propuesta propia sin marcas, solo texto
    pg.click('button:has-text("Proponer")'); pg.fill('.sheet textarea','¿Podemos agregar un botón de compartir aquí?'); pg.click('.sheet .chip:has-text("Pregunta")'); pg.click('.sheet button:has-text("Guardar")')
    pg.wait_for_selector('.vbtn:has-text("2 propuestas")'); ok(True,'propuesta propia guardada')
    pg.screenshot(path='/tmp/e2e/12_guest_pantalla.png',full_page=True)
    # editar la propia
    mas(ver(pg,'compartir'),'Editar'); pg.fill('.composer textarea','¿Podemos agregar un botón de compartir en la barra?'); pg.click('.toolbar .btn.primary:has-text("Guardar")'); time.sleep(.8)
    ok('en la barra' in ver(pg,'en la barra').inner_text(),'editó su propuesta')
    # rutas de admin
    pg.goto(revurl+'/importar'); time.sleep(2.5); ok('/importar' not in pg.evaluate('location.href'),'importar redirige a invitado')
    print('guest ERRS',errs)
    # segunda persona con enlace caducado: cambiar token como admin se prueba en rules; aquí solo recarga
    pg.reload(); pg.wait_for_selector('.tile'); ok(True,'sesión de invitado persiste al recargar')
    ctx.close()
    # admin ve todo
    ctx2,pa,errs2=page_for(b)
    pa.goto(BASE+'?emu=1#/entrar'); pa.fill('input[type=email]','isperval@gmail.com'); pa.fill('input[type=password]','secreto123'); pa.click('button[type=submit]')
    pa.wait_for_selector('text=Proyectos'); pa.goto(revurl+'?t=revisar'); pa.wait_for_selector('.nitem',timeout=8000)
    pa.click('.chip:has-text("Todas")'); time.sleep(.5); ok(pa.locator('.nitem').count()==2,'admin ve las 2 propuestas')
    pa.click('.chip:has-text("Por revisar")'); time.sleep(.4)
    mas(pa.locator('.nitem'),'Pedir detalle'); pa.fill('.sheet textarea','¿Qué botón exactamente?'); pa.click('.sheet button:has-text("Enviar")'); time.sleep(.8)
    pa.click('.chip:has-text("Falta detalle")'); time.sleep(.4); ok(pa.locator('.nitem').count()==1 and '¿Qué botón' in pa.locator('.nitem').inner_text(),'pidió detalle')
    pa.screenshot(path='/tmp/e2e/13_revisar.png',full_page=True)
    # Ajustes: invitados
    pa.goto(revurl+'?t=ajustes'); pa.wait_for_selector('text=Beto'); ok(True,'Beto aparece en «Quién entró»')
    # importar actualización de L2
    pa.goto(revurl+'/importar'); pa.wait_for_selector('#files',state='attached')
    pa.set_input_files('#files',['/tmp/e2e/imgs/L2_cambiada.png','/tmp/e2e/imgs/L1 Lectura.png'])
    pa.wait_for_selector('.imp-row'); 
    codes=pa.locator('.imp-row input[aria-label=Código]'); 
    codes.nth(0).fill('L2'); time.sleep(.3)
    sts=[pa.locator('.imp-row .pill').nth(i).inner_text() for i in range(2)]; ok(sts==['Cambió','Igual'],f'estados de importación {sts}')
    pa.screenshot(path='/tmp/e2e/14_import_update.png',full_page=True)
    pa.click('button:has-text("Subir 1")'); pa.wait_for_selector('.tile'); time.sleep(.6)
    ok(pa.locator('.tag:has-text("Cambió")').count()==1,'L2 marcada «Cambió»')
    # cerrar revisión y ajustes
    pa.screenshot(path='/tmp/e2e/15_maquetas_cambio.png')
    print('admin ERRS',errs2)
    b.close()
srv.terminate()
print('RESUMEN',sum(OK),'de',len(OK))
