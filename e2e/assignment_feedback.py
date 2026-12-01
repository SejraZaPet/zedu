"""Feedback regression against actual pages; all data and writes are browser-local mocks."""
import asyncio
import json
import re
import requests
from pathlib import Path
from playwright.async_api import async_playwright, expect

OUT = Path("/tmp/browser/feedback")
OUT.mkdir(parents=True, exist_ok=True)
MOCK = """
window.feedbackMock = window.feedbackMock || {
  user: 'teacher', fail: false, notifications: [], writes: [],
  assignments: [{id:'a1', teacher_id:'teacher', title:'Zkušební úkol', description:'Vysvětli svůj postup.', status:'published', class_id:'c1', max_attempts:3, settings:{}, is_portfolio_task:true, activity_data:[], deadline:null}],
  attempts: [
    {id:'t1',assignment_id:'a1',student_id:'s1',attempt_number:1,status:'submitted',score:0,max_score:10,teacher_feedback_text:'Doplň zdůvodnění.',teacher_feedback_emoji:'💡',teacher_feedback_at:'2026-12-01T08:00:00Z',answers:{},progress:{},submitted_at:'2026-12-01T07:00:00Z'},
    {id:'t2',assignment_id:'a1',student_id:'s1',attempt_number:2,status:'in_progress',score:null,max_score:null,answers:{},progress:{currentIndex:0,completed:[]}}
  ]
};
const state = window.feedbackMock;
const chainFor = (table) => {
  let filters=[], operation='select', patch=null, single=false;
  const rows=()=> ({assignments:state.assignments,assignment_attempts:state.attempts,classes:[{id:'c1',name:'Testovací třída'}],profiles:[{id:'s1',first_name:'Testovací',last_name:'Žák'}],notifications:state.notifications}[table]||[]);
  const result=()=>{
    let data=rows().filter(row=>filters.every(([op,k,v])=>op==='eq'?row[k]===v:op==='neq'?row[k]!==v:v.includes(row[k])));
    if(operation==='update') {state.writes.push({table,operation,patch});data.forEach(row=>Object.assign(row,patch));}
    if(operation==='insert') {
      state.writes.push({table,operation,patch});
      if(table==='notifications' && state.fail)return {data:null,error:{message:'Zkušební chyba upozornění'}};
      if(table==='notifications')state.notifications.push(patch);
      else throw new Error('Unexpected mock insert '+table);
    }
    return {data:single?(data[0]||null):data,error:null};
  };
  const chain={select:()=>chain,order:()=>chain,limit:()=>chain,
    eq:(k,v)=>{filters.push(['eq',k,v]);return chain;},neq:(k,v)=>{filters.push(['neq',k,v]);return chain;},in:(k,v)=>{filters.push(['in',k,v]);return chain;},
    update:(v)=>{operation='update';patch=v;return chain;},insert:(v)=>{operation='insert';patch=v;return chain;},
    single:()=>{single=true;return Promise.resolve(result());},maybeSingle:()=>{single=true;return Promise.resolve(result());},
    then:(r,j)=>Promise.resolve().then(result).then(r,j)};
  return chain;
};
export const supabase={auth:{getUser:async()=>({data:{user:{id:state.user}}}),getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},
  from:chainFor,rpc:async()=>({data:null,error:null}),channel:()=>({on(){return this},subscribe(){return this}}),removeChannel(){},functions:{invoke:async()=>({data:null,error:null})}};
"""
HTML = """<!doctype html><html lang="cs"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div>
<script type="module">import RefreshRuntime from '/@react-refresh'; RefreshRuntime.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>type=>type;window.__vite_plugin_react_preamble_installed__=true;</script>
<script type="module">
import React from '/node_modules/.vite/deps/react.js';
import ReactDOM from '/node_modules/.vite/deps/react-dom_client.js';
import {BrowserRouter,Routes,Route} from '/node_modules/.vite/deps/react-router-dom.js';
import Queue from '/src/pages/TeacherReviewQueue.tsx';
import Player from '/src/pages/StudentAssignmentPlayer.tsx';
import Assignments from '/src/pages/StudentAssignments.tsx';
import Redirect from '/src/components/assignments/LegacyAssignmentRedirect.tsx';
import {Toaster} from '/src/components/ui/toaster.tsx';
import {TooltipProvider} from '/src/components/ui/tooltip.tsx';
import '/src/index.css';
const h=React.createElement;
ReactDOM.createRoot(document.getElementById('root')).render(h(TooltipProvider,null,h(Toaster),h(BrowserRouter,null,h(Routes,null,
 h(Route,{path:'/ucitel/ke-kontrole',element:h(Queue)}),h(Route,{path:'/n/:assignmentId',element:h(Redirect)}),
 h(Route,{path:'/student/ulohy',element:h(Assignments)}),h(Route,{path:'/student/ulohy/:assignmentId',element:h(Player)})))));
</script></body></html>"""

