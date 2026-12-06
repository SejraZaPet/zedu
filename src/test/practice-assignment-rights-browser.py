import asyncio,json
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
S='17840203-9bd6-47fc-97c3-726c4da82667'; C='bb230300-0000-4000-8000-000000000001'; W='bb230300-0000-4000-8000-000000000003'; U='4fbc5d51-172e-434a-a980-b52932f2bd9a'; OUT=Path('/tmp/browser/assignment-rights')
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True); ctx=await signed_in_context(b); page=await ctx.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  mode='readonly'; assigned={'qa1':'hotelnictvi'}; writes=[]; placements=[]
  async def guard(r):
   nonlocal assigned
   req=r.request; path=urlparse(req.url).path.split('/')[-1]; q=parse_qs(urlparse(req.url).query); data=None
   if path=='user_roles':data=[{'role':'school_admin'}] if q.get('user_id',[''])[0]=='eq.'+U else []
   elif path=='my_practice_access':data={'managed_class_ids':[C], 'attendance_class_ids':[C], 'leadership_school_ids':[S] if mode=='manager' else [],'lead_field_keys':[{'school_id':S,'field_key':'hotelnictvi'}] if mode=='lead' else [],'student_class_ids':[]}
   elif path=='profiles':
    if q.get('id',[''])[0]=='eq.'+U:data={'id':U,'school_id':S,'status':'approved','preferred_view':'school_admin','first_name':'QA','last_name':'Kontrola'}
    elif 'id' in q:data=[{'id':'qa1','first_name':'Jana','last_name':'Testová'},{'id':'qa2','first_name':'Petr','last_name':'Testový'}]
    else:data=[]
   elif path=='schools':data={'id':S,'name':'Testovací škola'} if 'application/vnd.pgrst.object' in req.headers.get('accept','') else [{'id':S,'name':'Testovací škola'}]
   elif path=='classes':data=[{'id':C,'name':'Testovací smíšená třída','school_id':S}]
   elif path=='class_practice_fields':data=[{'class_id':C,'school_id':S,'field_key':f} for f in ['hotelnictvi','ekonomika']]
   elif path=='class_members':data=[{'user_id':'qa1'},{'user_id':'qa2'}]
   elif path=='practice_class_student_roster':data=[{'student_id':'qa1','display_name':'Jana Testová','first_name':'Jana','last_name':'Testová','email':None},{'student_id':'qa2','display_name':'Petr Testový','first_name':'Petr','last_name':'Testový','email':None}]
   elif path=='student_practice_fields':data=[{'student_id':s,'field_key':f} for s,f in assigned.items()]
   elif path=='practice_assign_student_fields':
    assert mode!='readonly';arg=req.post_data_json;assigned.update({s:arg['p_field'] for s in arg['p_students']});writes.append('field');data=len(arg['p_students'])
   elif path=='school_modules':data=[{'school_id':S,'module':'practice_diary','enabled':True,'active_from':None,'active_to':None}]
   elif path=='practice_employer_school_ids':data=[S]
   elif path=='practice_companies':data=[{'id':'company','school_id':S,'name':'QA firma','created_by':U,'archived_at':None}]
   elif path=='practice_workplaces':data=[{'id':W,'school_id':S,'company_id':'company','name':'QA hotel','field_keys':['hotelnictvi'],'created_by':U,'archived_at':None}]
   elif path=='practice_workplace_student_data':data={'students':[{'student_id':'qa1','class_id':C,'class_name':'QA třída','name':'Jana Testová','field_key':'hotelnictvi','period_to':'2027-06-30'}], 'placements':placements, 'workplaces':[{'id':W,'name':'QA hotel','field_keys':['hotelnictvi']}]}
   elif path=='practice_assign_students_to_workplace_classes':
    assert mode!='readonly';writes.append('workplace');arg=req.post_data_json;assert arg['p_classes']==[C];placements.append({'id':'qa-placement','student_id':'qa1','class_id':arg['p_classes'][0],'workplace_id':W,'valid_from':arg['p_from'],'valid_to':arg['p_to'],'ended_at':None});data=1
   elif path in ['class_practice_periods','school_staff_roles','school_leadership_delegates','practice_workplace_contacts','practice_workplace_contact_details','practice_employer_contacts','practice_workplace_agreements','practice_workplace_invitations','practice_placements','banners','notifications']:data=[]
   elif req.method not in ['GET','HEAD','OPTIONS'] and '/rpc/' not in req.url:await r.abort();return
   if data is not None:await r.fulfill(status=200,body=json.dumps(data),content_type='application/json')
   else:await r.continue_()
  await page.route('**/rest/v1/**',guard)
  await page.add_init_script("if(location.origin==='http://localhost:8080')localStorage.removeItem('Bezli:view-as-role')")
  for width in [1280,390]:
   await page.set_viewport_size({'width':width,'height':1800 if width==1280 else 844})
   mode='readonly';placements.clear(); await page.goto('http://localhost:8080/skola?view=practice-classes',wait_until='networkidle');await page.get_by_role('combobox',name='Vybrat třídu',exact=True).click();await page.get_by_role('option',name='Testovací smíšená třída').click()
   await page.get_by_text('Testová Jana',exact=True).wait_for();assert await page.get_by_role('button',name='Přiřadit vybraným',exact=False).count()==0;assert await page.get_by_label('Obor k přiřazení').count()==0;await page.get_by_role('button',name='Nastavit období praxe',exact=True).click();assert await page.evaluate("document.activeElement?.id?.startsWith('period-from-')")
   await page.get_by_role('region',name='Obory žáků').screenshot(path=str(OUT/f'readonly-fields-{width}.png'))
   await page.goto('http://localhost:8080/skola?view=employers',wait_until='networkidle');await page.get_by_text('QA hotel',exact=True).first.wait_for();assert await page.get_by_role('button',name='Přidat žáky',exact=True).count()==0;await page.screenshot(path=str(OUT/f'readonly-workplace-{width}.png'))
   mode='lead';await page.goto('http://localhost:8080/skola?view=practice-classes',wait_until='networkidle');await page.get_by_role('combobox',name='Vybrat třídu',exact=True).click();await page.get_by_role('option',name='Testovací smíšená třída').click();await page.get_by_label('Obor k přiřazení').click();await page.get_by_role('option',name='Hotelnictví',exact=True).wait_for();assert await page.get_by_role('option',name='Ekonomika',exact=True).count()==0;await page.get_by_role('option',name='Hotelnictví',exact=True).click();await page.locator('li').filter(has_text='Testový Petr').get_by_role('checkbox').check();await page.get_by_role('button',name='Přiřadit vybraným',exact=False).click();await page.get_by_role('status').filter(has_text='přiřazen').wait_for();await page.screenshot(path=str(OUT/f'lead-fields-{width}.png'))
   await page.goto('http://localhost:8080/skola?view=employers',wait_until='networkidle');await page.get_by_role('button',name='Přidat žáky',exact=True).first.click();await page.get_by_text('Testová Jana',exact=True).wait_for();await page.get_by_text('Testová Jana',exact=True).locator('..').locator('..').get_by_role('checkbox').check();await page.get_by_role('button',name='Přidat vybrané',exact=False).click();await page.get_by_role('status').filter(has_text='Přidáno žáků').wait_for();await page.get_by_text('Aktuálně zde: 1 žáků',exact=True).wait_for();await page.screenshot(path=str(OUT/f'lead-workplace-{width}.png'));placements[0]['class_id']='missing-class';await page.reload(wait_until='networkidle');await page.get_by_text('Žák není členem třídy.',exact=True).wait_for();await page.get_by_text('Testová Jana',exact=True).wait_for();await page.screenshot(path=str(OUT/f'mismatch-workplace-{width}.png'))
   assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth');print(width,'readonly hidden; lead only own field; simulated saves passed')
  assert not errors,errors;print('errors 0, intercepted writes',writes);await b.close()
asyncio.run(main())
