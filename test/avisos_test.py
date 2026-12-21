# Avisos (campana): propuesta nueva → admin; pedir detalle y aprobar → autor; descartar sin aviso; respuesta → admin; revisión nueva. Correr después de e2e.py.
import sys; sys.path.insert(0,'.')
from lib import *
link=open('/tmp/e2e/link.txt').read().strip(); revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
OK=[]
def ok(c,m): OK.append(c); print(('PASS ' if c else 'FAIL ')+m)
badge=lambda pg: (pg.locator('.bell .badge').first.text_content() or '').strip() if pg.locator('.bell .badge:not([hidden])').count() else ''
def open_avisos(pg): pg.click('.bell'); pg.wait_for_selector('.sheet .avisos'); time.sleep(.3); return pg.locator('.sheet .aviso').all_inner_texts()
def close(pg): pg.keyboard.press('Escape'); time.sleep(.3)

def visible_full(pg,sel):
    return pg.evaluate("""s=>{const n=document.querySelector(s); if(!n) return 'sin tarjeta'; const r=n.getBoundingClientRect();
      const top=document.querySelector('.topbar').getBoundingClientRect().bottom; const tb=document.querySelector('.toolbar');
      const bot=tb?tb.getBoundingClientRect().top:innerHeight; return (r.top>=top-1&&r.bottom<=bot+1)?'ok':[r.top,r.bottom,top,bot].map(Math.round).join(',')}""",sel)
