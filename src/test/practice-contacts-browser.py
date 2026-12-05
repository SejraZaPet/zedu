import asyncio,json
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
OUT=Path('/tmp/browser/contacts');S='00000000-0000-4000-8000-000000000001'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width in [1280,390]:
   context=await signed_in_context(browser,viewport={'width':width,'height':1800 if width==1280 else 844})
   page=await context.new_page();sites=[];contacts=[];companies=[];errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   async def guard(route):
    req=route.request;path=urlparse(req.url).path.split('/')[-1];qs=parse_qs(urlparse(req.url).query);data=[]
    if path=='user_roles':data=[{'role':'school_admin'}]
    elif path=='profiles':data={'status':'approved','preferred_view':'school_admin','school_id':S} if 'school_id' not in qs else []
    elif path=='schools':data={'id':S,'name':'Testovací škola','registration_code':None}
    elif path=='school_modules':data={'enabled':True,'active_from':None,'active_to':None}
    elif path=='school_overview_stats':data=None
    elif path=='my_practice_employer_schools':data=[{'school_id':S,'school_name':'Testovací škola','all_fields':True,'field_keys':['hotelnictvi']}]
    elif path=='practice_companies':data=companies
    elif path=='practice_workplaces':data=sites
    elif path=='practice_workplace_contact_details':data=contacts
    elif path in ['create_practice_workplace_with_contact','import_practice_workplaces_with_contacts']:
     body=req.post_data_json;rows=[body['p_row']] if 'p_row' in body else body['p_rows']
     for v in rows:
      i=str(len(sites)+1);companies.append({'id':'company'+i,'school_id':S,'name':v['company_name'],'address':'','registration_number':'','archived_at':None})
      sites.append({'id':i,'school_id':S,'company_id':'company'+i,'name':v['name'],'address':'','field_keys':v['field_keys'],'archived_at':None})
      if v.get('contact_name'):contacts.append({'id':'c'+i,'school_id':S,'workplace_id':i,'name':v['contact_name'],'role':v.get('contact_role',''),'phone':v.get('contact_phone',''),'email':v.get('contact_email',''),'is_primary':True,'ended_at':None,'created_at':'2026-12-05'})
     data=sites[-1]['id'] if 'p_row' in body else [sites[-1]['id']]
    elif path=='save_practice_contact':
     v=req.post_data_json['p_contact'];site=req.post_data_json['p_workplace'];primary=req.post_data_json['p_primary']
     if primary:
      for c in contacts:
       if c['workplace_id']==site:c['is_primary']=False
     contacts.append({'id':'extra','school_id':S,'workplace_id':site,'name':v['contact_name'],'role':v['contact_role'],'phone':v['contact_phone'],'email':v['contact_email'],'is_primary':primary,'ended_at':None});data='extra'
    elif path=='get-user-auth-info':data={'profile':{'status':'approved','school_id':S},'roles':['school_admin']}
    elif path=='practice-workplace-portal':data={'status':'not_created'}
    await route.fulfill(status=200,content_type='application/json',body=json.dumps(data))
   await page.route('**/rest/v1/**',guard);await page.route('**/functions/v1/**',guard)
   await page.goto('http://localhost:8080/skola?view=employers',wait_until='networkidle')
   await page.goto('http://localhost:8080/skola?view=employers',wait_until='networkidle');await expect(page.get_by_role('heading',name='Zaměstnavatelé',exact=True)).to_be_visible(timeout=15000)
   await page.get_by_role('button',name='Přidat pracoviště',exact=True).click();d=page.get_by_role('dialog')
   for label,value in [('Název firmy','Test firma'),('Název pracoviště','Test hotel'),('Kontakt jméno','Test Kontakt'),('Funkce','Vedoucí'),('Telefon','+420 777 123 456'),('E-mail','test@example.test')]:await d.get_by_label(label,exact=True).fill(value)
   await d.get_by_text('Hotelnictví',exact=True).click()
   other=await context.new_page();await other.goto('about:blank');await page.bring_to_front();await other.close()
   await expect(d.get_by_label('Telefon',exact=True)).to_have_value('+420 777 123 456')
   await page.reload(wait_until='networkidle');d=page.get_by_role('dialog');await expect(d.get_by_label('E-mail',exact=True)).to_have_value('test@example.test')
   await d.get_by_role('button',name='Uložit',exact=True).click();await expect(d).to_have_count(0)
   await expect(page.get_by_role('link',name='+420777123456',exact=True)).to_have_attribute('href','tel:+420777123456')
   await expect(page.get_by_role('link',name='test@example.test',exact=True)).to_have_attribute('href','mailto:test%40example.test')
   await page.get_by_role('button',name='Detail a historie',exact=True).click();d=page.get_by_role('dialog')
   await d.get_by_label('Kontakt jméno',exact=True).fill('Druhý kontakt');await d.get_by_label('Telefon',exact=True).fill('777123457');await d.get_by_role('button',name='Uložit kontakt',exact=True).click()
   await expect(d.get_by_text('Druhý kontakt · Hlavní',exact=False)).to_be_visible()
   await page.keyboard.press('Escape');await page.get_by_text('Import CSV',exact=True).click()
   csv='Firma;IČO;Adresa firmy;Pracoviště;Adresa;Obory;Kontakt jméno;Telefon;E-mail\nCSV firma;;;CSV hotel;;hotelnictvi;CSV Kontakt;+420 777 123 458;csv@example.test'
   await page.get_by_label('CSV tabulka',exact=True).fill(csv);await page.reload(wait_until='networkidle');await page.get_by_text('Import CSV',exact=True).click();await expect(page.get_by_label('CSV tabulka',exact=True)).to_have_value(csv)
   async with page.expect_download() as dl:await page.get_by_role('button',name='Stáhnout šablonu CSV',exact=True).click()
   file=await (await dl.value).path();assert 'Kontakt jméno;Telefon;E-mail' in Path(file).read_text()
   await page.get_by_role('button',name='Zobrazit náhled',exact=True).click();await page.get_by_role('button',name='Potvrdit import (1)',exact=True).click();await expect(page.get_by_role('link',name='csv@example.test',exact=True)).to_be_visible()
   await page.reload(wait_until='networkidle');await expect(page.get_by_role('link',name='csv@example.test',exact=True)).to_be_visible()
   await page.screenshot(path=str(OUT/f'contacts-{width}.png'));assert not errors,errors;assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
   print(width,'form + focus + draft restore + save/read-back + second primary contact + CSV draft/template/import/read-back OK; simulated writes')
   await context.close()
  await browser.close()
asyncio.run(main())
