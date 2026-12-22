import json, urllib.request, subprocess, time, os
from playwright.sync_api import sync_playwright
BASE='http://localhost:8830/'
AUTH='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/'
def post(url, body, hdr=None):
    r=urllib.request.Request(url, json.dumps(body).encode(), {'Content-Type':'application/json', **(hdr or {})})
    return json.load(urllib.request.urlopen(r))
def make_user(email, pw, name, verified=False):
    d=post(AUTH+'accounts:signUp?key=x', {'email':email,'password':pw,'displayName':name,'returnSecureToken':True})
    if verified:
        post(AUTH+'accounts:update?key=x', {'localId':d['localId'],'emailVerified':True}, {'Authorization':'Bearer owner'})
    return d
def clear_emulators():
    for u in ['http://127.0.0.1:9099/emulator/v1/projects/revisor-maquetas/accounts','http://127.0.0.1:8080/emulator/v1/projects/revisor-maquetas/databases/(default)/documents']:
        urllib.request.urlopen(urllib.request.Request(u, method='DELETE'))
def start_server():
    return subprocess.Popen(['python3','-m','http.server','8830','--bind','127.0.0.1'], cwd='/home/user/revisor-maquetas', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def browser(p):
    return p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
def page_for(b, w=390, h=844, logs=None):
    ctx=b.new_context(viewport={'width':w,'height':h}, device_scale_factor=2, has_touch=False)
    ctx.add_init_script("try{if(!sessionStorage.getItem('rm-t-guia'))localStorage.setItem('rm-guia','1')}catch(e){}")
    pg=ctx.new_page()
    errs=logs if logs is not None else []
    pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR: '+str(e)))
    return ctx, pg, errs
# Propuestas en una maqueta (teléfono): abre la que tiene ese texto y devuelve su tarjeta
def ver(pg, text):
    if pg.locator('.viewp').count()==0: pg.click('.vbtn')
    if pg.locator('.vlist').count()==0 and pg.locator('button[aria-label="Ver la lista"]').count(): pg.click('button[aria-label="Ver la lista"]')
    if pg.locator('.vlist').count(): pg.click('.pitem:has-text("%s")'%text)
    c=pg.locator('.toolbar .nitem:has-text("%s")'%text); c.wait_for(); return c
def cerrar(pg): pg.click('button[aria-label="Cerrar propuestas"]')
# Lo que va en ⋮ de una propuesta
def mas(card, label): card.locator('button[aria-label="Más de esta propuesta"]').click(); card.page.click('.sheet .menu-item:has-text("%s")'%label)
