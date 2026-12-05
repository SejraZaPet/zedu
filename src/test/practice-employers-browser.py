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
  sim=True
  for width in [1280,390]:
   state={t:[] for t in tables};await page.set_viewport_size({'width':width,'height':1800 if width==1280 else 844});await page.reload(wait_until='networkidle');await page.get_by_role('button',name='Přidat pracoviště',exact=True).click();dialog=page.get_by_role('dialog')
   await dialog.get_by_role('button',name='Uložit',exact=True).click();await dialog.get_by_role('alert').filter(has_text='Vyplňte pracoviště a obory.').wait_for();results.append(f'{width}: prázdný formulář/chyba viditelná v dialogu')
   await dialog.get_by_label('Název firmy',exact=True).fill('Žluťoučká firma');await dialog.get_by_label('Název pracoviště',exact=True).fill('Hotel Žatec');await dialog.get_by_label('IČO',exact=True).fill('abc');await dialog.get_by_label('Hotelnictví',exact=True).check();await dialog.get_by_label('Ekonomika',exact=True).check();await dialog.get_by_role('button',name='Uložit',exact=True).click();await dialog.get_by_role('alert').filter(has_text='IČO musí mít 8 číslic.').wait_for()
   await dialog.get_by_label('IČO',exact=True).fill('00123456');await dialog.get_by_role('button',name='Uložit',exact=True).click();await page.get_by_role('heading',name='Hotel Žatec',exact=True).wait_for();await page.get_by_text('Dohoda chybí',exact=True).wait_for();results.append(f'{width}: vytvořená firma/pracoviště/2 obory/chybné IČO/uložený výsledek')
   await page.get_by_role('button',name='Detail a historie',exact=True).click();dialog=page.get_by_role('dialog')
   await dialog.get_by_label('Platnost od',exact=True).fill('2026-12-01');await dialog.get_by_label('Jméno kontaktní osoby',exact=True).fill('První kontakt');await dialog.get_by_label('Kontakt',exact=True).fill('Interní poznámka');await dialog.get_by_role('button',name='Přidat kontakt',exact=True).click();await dialog.get_by_text('První kontakt',exact=True).wait_for()
   await dialog.get_by_label('Platnost do',exact=True).fill('2026-12-04');await dialog.get_by_role('button',name='Ukončit kontakt',exact=True).click();await dialog.get_by_text('Interní poznámka · 2026-12-01 – 2026-12-04',exact=True).wait_for()
   await dialog.get_by_label('Platnost od',exact=True).fill('2026-12-05');await dialog.get_by_label('Platnost do',exact=True).fill('');await dialog.get_by_label('Jméno kontaktní osoby',exact=True).fill('Nový kontakt');await dialog.get_by_role('button',name='Přidat kontakt',exact=True).click();await dialog.get_by_text('Nový kontakt',exact=True).wait_for();await dialog.get_by_text('První kontakt',exact=True).wait_for();results.append(f'{width}: ukončený kontakt + nový/historie')
   await dialog.get_by_label('Platnost od',exact=True).fill('2026-12-01');await dialog.get_by_label('Platnost do',exact=True).fill('2026-12-04');await dialog.get_by_role('button',name='Přidat stav dohody',exact=True).click();await dialog.get_by_text('Historický záznam byl přidán.',exact=True).wait_for();await page.keyboard.press('Escape');await page.get_by_text('Dohoda vypršela',exact=True).wait_for();await page.get_by_role('button',name='Detail a historie',exact=True).click();dialog=page.get_by_role('dialog');await dialog.get_by_label('Platnost od',exact=True).fill('2026-12-05');await dialog.get_by_label('Platnost do',exact=True).fill('2026-12-12');await dialog.get_by_role('button',name='Přidat stav dohody',exact=True).click()
   await dialog.get_by_role('button',name='Připravit pozvánku',exact=True).click();await dialog.get_by_role('button',name='Kopírovat odkaz',exact=True).click();link=await page.evaluate('navigator.clipboard.readText()');assert link.endswith('#'+'a'*64);await dialog.get_by_role('button',name='Kopírovat text',exact=True).click();text=await page.evaluate('navigator.clipboard.readText()');assert link in text and 'Žluťoučká' not in text;results.append(f'{width}: dohoda vypršela/podepsaná + pozvánka/odkaz/text bez osobních údajů')
   await dialog.screenshot(path=str(OUT/f'detail-{width}.png'))
   await dialog.get_by_role('button',name='Archivovat',exact=True).click();await dialog.get_by_text('Pracoviště archivováno.',exact=True).wait_for();await page.keyboard.press('Escape');await page.get_by_text('Zatím žádná odpovídající pracoviště.',exact=True).wait_for();await page.get_by_label('Včetně archivu',exact=True).check();await page.get_by_role('button',name='Detail a historie',exact=True).click();dialog=page.get_by_role('dialog');await dialog.get_by_role('button',name='Obnovit pracoviště',exact=True).click();await dialog.get_by_text('Pracoviště obnoveno.',exact=True).wait_for();await page.keyboard.press('Escape');await page.get_by_text('Dohoda podepsána',exact=True).wait_for();results.append(f'{width}: archiv/obnova/filtr/read-back')
   await page.get_by_label('Hledat zaměstnavatele',exact=True).fill('nenalezeno');await page.get_by_text('Zatím žádná odpovídající pracoviště.',exact=True).wait_for();await page.get_by_label('Hledat zaměstnavatele',exact=True).fill('Žatec');await page.get_by_role('heading',name='Hotel Žatec',exact=True).wait_for();await page.get_by_label('Hledat zaměstnavatele',exact=True).fill('')
   await page.get_by_text('Import CSV',exact=True).click();await page.get_by_label('CSV tabulka',exact=True).fill('Firma;IČO;Adresa firmy;Pracoviště;Adresa;Obory\n=1+1;;;B;;ekonomika');await page.get_by_role('button',name='Zobrazit náhled',exact=True).click();await page.get_by_text('Buňky začínající =, +, - nebo @ nejsou povoleny; vložte prostý text bez vzorců.',exact=True).wait_for();assert await page.get_by_role('button',name='Potvrdit import (1)',exact=True).is_disabled()
   await page.get_by_label('CSV tabulka',exact=True).fill('Firma,IČO,Adresa firmy,Pracoviště,Adresa,Obory\nČeská firma,12345678,Žatec,Kuchyň,Česká,hotelnictvi');await page.get_by_role('button',name='Zobrazit náhled',exact=True).click();await page.get_by_role('button',name='Potvrdit import (1)',exact=True).click();await page.get_by_role('heading',name='Kuchyň',exact=True).wait_for();results.append(f'{width}: CSV chyby/náhled/atomický simulovaný import/UTF-8/read-back')
   assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth');await page.screenshot(path=str(OUT/f'list-{width}.png'))
   await page.get_by_text('Import CSV',exact=True).click();await page.get_by_label('CSV tabulka',exact=True).fill('Firma;IČO;Adresa firmy;Pracoviště;Adresa;Obory\n<script>alert(1)</script>;;;Script pracoviště;;hotelnictvi');await page.get_by_role('button',name='Zobrazit náhled',exact=True).click();await page.get_by_text('2. <script>alert(1)</script> → Script pracoviště',exact=True).wait_for();assert await page.locator('section script').count()==0;results.append(f'{width}: HTML/script v CSV zobrazen jen jako text')
   slow=True;await page.get_by_role('button',name='Obnovit',exact=True).click();await page.get_by_text('Načítám zaměstnavatele…',exact=True).wait_for();await page.get_by_role('heading',name='Kuchyň',exact=True).wait_for();slow=False;results.append(f'{width}: načítací stav a dokončené načtení')
   await page.get_by_role('button',name='Detail a historie',exact=True).first.click();await page.keyboard.press('Tab');assert await page.get_by_role('dialog').evaluate('(dialog)=>dialog.contains(document.activeElement)');await page.keyboard.press('Escape');assert await page.get_by_role('button',name='Detail a historie',exact=True).first.evaluate('(button)=>document.activeElement===button');results.append(f'{width}: focus uvnitř dialogu a návrat po Escape')
   # Full loading across PostgREST pages; final UI pagination must reach final row.
   state['practice_workplaces']=[{'id':f'seed-{i}','school_id':S,'company_id':'company','name':f'Pracoviště {i:04d}','address':'Žatec','field_keys':['hotelnictvi'],'archived_at':None} for i in range(1205)]
   await page.get_by_role('button',name='Obnovit',exact=True).click();await page.get_by_text('Strana 1 z 61 · 1205 pracovišť',exact=True).wait_for();await page.get_by_role('button',name='Další',exact=True).click();await page.get_by_role('heading',name='Pracoviště 0020',exact=True).wait_for();await page.get_by_label('Hledat zaměstnavatele',exact=True).fill('1204');await page.get_by_role('heading',name='Pracoviště 1204',exact=True).wait_for();results.append(f'{width}: 1205 řádků/stránkování/vyhledání posledního za limitem 1000')
   fail=True;await page.get_by_role('button',name='Obnovit',exact=True).click();await page.get_by_role('alert').filter(has_text='Seznam zaměstnavatelů se nepodařilo načíst.').wait_for();await page.get_by_role('button',name='Obnovit',exact=True).click();await page.get_by_role('heading',name='Pracoviště 1204',exact=True).wait_for();results.append(f'{width}: chyba načtení + úspěšné opakování')
  (OUT/'results.json').write_text(json.dumps({'results':results,'page_errors':errors},ensure_ascii=False,indent=2));print(json.dumps({'results':results,'page_errors':errors},ensure_ascii=False));await browser.close()
asyncio.run(main())
