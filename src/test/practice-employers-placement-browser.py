# Sandbox regression; run lovable auth-session --json --self separately first. All writes are intercepted locally.
import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
S='17840203-9bd6-47fc-97c3-726c4da82667';C='d7f604fc-c6dd-4515-bbaa-ad55d4b43b20';OUT=Path("/tmp/browser/employers-regression");OUT.mkdir(parents=True,exist_ok=True)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True);context=await signed_in_context(browser);page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  await page.add_init_script("if(location.origin==='http://localhost:8080')localStorage.removeItem('Bezli:view-as-role')")
  async def route(r):
   url=r.request.url;data=None
   if '/rpc/my_practice_access' in url:data={'managed_class_ids':[C],'attendance_class_ids':[C],'leadership_school_ids':[S],'lead_field_keys':[],'student_class_ids':[]}
   elif '/rpc/practice_rotation_roster' in url:data=[{'student_id':'student','display_name':'Testovací žák'}]
   elif '/rpc/practice_class_student_roster' in url:data=[{'student_id':'student','display_name':'Testovací žák','first_name':'Testovací','last_name':'Žák','email':None}]
   elif '/class_practice_periods' in url:data=[{'id':'period','class_id':C,'school_id':S,'valid_from':'2026-12-01','valid_to':'2026-12-31'}]
   elif '/practice_workplaces' in url:data=[{'id':'active','name':'Aktivní hotel','company_id':'company','field_keys':['hotelnictvi'],'archived_at':None},{'id':'archived','name':'Archivovaný hotel','company_id':'company','field_keys':['hotelnictvi'],'archived_at':'2026-12-01'},{'id':'company-archived','name':'Archivovaná firma','company_id':'old','field_keys':['hotelnictvi'],'archived_at':None}]
   elif '/practice_companies' in url:data=[{'id':'company','archived_at':None},{'id':'old','archived_at':'2026-12-01'}]
   elif '/class_practice_fields' in url:data={'field_key':'hotelnictvi','class_id':C,'school_id':S} if 'application/vnd.pgrst.object' in r.request.headers.get('accept','') else [{'class_id':C,'school_id':S,'field_key':'hotelnictvi'}]
   elif '/practice_placements' in url:data=[{'id':'history','class_id':C,'student_id':'student','workplace_id':'archived','valid_from':'2026-11-01','valid_to':'2026-11-30','ended_at':'2026-12-01'}]
   elif '/practice_rotation_' in url:data=[]
   elif r.request.method not in ['GET','HEAD','OPTIONS'] and '/rpc/' not in url:await r.abort();return
   if data is not None:await r.fulfill(status=200,body=json.dumps(data),content_type='application/json')
   else:await r.continue_()
  await page.route('**/rest/v1/**',route);await page.goto('http://localhost:8080',wait_until='networkidle');await page.evaluate("localStorage.removeItem('Bezli:view-as-role')")
  for width in [1280,390]:
   await page.set_viewport_size({'width':width,'height':1800 if width==1280 else 844});await page.goto('http://localhost:8080/ucitel/digitalni-denik',wait_until='networkidle');await page.get_by_text('Dřívější pracoviště',exact=False).wait_for();await page.get_by_label('Pracoviště žáka',exact=True).click();await page.get_by_role('option',name='Aktivní hotel',exact=True).wait_for();assert await page.get_by_role('option',name='Archivovaný hotel',exact=True).count()==0;assert await page.get_by_role('option',name='Archivovaná firma',exact=True).count()==0;await page.keyboard.press('Escape');assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth');await page.screenshot(path=str(OUT/f'placement-{width}.png'))
  print('F3 picker active only, archived company/site excluded, historical placement visible; both viewports; errors',errors);await browser.close()
asyncio.run(main())
