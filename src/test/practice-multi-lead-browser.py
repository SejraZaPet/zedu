import asyncio,json
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
S='17840203-9bd6-47fc-97c3-726c4da82667';U='11d2b1b8-b1f3-4642-8914-d86de618d80b';OUT=Path('/tmp/browser/leads')
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True);ctx=await signed_in_context(browser,viewport={'width':1280,'height':1800});page=await ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  sim=False;roles=[];writes=[]
  async def guard(route):
   req=route.request;path=urlparse(req.url).path.split('/')[-1];q=parse_qs(urlparse(req.url).query)
   if sim and path=='profiles' and 'school_id' in q:data=[{'id':U,'first_name':'Testovací','last_name':'Vedoucí','email':None}]
   elif sim and path=='user_roles' and q.get('user_id',[''])[0].startswith('in.'):data=[{'user_id':U,'role':'teacher'}]
   elif sim and path=='school_staff_roles':
    if req.method=='POST':
     for item in req.post_data_json:roles.append({'id':f'r{len(roles)}','class_id':None,'valid_to':None,'created_at':'2026-12-05T08:00:00Z',**item})
     writes.append('insert');data=[]
    elif req.method=='PATCH':
     data=[r for r in roles if r['id']==q['id'][0][3:]]
     for r in data:r.update(req.post_data_json)
     writes.append('end')
    else:data=roles
   elif req.method in ['GET','HEAD','OPTIONS'] or '/rpc/my_' in req.url or '/rpc/get_' in req.url or '/rpc/school_' in req.url or '/functions/v1/get-user-auth-info' in req.url:await route.continue_();return
   else:await route.abort();return
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(data))
  await page.route('**/rest/v1/**',guard);await page.route('**/functions/v1/**',guard)
  await page.goto('http://localhost:8080',wait_until='networkidle');await page.evaluate("localStorage.removeItem('Bezli:view-as-role')")
  await page.goto('http://localhost:8080/skola?view=practice-leads',wait_until='networkidle');await page.get_by_role('heading',name='Vedoucí OV',exact=True).first.wait_for();print('signed in school view',page.url)
  sim=True
  for width in [1280,390]:
   roles=[];await page.set_viewport_size({'width':width,'height':1800 if width==1280 else 844});await page.reload(wait_until='networkidle');await page.get_by_label('Hotelnictví',exact=True).check();await page.get_by_label('Ekonomika',exact=True).check();await page.get_by_role('button',name='Uložit',exact=True).click();await page.get_by_text('Hotelnictví ·',exact=False).first.wait_for();assert len(roles)==2
   await page.get_by_label('Hotelnictví',exact=True).uncheck();await page.get_by_role('button',name='Uložit',exact=True).click();d=page.get_by_role('alertdialog');await d.wait_for();await page.keyboard.press('Tab');assert await d.evaluate('(d)=>d.contains(document.activeElement)');await page.keyboard.press('Escape');assert all(r['valid_to'] is None for r in roles)
   await page.get_by_role('button',name='Uložit',exact=True).click();await page.get_by_role('button',name='Potvrdit odebrání',exact=True).click();await page.get_by_role('alertdialog').wait_for(state='hidden');assert roles[0]['valid_to'] is not None and roles[1]['valid_to'] is None
   assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth');await page.screenshot(path=str(OUT/f'leads-{width}.png'));print(width,'two fields saved, cancellation, confirmed end, history visible, no overflow')
  print('errors',errors,'writes only simulated',writes);assert not errors;await browser.close()
asyncio.run(main())