with sync_playwright() as p:
    b=browser(p)
    ca,ad,errs=page_for(b); ca.set_default_timeout(15000)
    ad.goto(BASE+'?emu=1#/entrar'); ad.fill('input[type=email]','aclarasiones@gmail.com'); ad.fill('input[type=password]','secreto123'); ad.click('button[type=submit]'); ad.wait_for_selector('text=Proyectos')
    ok(ad.locator('.bell').count()==1,'campana en el inicio'); time.sleep(1.5)
    ok(badge(ad)=='','sin avisos al empezar')
    # invitada entra y propone
    cg,gu,errs2=page_for(b); cg.set_default_timeout(15000)
    gu.goto(link); gu.wait_for_selector('text=Te invitaron'); gu.fill('input[placeholder="Tu nombre"]','Carla'); gu.click('button:has-text("Entrar con mi nombre")'); gu.wait_for_selector('.tile')
    ok(gu.locator('.bell').count()==1,'la invitada también tiene campana')
    gu.click('.tile:has-text("L2")'); gu.wait_for_selector('.stage-in img'); time.sleep(.5)
    gu.click('button:has-text("Escribir propuesta")'); gu.fill('.sheet textarea','Más espacio entre filas'); gu.click('.sheet button:has-text("Guardar")'); gu.wait_for_selector('.nitem:has-text("Más espacio")')
    gu.click('button:has-text("Escribir propuesta")'); gu.fill('.sheet textarea','Quitar la fila 8'); gu.click('.sheet button:has-text("Guardar")'); gu.wait_for_selector('.nitem:has-text("Quitar la fila 8")')
    time.sleep(2); ok(badge(ad)=='2','la admin ve 2 avisos sin leer: '+badge(ad))
    items=open_avisos(ad); print(items); ok(any('Carla propuso un cambio en L2' in x and 'Más espacio' in x for x in items),'aviso «Carla propuso un cambio en L2» con el texto')
    ad.locator('.sheet .aviso:has-text("Más espacio")').click(); ad.wait_for_selector('.stage-in img'); time.sleep(1)
    ok('/s/' in ad.evaluate('location.hash') and '?n=' in ad.evaluate('location.hash'),'tocar el aviso abre la maqueta con la propuesta')
    ok(ad.locator('.nitem.flash').count()==1,'la propuesta del aviso se resalta')
    time.sleep(1); v=visible_full(ad,'.nitem.sel'); ok(v=='ok','la propuesta queda completa a la vista: '+v)
    # pedir detalle → aviso a Carla
    card=ad.locator('.nitem:has-text("Más espacio")')
    card.locator('button:has-text("Pedir detalle")').click(); ad.fill('.sheet textarea','¿Cuánto espacio?'); ad.click('.sheet button:has-text("Enviar")'); time.sleep(1)
    card2=ad.locator('.nitem:has-text("Quitar la fila 8")'); card2.locator('button:has-text("Descartar")').click(); time.sleep(1.5)
    ok(badge(gu)=='1','Carla tiene 1 aviso (detalle; descartar no avisa): '+badge(gu))
    items=open_avisos(gu); print(items); ok(any('pidió más detalle de tu propuesta en L2' in x and '¿Cuánto espacio?' in x for x in items),'aviso de detalle con la pregunta')
    ok(not any('descartad' in x for x in items),'sin aviso de descartada')
    gu.locator('.sheet .aviso').first.click(); gu.wait_for_selector('.nitem'); time.sleep(.8)
    ok(badge(gu)=='','al abrir el aviso queda leído')
    # Carla responde → aviso a la admin
    gc=gu.locator('.nitem:has-text("Más espacio")'); gc.locator('button:has-text("Responder")').click(); gu.fill('.nitem input[placeholder="Escribe una respuesta"]','Unos 8 px más'); gu.click('.nitem button:has-text("Enviar")'); time.sleep(1.5)
    ad.goto(revurl); ad.wait_for_selector('.bell'); time.sleep(1.5)
    items=open_avisos(ad); print(items); ok(any('Carla escribió en una propuesta de L2' in x and 'Unos 8 px' in x for x in items),'aviso de respuesta a la admin')
    ad.locator('.sheet .aviso:has-text("Unos 8 px")').click(); ad.wait_for_selector('.reply:has-text("Unos 8 px")'); time.sleep(1.5)
    ok(True,'el aviso de respuesta abre las respuestas'); v=visible_full(ad,'.nitem.sel'); ok(v=='ok','con las respuestas abiertas, la propuesta queda completa a la vista: '+v)
    ad.goto(revurl); ad.wait_for_selector('.bell'); time.sleep(1); items=open_avisos(ad)
    ad.click('.sheet button:has-text("Marcar todo como leído")'); time.sleep(1); ok(badge(ad)=='','marcar todo como leído')
    close(ad)
    # aprobar con deshacer: el aviso se quita
    ad.goto(revurl+'/s/L2'); ad.wait_for_selector('.nitem'); time.sleep(1)
    c=ad.locator('.nitem:has-text("Más espacio")'); c.locator('button:has-text("Aprobar")').click(); time.sleep(1.2)
    ok(badge(gu)=='1','al aprobar, Carla recibe aviso: '+badge(gu))
    ad.click('#toast button.toast-act'); time.sleep(1.5); ok(badge(gu)=='','Deshacer quita el aviso')
    # revisión nueva en el mismo proyecto → avisar a quienes participaron
    ad.goto(BASE+'?emu=1#/'); ad.wait_for_selector('text=Proyectos'); time.sleep(.5)
    ad.click('button:has-text("Revisión")'); ad.fill('.sheet input','Diseño 2.1'); ad.click('.sheet button:has-text("Crear")'); time.sleep(2)
    ad.click('.tab:has-text("Ajustes")'); ad.wait_for_selector('button:has-text("Avisar a quienes participaron antes")')
    ad.click('button:has-text("Avisar a quienes participaron antes")'); ad.wait_for_selector('.sheet:has-text("Avisar a")'); t=ad.inner_text('.sheet h2'); print(t)
    ad.click('.sheet button:has-text("Avisar")'); time.sleep(1.5); ok('Aviso enviado' in ad.inner_text('#toast'),'aviso de revisión nueva enviado')
    ok(badge(gu)=='1','Carla recibe el aviso de la revisión nueva')
    items=open_avisos(gu); ok(any('te invita a una revisión nueva' in x and 'Diseño 2.1' in x for x in items),'el aviso dice qué revisión')
    gu.locator('.sheet .aviso:has-text("revisión nueva")').click(); gu.wait_for_selector('text=Te invitaron',timeout=10000); ok(True,'el aviso abre la invitación')
    print('ERRS',[e for e in errs+errs2 if 'autocomplete' not in e]); b.close()
srv.terminate(); print('RESUMEN',sum(OK),'de',len(OK))
