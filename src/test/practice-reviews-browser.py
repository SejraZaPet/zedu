import asyncio,json
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
U='4fbc5d51-172e-434a-a980-b52932f2bd9a';S='17840203-9bd6-47fc-97c3-726c4da82667';C='d7f604fc-c6dd-4515-bbaa-ad55d4b43b20';W='20000000-0000-4000-8000-000000000001'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True);ctx=await signed_in_context(browser);page=await ctx.new_page();reviews=[];errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  async def guard(route):
   req=route.request;path=urlparse(req.url).path.split('/')[-1];q=parse_qs(urlparse(req.url).query)
   if path=='user_roles' and q.get('user_id',[''])[0]=='eq.'+U:data=[{'role':r} for r in ['admin','teacher','school_admin','user']]
   elif path=='my_practice_access':data={'managed_class_ids':[C],'attendance_class_ids':[],'leadership_school_ids':[],'lead_field_keys':[{'school_id':S,'field_key':'hotelnictvi'}],'student_class_ids':[]}
   elif path=='classes':data=[{'id':C,'school_id':S,'name':'Testovací třída'}]
   elif path=='class_practice_fields':data=[{'class_id':C,'school_id':S,'field_key':'hotelnictvi'}]
   elif path=='class_practice_periods':data=[{'id':'period','class_id':C,'school_id':S,'valid_from':'2026-09-01','valid_to':'2027-06-30'}]
   elif path=='my_practice_employer_schools':data=[]
   elif path=='my_practice_review_queue':data=[{'week_id':W,'class_id':C,'school_id':S,'student_id':'student','week_start':'2026-11-23','submitted_at':'2026-11-28T12:00Z','reviewed':bool(reviews),'overdue':not reviews}]
   elif path=='practice_rotation_roster':data=[{'student_id':'student','display_name':'Testovací žák'}]
   elif path=='practice_class_student_roster':data=[{'student_id':'student','display_name':'Testovací žák','first_name':'Testovací','last_name':'Žák','email':None}]
   elif path=='profiles' and q.get('id',[''])[0].startswith('in.'):data=[{'id':'student','first_name':'Testovací','last_name':'Žák','email':None}]
   elif path=='practice_diary_entries':data=[{'id':'entry','week_id':W,'work_date':'2026-11-23','time_from':'07:00','time_to':'15:00','hours':8,'description':'Procvičení práce'}]
   elif path=='practice_week_reviews':
    if req.method=='POST':reviews.append({'id':str(len(reviews)+1),'created_at':'2026-12-05T12:00:00Z','recorded_for':'workplace',**req.post_data_json})
    data=reviews if req.method=='GET' else [{'id':reviews[-1]['id']}]
   elif path in ['practice_rotation_presets','practice_rotation_exceptions','practice_placements']:data=[]
   elif req.method in ['GET','HEAD','OPTIONS'] or '/rpc/my_' in req.url or '/rpc/get_' in req.url or '/rpc/school_' in req.url:await route.continue_();return
   else:await route.abort();return
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(data))
  await page.route('**/rest/v1/**',guard);await page.route('**/functions/v1/**',guard)
  await page.goto('http://localhost:8080',wait_until='networkidle');await page.evaluate("localStorage.setItem('Bezli:view-as-role','teacher')")
  for width in [1280,390]:
   reviews.clear();await page.set_viewport_size({'width':width,'height':1800 if width==1280 else 844});await page.goto('http://localhost:8080/ucitel/digitalni-denik',wait_until='networkidle');await page.get_by_role('heading',name='Kontrola deníků',exact=True).wait_for();await page.get_by_role('button',name='Otevřít týden',exact=True).click();await page.get_by_role('button',name='Zapsat hodnocení za pracoviště',exact=True).click();await page.get_by_role('combobox',name='Známka pracoviště',exact=True).click();await page.get_by_role('option',name='2',exact=True).click();await page.get_by_label('Slovní hodnocení *',exact=True).fill('Dobrá práce');await page.get_by_role('button',name='Uložit závazné hodnocení',exact=True).click();await page.wait_for_timeout(400);assert len(reviews)==1
   await page.get_by_role('combobox',name='Stav kontroly').click();await page.get_by_role('option',name='Hodnoceno',exact=True).click();await page.get_by_role('button',name='Opravit hodnocení',exact=True).click();assert await page.get_by_role('button',name='Uložit závazné hodnocení',exact=True).is_disabled();await page.get_by_label('Důvod opravy *',exact=True).fill('Oprava zápisu');await page.get_by_role('button',name='Uložit závazné hodnocení',exact=True).click();await page.get_by_text('Historie oprav (1)',exact=True).wait_for();assert len(reviews)==2 and reviews[-1]['previous_id']=='1';assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth');await page.screenshot(path=f'/tmp/browser/reviews/{width}.png');print(width,'review save/readback, correction requires note, history shown, no overflow')
  print('page errors',errors);assert not errors;await browser.close()
asyncio.run(main())
