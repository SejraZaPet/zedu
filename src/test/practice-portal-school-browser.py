import asyncio,json
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
OUT=Path('/tmp/browser/practice-portal');S='17840203-9bd6-47fc-97c3-726c4da82667';W='00000000-0000-4000-8000-000000000011';U='4fbc5d51-172e-434a-a980-b52932f2bd9a'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width in [1280,390]:
   context=await signed_in_context(browser,viewport={'width':width,'height':1800 if width==1280 else 844})
   await context.request.post('http://127.0.0.1:8094/reset')
   page=await context.new_page();await page.add_init_script("if(location.origin==='http://localhost:8080')localStorage.removeItem('Bezli:view-as-role')");errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   async def guard(route):
    path=urlparse(route.request.url).path.split('/')[-1]
    data=None
    if path=='my_practice_employer_schools':data=[{'school_id':S,'school_name':'Testovací škola','all_fields':True,'field_keys':['hotelnictvi']}]
    elif path=='practice_companies':data=[{'id':'company','school_id':S,'name':'Testovací firma','address':'','registration_number':'','archived_at':None,'created_by':U}]
    elif path=='practice_workplaces':data=[{'id':W,'school_id':S,'company_id':'company','name':'Testovací pracoviště A','address':'Testovací adresa','field_keys':['hotelnictvi'],'archived_at':None,'created_by':U}]
    elif path in ['practice_workplace_contacts','practice_workplace_agreements']:data=[]
    elif path=='practice-workplace-portal':
     r=await context.request.post('http://127.0.0.1:8094/portal',headers={'Authorization':'Bearer local-test-school'},data=route.request.post_data_json)
     await route.fulfill(status=r.status,content_type='application/json',body=await r.text());return
    if data is not None:await route.fulfill(status=200,content_type='application/json',body=json.dumps(data));return
    if route.request.method in ['GET','HEAD','OPTIONS'] or '/rpc/my_' in route.request.url or '/rpc/get_' in route.request.url or '/rpc/school_' in route.request.url or path=='get-user-auth-info':await route.continue_()
    else:await route.abort()
   await page.route('**/rest/v1/**',guard);await page.route('**/functions/v1/**',guard)
   await page.goto('http://localhost:8080/skola?view=employers',wait_until='networkidle')
   
   if '/student' in page.url:
    await page.goto('http://localhost:8080/skola?view=employers',wait_until='networkidle')
   await expect(page.get_by_role('heading',name='Zaměstnavatelé',exact=True)).to_be_visible(timeout=30000)
   await page.get_by_role('button',name='Detail a historie',exact=True).click()
   await expect(page.get_by_text('Stav: Nevygenerováno',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Vygenerovat přístupový list',exact=True).click()
   dialog=page.get_by_role('dialog').filter(has=page.get_by_role('heading',name='Přístupový list A4',exact=True))
   await expect(dialog.get_by_role('button',name='Vytisknout A4',exact=True)).to_be_visible()
   assert await dialog.locator('svg').filter(has=page.locator('title')).count()==1
   assert await dialog.get_by_text('Testovací žák A',exact=True).count()==0
   await page.evaluate("""() => { const append=document.body.append.bind(document.body); document.body.append=(...nodes)=>{append(...nodes);for(const node of nodes){if(node instanceof HTMLIFrameElement&&node.contentWindow){node.contentWindow.print=()=>{window.__printCheck={a4:node.contentDocument.querySelector('style').textContent.includes('size:A4'),qr:node.contentDocument.querySelectorAll('svg').length===1,noStudents:!node.contentDocument.body.textContent.includes('Testovací žák')};};}}}; }""")
   await dialog.get_by_role('button',name='Vytisknout A4',exact=True).click()
   assert await page.evaluate('window.__printCheck')=={'a4':True,'qr':True,'noStudents':True}
   # Do not capture/print a screenshot containing a PIN/token, even test-only ones.
   await dialog.get_by_role('button',name='Zavřít a skrýt PIN',exact=True).click()
   await expect(page.get_by_text('Stav: Nepoužito',exact=True)).to_be_visible()
   assert await page.get_by_text('PIN:',exact=False).count()==0
   await page.get_by_role('button',name='Zrušit přístup',exact=True).click()
   confirm=page.get_by_role('dialog').filter(has=page.get_by_role('heading',name='Zrušit přístup pracoviště?',exact=True))
   await confirm.get_by_role('button',name='Zrušit přístup',exact=True).click()
   await expect(page.get_by_text('Stav: Zrušeno',exact=True)).to_be_visible()
   await expect(page.get_by_text('Odesílání e-mailem bude doplněno po propojení Resendu.',exact=True)).to_be_visible()
   await page.get_by_text('Stav: Zrušeno',exact=True).scroll_into_view_if_needed()
   await page.screenshot(path=str(OUT/f'school-{width}.png'))
   assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
   assert not errors,errors
   print(f'{width}: přihlášená škola + místní rollback zápisy, A4 list/QR bez žáků, jednorázové skrytí PINu, nepoužito/zrušeno a vypnuté e-maily; bez pageerror/přetečení; A4 tiskový dokument ověřen, fyzický tisk neověřen')
   await context.close()
  await browser.close()
asyncio.run(main())
