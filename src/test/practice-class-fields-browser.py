import asyncio,json
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
S='17840203-9bd6-47fc-97c3-726c4da82667';C='10000000-0000-4000-8000-000000000001'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True);ctx=await signed_in_context(browser);page=await ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  sim=False;fields=[];blocked=False
  async def guard(route):
   nonlocal fields
   req=route.request;path=urlparse(req.url).path.split('/')[-1];q=parse_qs(urlparse(req.url).query)
   if path=='user_roles' and q.get('user_id',[''])[0]=='eq.4fbc5d51-172e-434a-a980-b52932f2bd9a':data=[{'role':r} for r in ['admin','user','school_admin','teacher']]
   elif sim and path=='classes':data=[{'id':C,'name':'Testovací smíšená třída','school_id':S}]
   elif sim and path=='class_practice_fields':
    if req.method=='POST':fields.extend(req.post_data_json)
    if req.method=='DELETE':fields=[f for f in fields if f['field_key']!='hotelnictvi']
    data=fields if req.method!='DELETE' else [{'field_key':'hotelnictvi'}]
   elif sim and path=='school_modules':data=[{'school_id':S,'module':'practice_diary','enabled':True,'active_from':None,'active_to':None}]
   elif sim and path=='profiles' and 'school_id' in q:data=[]
   elif sim and blocked and path=='practice_placements' and req.method=='GET':data=[{'workplace_id':'10000000-0000-4000-8000-000000000002'}]
   elif sim and blocked and path=='practice_workplaces':data=[{'field_keys':['ekonomika']}]
   elif sim and path in ['class_practice_periods','school_staff_roles','practice_placements','student_practice_overrides','practice_rotation_presets','practice_rotation_exceptions','practice_diary_weeks']:
    await route.fulfill(status=200,headers={'content-range':'*/0'},content_type='application/json',body='[]');return
   elif '/functions/v1/get-user-auth-info' in req.url:await route.continue_();return
   elif req.method in ['GET','HEAD','OPTIONS'] or '/rpc/my_' in req.url or '/rpc/get_' in req.url or '/rpc/school_' in req.url:await route.continue_();return
   else:await route.abort();return
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(data))
  await page.route('**/rest/v1/**',guard);await page.route('**/functions/v1/**',guard)
  await page.goto('http://localhost:8080',wait_until='networkidle');await page.evaluate("localStorage.removeItem('Bezli:view-as-role')");await page.goto('http://localhost:8080/skola?view=practice-classes',wait_until='networkidle');await page.screenshot(path='/tmp/browser/class-fields/initial.png');print((await page.locator('main').inner_text())[:1000]);await page.get_by_role('heading',name='Obory a třídní',exact=True).first.wait_for();print('signed in school view')
  await page.evaluate("localStorage.removeItem('Bezli:view-as-role')");sim=True
  for width in [1280,390]:
   fields=[];await page.set_viewport_size({'width':width,'height':1800 if width==1280 else 844});await page.reload(wait_until='networkidle')
   await page.screenshot(path=f'/tmp/browser/class-fields/start-{width}.png');print((await page.locator('main').inner_text())[:2400]);await page.get_by_role('combobox',name='Vybrat třídu').click();await page.get_by_role('option',name='Testovací smíšená třída').click()
   await page.get_by_label('Hotelnictví',exact=True).check();await page.get_by_label('Ekonomika',exact=True).check();await page.get_by_role('button',name='Uložit obory',exact=True).click();await page.wait_for_timeout(400);assert len(fields)==2,fields
   await page.get_by_label('Hotelnictví',exact=True).uncheck();await page.get_by_role('button',name='Uložit obory',exact=True).click();d=page.get_by_role('alertdialog');await d.wait_for();await page.keyboard.press('Tab');assert await d.evaluate('(d)=>d.contains(document.activeElement)');await page.get_by_role('button',name='Odebrat a uložit',exact=True).click();await d.wait_for(state='hidden');await page.wait_for_timeout(400);assert len(fields)==1 and fields[0]['field_key']=='ekonomika'
   blocked=True
   await page.get_by_label('Ekonomika',exact=True).uncheck();await page.get_by_role('button',name='Uložit obory',exact=True).click();await page.get_by_role('button',name='Odebrat a uložit',exact=True).click();await page.get_by_role('alert').filter(has_text='K oboru existují přiřazení').wait_for();assert len(fields)==1
   blocked=False
   assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth');await page.screenshot(path=f'/tmp/browser/class-fields/{width}.png');print(width,'two fields saved/read back, removal confirmed, second field preserved, focus and overflow passed')
  assert not errors;print('no page errors; all writes mocked');await browser.close()
asyncio.run(main())
