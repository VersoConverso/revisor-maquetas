import sys; sys.path.insert(0,'.')
from lib import *
revurl=open('/tmp/e2e/revurl.txt').read().strip()
srv=start_server(); time.sleep(1)
with sync_playwright() as p:
    b=browser(p); ctx,pg,errs=page_for(b, 900, 900); ctx.set_default_timeout(15000)
    pg.goto(BASE+'?emu=1#/entrar'); pg.fill('input[type=email]','aclarasiones@gmail.com'); pg.fill('input[type=password]','secreto123'); pg.click('button[type=submit]'); pg.wait_for_selector('text=Proyectos')
    pg.goto(revurl+'?t=prompt'); pg.wait_for_selector('textarea.promptbox'); time.sleep(1)
    with pg.expect_download() as d: pg.click('button:has-text("Bajar capturas")')
    dl=d.value; dl.save_as('/tmp/e2e/cap.zip'); print('descargó',dl.suggested_filename)
    pg.screenshot(path='/tmp/e2e/18_prompt_wide.png')
    print('ERRS',errs); b.close()
srv.terminate()
