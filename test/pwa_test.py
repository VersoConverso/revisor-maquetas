import sys; sys.path.insert(0,'.')
from lib import *
srv=start_server(); time.sleep(1)
with sync_playwright() as p:
    b=browser(p); ctx,pg,errs=page_for(b)
    pg.goto(BASE+'?emu=1#/entrar'); pg.wait_for_selector('form')
    m=pg.evaluate("fetch('manifest.webmanifest').then(r=>r.json()).then(j=>j.name+' '+j.display)"); print('manifest',m)
    print('link', pg.evaluate("!!document.querySelector('link[rel=manifest]')"))
    time.sleep(2.5)
    sw=pg.evaluate("navigator.serviceWorker.getRegistrations().then(r=>r.length)"); print('sw registros',sw)
    ok=[e for e in errs if 'CSP' in e or 'Content Security' in e]; print('CSP',ok[:2]); print('ERRS',[e for e in errs if 'Canvas2D' not in e][:5])
    b.close()
srv.terminate()
