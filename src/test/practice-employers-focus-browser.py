# Sandbox regression; run lovable auth-session --json --self separately first. All writes are intercepted locally.
import asyncio,json,copy
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
OUT=Path("/tmp/browser/employers-regression");OUT.mkdir(parents=True,exist_ok=True);S='17840203-9bd6-47fc-97c3-726c4da82667';U='4fbc5d51-172e-434a-a980-b52932f2bd9a'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True);context=await signed_in_context(browser,viewport={'width':1280,'height':1800},permissions=['clipboard-read','clipboard-write']);page=await context.new_page()
  await page.add_init_script("if(location.origin==='http://localhost:8080')localStorage.removeItem('Bezli:view-as-role')")
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)));results=[];state={};sim=False;fail=False;slow=False
  tables=['practice_companies','practice_workplaces','practice_workplace_contacts','practice_workplace_agreements']
  async def guard(route):
   nonlocal fail,slow
   req=route.request;url=req.url;path=urlparse(url).path.split('/')[-1];qs=parse_qs(urlparse(url).query)
   if sim and path in tables:
    if slow:await asyncio.sleep(.7)
    if fail:fail=False;await route.fulfill(status=500,content_type='application/json',body=json.dumps({'message':'simulated load error'}));return
    data=state[path]
    if req.method=='POST':
     v=req.post_data_json;v={'id':f'{path}-{len(data)+1}','created_at':'2026-12-05T08:00:00Z','created_by':U,'archived_at':None,'valid_to':None,**v};data.append(v);response=[]
    elif req.method=='PATCH':
     selected=[v for v in data if v['id']==qs.get('id',[''])[0].removeprefix('eq.')]
     for v in selected:v.update(req.post_data_json)
     response=selected
    else:
     offset=int(qs.get('offset',['0'])[0]);limit=int(qs.get('limit',['500'])[0]);response=data[offset:offset+limit]
    await route.fulfill(status=200,content_type='application/json',body=json.dumps(response));return
   if sim and path=='my_practice_employer_schools':await route.fulfill(status=200,content_type='application/json',body=json.dumps([{'school_id':S,'school_name':'Testovací škola','all_fields':True,'field_keys':['hotelnictvi','ekonomika','kombinovane_lyceum','vyrobce_potravin','kuchar_cisnik','podnikani']}]));return
   if sim and path=='import_practice_workplaces':
    for v in req.post_data_json['p_rows']:
     company={'id':'company','school_id':S,'name':v['company_name'],'address':v.get('company_address',''),'registration_number':v.get('registration_number',''),'archived_at':None};state['practice_companies'].append(company)
     state['practice_workplaces'].append({'id':f"site-{len(state['practice_workplaces'])+1}",'school_id':S,'company_id':'company','name':v['name'],'address':v.get('address',''),'field_keys':v['field_keys'],'archived_at':None})
    await route.fulfill(status=200,content_type='application/json',body='["site-1"]');return
   if sim and path=='prepare_practice_workplace_invitation':await route.fulfill(status=200,content_type='application/json',body=json.dumps({'id':'invite','token':'a'*64,'expires_at':'2026-12-12T08:00:00Z'}));return
   if req.method in ['GET','HEAD','OPTIONS'] or '/rpc/my_' in url or '/rpc/get_' in url or '/rpc/school_' in url or '/functions/v1/get-user-auth-info' in url:await route.continue_()
   else:await route.abort()
  await page.route('**/rest/v1/**',guard);await page.route('**/functions/v1/**',guard)
  await page.goto('http://localhost:8080',wait_until='networkidle');await page.evaluate("localStorage.removeItem('Bezli:view-as-role')")
  for attempt in range(3):
   await page.evaluate("localStorage.removeItem('Bezli:view-as-role')");await page.goto('http://localhost:8080/skola?view=employers',wait_until='networkidle')
   if '/skola' in page.url:break
  print('start',page.url,(await page.locator('body').inner_text())[:1400],errors);await page.screenshot(path=str(OUT/'start.png'));await page.get_by_role('heading',name='Zaměstnavatelé',exact=True).wait_for(timeout=30000);await page.get_by_text('Zatím žádná odpovídající pracoviště.',exact=True).wait_for();results.append('skutečná přihlášená relace/prázdný seznam');await page.screenshot(path=str(OUT/'real-empty.png'))
  sim=True;state={t:[] for t in tables};await page.reload(wait_until='networkidle')
  await page.get_by_role('button',name='Přidat pracoviště',exact=True).click();dialog=page.get_by_role('dialog')
  await dialog.get_by_label('Název firmy',exact=True).fill('Žluťoučká firma');await dialog.get_by_label('Název pracoviště',exact=True).fill('Hotel Žatec')
  await page.get_by_text('Import CSV',exact=True).count()
  # switch window away and back: blur, hidden, visible, focus (triggers auth auto-refresh + focus refetches)
  await page.evaluate("""()=>{window.dispatchEvent(new Event('blur'));Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});document.dispatchEvent(new Event('visibilitychange'));}""")
  await page.evaluate("""()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));}""")
  p2=await context.new_page();await p2.goto('about:blank');await page.bring_to_front()
  from playwright.async_api import expect
  await expect(dialog.get_by_label('Název pracoviště',exact=True)).to_have_value('Hotel Žatec');results.append('fokus/visibility: pole zůstala')
  # hard remount (reload) restores draft from sessionStorage
  await page.reload(wait_until='networkidle');dialog=page.get_by_role('dialog')
  await expect(dialog.get_by_label('Název firmy',exact=True)).to_have_value('Žluťoučká firma');await expect(dialog.get_by_label('Název pracoviště',exact=True)).to_have_value('Hotel Žatec');results.append('remount: koncept obnoven')
  await page.keyboard.press('Escape');await expect(dialog).to_have_count(0)
  await page.get_by_text('Import CSV',exact=True).click();await page.get_by_label('CSV tabulka',exact=True).fill('Firma;IČO;Adresa firmy;Pracoviště;Adresa;Obory\nA;00123456;x;B;y;hotelnictvi')
  await page.reload(wait_until='networkidle');await page.get_by_text('Import CSV',exact=True).click()
  await expect(page.get_by_label('CSV tabulka',exact=True)).to_have_value('Firma;IČO;Adresa firmy;Pracoviště;Adresa;Obory\nA;00123456;x;B;y;hotelnictvi');results.append('CSV obnoveno po remountu')
  await expect(page.get_by_role('dialog')).to_have_count(0);results.append('zrušený formulář se neobnovil')
  print(results,errors);await browser.close()
asyncio.run(main())