async def main():
    # Versioned Vite imports must match the pages, otherwise router contexts duplicate.
    sources = requests.get("http://localhost:8080/src/pages/TeacherReviewQueue.tsx").text + requests.get("http://localhost:8080/src/main.tsx").text
    html = HTML
    for dep in ("react", "react-dom_client", "react-router-dom"):
        versioned = re.search(r'/node_modules/\.vite/deps/' + re.escape(dep) + r'\.js\?v=[a-z0-9]+', sources)
        if not versioned:
            raise RuntimeError("Missing Vite dependency: " + dep)
        html = html.replace("/node_modules/.vite/deps/" + dep + ".js", versioned.group(0))
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 800})
        page = await context.new_page()
        errors, blocked = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))

        async def route(request_route):
            request = request_route.request
            url = request.url
            if not url.startswith("http://localhost:8080"):
                blocked.append(request.method)
                await request_route.abort()
            elif request.is_navigation_request():
                await request_route.fulfill(content_type="text/html", body=html)
            elif "/src/integrations/supabase/client.ts" in url:
                await request_route.fulfill(content_type="application/javascript", body=MOCK)
            elif "/src/components/SiteHeader.tsx" in url or "/src/components/SiteFooter.tsx" in url:
                await request_route.fulfill(content_type="application/javascript", body="export default function Empty(){return null}")
            elif "/src/contexts/AuthContext.tsx" in url:
                await request_route.fulfill(content_type="application/javascript", body="export function useAuth(){return {user:{id:window.feedbackMock?.user||'teacher'},isLoggedIn:true,isDemo:false,roles:['user','teacher'],loading:false};} export function AuthProvider({children}){return children;}")
            else:
                await request_route.continue_()
        await page.route("**/*", route)
        await page.goto("http://localhost:8080/ucitel/ke-kontrole")
        try:
            await expect(page.get_by_text("Žák Testovací", exact=True)).to_be_visible(timeout=30000)
        except Exception:
            await page.screenshot(path=str(OUT / "start-error.png"))
            print("START ERRORS", errors, (await page.locator("body").inner_text())[:1500])
            raise
        await page.get_by_role("checkbox", name="Vybrat všechny zobrazené").click()
        await page.get_by_role("button", name="Stejný komentář", exact=True).click()
        await expect(page.get_by_role("checkbox", name="Upozornit žáky", exact=True)).to_be_checked()
        await page.get_by_placeholder("Komentář pro vybrané žáky…").fill("Zkontroluj druhý krok.")
        await page.evaluate("document.getAnimations().forEach(a=>a.finish())")
        await page.screenshot(path=str(OUT / "bulk.png"))
        await page.get_by_role("button", name="Potvrdit", exact=True).click()
        await page.wait_for_function("window.feedbackMock.notifications.length===1")
        await page.get_by_text("Hotovo", exact=True).wait_for(state="hidden", timeout=15000)
        assert await page.evaluate("window.feedbackMock.notifications[0].link") == "/student/ulohy/a1"
        await page.evaluate("window.feedbackMock.user='s1'; history.pushState({},'', '/n/a1'); window.dispatchEvent(new PopStateEvent('popstate'))")
        await expect(page).to_have_url("http://localhost:8080/student/ulohy/a1")
        try:
            await expect(page.get_by_role("heading", name="Zpětná vazba od učitele · Pokus 1")).to_be_visible()
        except Exception:
            await page.screenshot(path=str(OUT / "player-error.png"))
            print("PLAYER ERRORS", errors, (await page.locator("body").inner_text())[:2000])
            raise
        await expect(page.get_by_text("Zkontroluj druhý krok.", exact=True)).to_be_visible()
        await expect(page.get_by_text("Pokus 2/3", exact=True)).to_be_visible()
        await expect(page.get_by_text("Body: 0 / 10", exact=True)).to_be_visible()
        await page.screenshot(path=str(OUT / "student-desktop.png"))
        await page.set_viewport_size({"width": 390, "height": 844})
        await page.screenshot(path=str(OUT / "student-mobile.png"))
        assert await page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        await page.evaluate("history.pushState({},'', '/student/ulohy'); window.dispatchEvent(new PopStateEvent('popstate'))")
        await page.get_by_role("button", name="Ohodnocené (1)").click()
        await expect(page.get_by_text("Nová zpětná vazba", exact=True)).to_be_visible()
        await page.get_by_role("link", name="Zkušební úkol", exact=False).click()
        await expect(page.get_by_text("Zkontroluj druhý krok.", exact=True)).to_be_visible()
        # Feedback written on the draft is visible too, after a fresh read.
        await page.evaluate("window.feedbackMock.attempts[1].teacher_feedback_emoji='👍';history.pushState({},'', '/student/ulohy'); window.dispatchEvent(new PopStateEvent('popstate'))")
        await page.get_by_role("link", name="Zkušební úkol", exact=False).click()
        await expect(page.get_by_role("heading", name="Zpětná vazba od učitele · Pokus 2")).to_be_visible()
        await expect(page.get_by_label("Reakce učitele")).to_have_text("👍")
        await page.screenshot(path=str(OUT / "draft-feedback.png"))
        await page.evaluate("window.feedbackMock.user='teacher';window.feedbackMock.fail=true;history.pushState({},'', '/ucitel/ke-kontrole'); window.dispatchEvent(new PopStateEvent('popstate'))")
        await page.get_by_role("checkbox", name="Vybrat všechny zobrazené").click()
        await page.get_by_role("button", name="Stejný komentář", exact=True).click()
        await page.get_by_placeholder("Komentář pro vybrané žáky…").fill("Další komentář.")
        await page.get_by_role("button", name="Potvrdit", exact=True).click()
        await expect(page.get_by_text("Hodnocení uloženo, ale některá upozornění se neodeslala", exact=True)).to_be_visible()
        await page.get_by_role("alertdialog").wait_for(state="hidden")
        await page.evaluate("document.getAnimations().forEach(a=>a.finish())")
        await page.screenshot(path=str(OUT / "notification-error.png"))
        assert not errors, errors
        assert not blocked, blocked
        print(json.dumps({"result":"OK", "viewports":["1280x800","390x844"], "mock_notifications":await page.evaluate("window.feedbackMock.notifications.length"), "page_errors":errors, "external_requests":blocked}))
        await browser.close()

asyncio.run(main())