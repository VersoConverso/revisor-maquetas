# Invitaciones de un solo uso: solo con la cuenta invitada, se gastan al entrar, la administración las desactiva. Correr después de e2e.py.
import sys; sys.path.insert(0,'.')
from lib import *
revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
OK=[]
def ok(c,m): OK.append(c); print(('PASS ' if c else 'FAIL ')+m)
make_user('ana@gmail.com','secreto123','Ana Ruiz',verified=True)
make_user('beto@gmail.com','secreto123','Beto',verified=True)
SHARE="navigator.share=async(d)=>{window.__shared=d.url}"
def login(pg, mail):
    pg.goto(BASE+'?emu=1#/entrar'); pg.fill('input[type=email]',mail); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]'); time.sleep(2)
def make_invite(ad, mail):
    ad.fill('input[aria-label="Correo de Google de la persona"]', mail); ad.click('button:has-text("Crear invitación")')
    u=None
    for _ in range(40):
        u=ad.evaluate('window.__shared')
        if u: break
        time.sleep(.25)
    ad.evaluate('window.__shared'); ad.evaluate('window.__shared=null'); return u
def try_join(pg, url):
    pg.goto(url.replace('/#/','/?emu=1#/')); pg.wait_for_selector('text=Te invitaron'); pg.click('button:has-text("Entrar como")'); time.sleep(2.5)
with sync_playwright() as p:
    b=browser(p)
    ca,ad,errs=page_for(b); ca.set_default_timeout(15000); ca.add_init_script(SHARE)
    login(ad,'aclarasiones@gmail.com'); ad.goto(revurl+'?t=ajustes'); ad.wait_for_selector('text=Invitar a una cuenta')
    ok(ad.locator('text=Todavía no has invitado a nadie así.').count()==1,'sin invitaciones al empezar')
    ad.fill('input[aria-label="Correo de Google de la persona"]','no es correo'); ad.click('button:has-text("Crear invitación")'); time.sleep(.5)
    ok(ad.locator('text=Escribe un correo válido.').count()==1,'avisa si el correo no es válido')
    url=make_invite(ad,'  Ana@Gmail.com '); ok('#/invitacion/' in url,'crea el enlace de invitación: '+url[-40:])
    ad.wait_for_selector('.invite.pending:has-text("ana@gmail.com")'); ok(True,'aparece en la lista como «Sin usar» con el correo en minúsculas')
    # Beto no puede usarla
    cb,be,_=page_for(b); cb.set_default_timeout(15000)
    login(be,'beto@gmail.com'); try_join(be,url)
    ok(be.locator('text=Esta invitación es para otra cuenta de Google').count()==1,'otra cuenta no entra y se le explica')
    ok('/invitacion/' in be.evaluate('location.hash'),'se queda en la invitación')
    ok(be.locator('text=Solo pruebas').count()==0,'con invitación no hay entrada con solo el nombre')
    # Ana sí
    cn,an,errs2=page_for(b); cn.set_default_timeout(15000)
    login(an,"ana@gmail.com"); try_join(an,url); an.wait_for_selector(".tile")
    ok(an.evaluate('location.hash').startswith('#/r/'),'la invitada entra a la revisión')
    ad.reload(); ad.wait_for_selector('.invite.used:has-text("ana@gmail.com")'); ok(True,'la invitación queda «Usada»')
    ok(ad.locator('.invite.used button:has-text("Desactivar")').count()==0,'una usada no se puede desactivar')
    ok(ad.locator('.row-card:has-text("Ana Ruiz"):has-text("Con invitación")').count()==1,'en «Quién entró» sale Ana «Con invitación»')
    try_join(an,url); an.wait_for_selector('.tile'); ok(True,'Ana puede volver a abrir su enlace (ya es suyo)')
    # Beto con su propia invitación desactivada
    url2=make_invite(ad,'beto@gmail.com'); ad.wait_for_selector('.invite.pending:has-text("beto@gmail.com")')
    ad.click('.invite.pending:has-text("beto@gmail.com") button:has-text("Desactivar")'); ad.wait_for_selector('.invite.off:has-text("beto@gmail.com")'); ok(True,'la administración la desactiva')
    try_join(be,url2); ok(be.locator('text=Esta invitación se desactivó').count()==1,'Beto no entra con la desactivada')
    ad.click('#toast button.toast-act'); ad.wait_for_selector('.invite.pending:has-text("beto@gmail.com")'); ok(True,'Deshacer la vuelve a activar')
    try_join(be,url2); be.wait_for_selector('.tile'); ok(True,'Beto entra con su invitación activa')
    # Carla (otra persona de Ana) no puede reusar la de Ana
    make_user('carla2@gmail.com','secreto123','Carla2',verified=True)
    cc,cl,_=page_for(b); cc.set_default_timeout(15000); login(cl,'carla2@gmail.com'); try_join(cl,url)
    ok(cl.locator('text=Esta invitación es para otra cuenta').count()==1,'la invitación usada no sirve a nadie más')
    bad=[e for e in errs+errs2 if 'PAGEERROR' in e]; ok(not bad,'sin errores de página: '+str(bad[:2]))
    b.close()
srv.terminate()
print(f'\nRESUMEN invitaciones: {sum(OK)}/{len(OK)}'); sys.exit(0 if all(OK) else 1)
