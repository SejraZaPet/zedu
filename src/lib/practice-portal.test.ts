// @vitest-environment node
import { describe,it,expect,vi } from 'vitest';
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:vi.fn()}}}));
import {accessLink,invitationToken,readPortalSession,PORTAL_SESSION_KEY,PORTAL_IDLE_MS,totalWeekHours} from './practice-portal';
describe('přístup pracoviště',()=>{
 it('pozvánka má token pouze ve fragmentu, nikoli query',()=>{const token='a'.repeat(64);const link=new URL(accessLink('https://bezli.cz',token));expect(link.pathname).toBe('/praxe/pozvanka');expect(link.search).toBe('');expect(invitationToken(link.hash)).toBe(token);expect(invitationToken('#email@example.cz')).toBeNull();});
 it('relace vyprší přesně po 30 minutách nečinnosti',()=>{const remove=vi.fn();const storage={getItem:()=>JSON.stringify({token:'signed-session',lastActivity:1000}),removeItem:remove};expect(readPortalSession(storage,1000+PORTAL_IDLE_MS-1)).toBe('signed-session');expect(readPortalSession(storage,1000+PORTAL_IDLE_MS)).toBeNull();expect(remove).toHaveBeenCalledWith(PORTAL_SESSION_KEY);});
 it('neplatné nebo budoucí uložené relace neobnoví',()=>{expect(readPortalSession({getItem:()=>'{bad',removeItem:vi.fn()},1000)).toBeNull();expect(readPortalSession({getItem:()=>JSON.stringify({token:'a',lastActivity:1001}),removeItem:vi.fn()},1000)).toBeNull();});
 it('potvrzované hodiny jsou součet docházky, ne vstup osoby',()=>{expect(totalWeekHours({id:'a',week_start:'2026-11-30',status:'submitted',confirmation:null,entries:[{id:'1',work_date:'2026-12-01',time_from:'08:00',time_to:'12:00',description:'',hours:4,absent:false},{id:'2',work_date:'2026-12-02',time_from:'08:00',time_to:'11:30',description:'',hours:3.5,absent:false}]})).toBe(7.5);});
 it('nepřítomnost se nikdy nepočítá do potvrzených hodin',()=>{expect(totalWeekHours({id:'a',week_start:'2026-11-30',status:'submitted',confirmation:null,entries:[{id:'1',work_date:'2026-12-01',time_from:'00:00',time_to:'00:00',description:'Nemoc',hours:8,absent:true}]})).toBe(0);});
});