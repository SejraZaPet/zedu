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
   elif path=='schools':data=[{'id':S,'name':'Testovací škola'}]
   elif path=='practice_diary_attendance':data=[{'student_id':'student','work_date':'2026-12-04','time_from':'07:00','time_to':'15:00','hours':8,'status':'submitted'}]
   elif path=='practice_diary_weeks':data=[]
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
   reviews.clear();await page.set_viewport_size({'width':width,'height':1800 if width==1280 else 844});await page.goto('http://localhost:8080/ucitel/digitalni-denik',wait_until='networkidle');await page.get_by_role('heading',name='Přehledy a docházka',exact=True).wait_for();await page.get_by_role('button',name='Načíst přehled',exact=True).click();await page.get_by_text('Celkem 8 h · 1 zápisů',exact=True).wait_for();await page.get_by_role('button',name='Tiskový náhled',exact=True).click();frame=page.frame_locator('iframe[title="Náhled docházky bez fotografií"]');await frame.get_by_role('heading',name='Docházka odborné praxe').wait_for();assert await frame.locator('img').count()==0;await page.screenshot(path=f'/tmp/browser/reports/preview-{width}.png');await page.keyboard.press('Escape');
   async with page.expect_download() as d:await page.get_by_role('button',name='PDF bez fotografií (1)',exact=True).click()
   download=await d.value;await download.save_as(f'/tmp/browser/reports/report-{width}.pdf');print(width,'report hours, preview, PDF download',download.suggested_filename);assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth')
  print('page errors',errors);assert not errors;await browser.close()
asyncio.run(main())
