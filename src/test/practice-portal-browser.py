import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright,expect
OUT=Path('/tmp/browser/practice-portal');WORKPLACE='00000000-0000-4000-8000-000000000011'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width in [1280,390]:
   context=await browser.new_context(viewport={'width':width,'height':1800 if width==1280 else 844})
   await context.request.post('http://127.0.0.1:8094/reset')
   r=await context.request.post('http://127.0.0.1:8094/portal',headers={'Authorization':'Bearer local-test-school'},data={'action':'generate','workplaceId':WORKPLACE})
   assert r.status==200, await r.text()
   invitation=await r.json();token=invitation['token'];pin=invitation['pin']
   page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   calls=[]
   async def forward(route):
    data=route.request.post_data_json;calls.append(data['action'])
    response=await context.request.post('http://127.0.0.1:8094/portal',data=data)
    await route.fulfill(status=response.status,content_type='application/json',body=await response.text())
   await page.route('**/functions/v1/practice-workplace-portal',forward)
   await page.goto('http://localhost:8080/praxe/pozvanka#'+token,wait_until='networkidle')
   assert page.url=='http://localhost:8080/praxe/pozvanka'
   await expect(page.get_by_role('heading',name='Přístup pracoviště',exact=True)).to_be_visible()
   assert await page.locator('meta[name=robots]').get_attribute('content')=='noindex, nofollow, noarchive'
   await page.screenshot(path=str(OUT/f'login-{width}.png'))
   await page.get_by_label('PIN z přístupového listu').fill('00000000')
   await page.get_by_role('checkbox').check()
   await page.get_by_role('button',name='Přihlásit se PINem').click()
   await expect(page.get_by_role('alert')).to_contain_text('10 minut')
   await page.get_by_label('PIN z přístupového listu').fill(pin)
   await page.get_by_role('button',name='Přihlásit se PINem').click()
   await expect(page.get_by_role('heading',name='Žáci na pracovišti',exact=True)).to_be_visible()
   await expect(page.get_by_role('heading',name='A Testovací žák',exact=True)).to_be_visible()
   assert await page.get_by_text('Testovací žák B',exact=True).count()==0
   assert await page.get_by_text('Demo žák',exact=True).count()==0
   await page.screenshot(path=str(OUT/f'students-{width}.png'))
   await page.reload(wait_until='networkidle')
   await expect(page.get_by_role('heading',name='Žáci na pracovišti',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Otevřít týdny').click()
   await page.get_by_role('button',name='Detail týdne').click()
   await expect(page.get_by_text('Testovací příprava a obsluha.',exact=True)).to_be_visible()
   await page.get_by_label('Jméno potvrzující osoby',exact=True).fill('Testovací vedoucí')
   await page.get_by_label('Známka',exact=True).click()
   await page.get_by_role('option',name='1',exact=True).click()
   await page.get_by_label('Slovní hodnocení',exact=True).fill('Samostatně a pečlivě vykonaná práce.')
   await page.get_by_label('Potvrzuji uvedenou docházku').check()
   await page.get_by_role('button',name='Potvrdit hodiny a hodnocení',exact=True).click()
   await expect(page.get_by_text('Potvrzeno · 4 h',exact=True)).to_be_visible()
   await expect(page.get_by_text('Potvrdil/a: Testovací vedoucí',exact=True)).to_be_visible()
   assert await page.get_by_role('button',name='Potvrdit hodiny a hodnocení',exact=True).count()==0
   await page.screenshot(path=str(OUT/f'confirmed-{width}.png'))
   await page.reload(wait_until='networkidle')
   await page.get_by_role('button',name='Otevřít týdny').click();await page.get_by_role('button',name='Detail týdne').click()
   await expect(page.get_by_text('Potvrzeno · 4 h',exact=True)).to_be_visible()
   assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
   await page.get_by_role('button',name='Odhlásit se',exact=True).click()
   await expect(page.get_by_role('status')).to_contain_text('Jste odhlášeni')
   assert await page.evaluate("sessionStorage.getItem('bezli:practice-workplace-session:v1')") is None
   await page.screenshot(path=str(OUT/f'logout-{width}.png'))
   assert not errors,errors
   print(f'{width}: pozvánka mimo auth, noindex, odstraněný fragment, chybný/správný PIN, pouze A bez dema, obnova relace, detail docházky, potvrzení 4 h+známky+jména, read-back po reloadu, zámek a odhlášení; bez pageerror/přetečení')
   await context.close()
  await browser.close()
asyncio.run(main())
