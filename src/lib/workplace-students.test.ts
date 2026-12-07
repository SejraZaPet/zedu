// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {workplaceCandidates,workplaceConflicts,defaultWorkplaceEnd,defaultWorkplaceStart,schoolYearEnd,placementClassMismatch,workplaceActionCapabilities,workplaceActionError,workplaceMoveTargets,overlapsWorkplace,type WorkplaceStudentData} from './workplace-students';
const data:WorkplaceStudentData={students:[{student_id:'a',class_id:'c1',class_name:'Č1',name:'Štěpán Novák',field_key:'kuchar_cisnik',period_to:'2027-06-30'},{student_id:'b',class_id:'c2',class_name:'Č2',name:'Anna',field_key:'kuchar_cisnik',period_to:'2027-05-31'},{student_id:'c',class_id:'c1',class_name:'Č1',name:'Cizí obor',field_key:'ekonomika',period_to:null},{student_id:'d',class_id:'c1',class_name:'Č1',name:'Bez oboru',field_key:null,period_to:null}],placements:[{id:'p',student_id:'b',class_id:'c2',workplace_id:'w',valid_from:'2026-12-01',valid_to:'2027-06-30',ended_at:null}],workplaces:[]};
describe('hromadný výběr u pracoviště',()=>{
 it('stejný obor, výchozí bez pracoviště',()=>expect(workplaceCandidates(data,['kuchar_cisnik'],[],'',true,'2026-12-05','2027-06-30').map(s=>s.student_id)).toEqual(['a']));
 it('jiné obory ani nepřiřazený obor nikdy nenabízí',()=>expect(workplaceCandidates(data,['kuchar_cisnik'],[],'',false,'2026-12-05','2027-06-30').map(s=>s.student_id)).toEqual(['a','b']));
 it('více tříd filtruje bez změny výchozího oboru',()=>expect(workplaceCandidates(data,['kuchar_cisnik'],['c2'],'',false,'2026-12-05','2027-06-30').map(s=>s.student_id)).toEqual(['b']));
 it('hledá jménem bez diakritiky',()=>expect(workplaceCandidates(data,['kuchar_cisnik'],[],'stepan novak',true,'2026-12-05','2027-06-30').map(s=>s.student_id)).toEqual(['a']));
 it('přesun detekuje včetně společného krajního dne',()=>expect(workplaceConflicts(data,['b'],'2027-06-30','2027-08-31').map(a=>a.id)).toEqual(['p']));
 it('nesouvisející období ani ukončené přiřazení neblokují',()=>{expect(workplaceConflicts(data,['b'],'2027-07-01','2027-08-31')).toEqual([]);expect(workplaceConflicts({...data,placements:[{...data.placements[0],ended_at:'2026-12-05'}]},['b'],'2026-12-05','2027-06-30')).toEqual([]);});
 it('Aktuálně zde zahrnuje jen aktivní přiřazení, i když ukončené má stejná data od–do',()=>{const active={...data.placements[0],valid_from:'2026-12-06',valid_to:'2027-08-31',ended_at:null};expect(overlapsWorkplace(active,'2026-12-06','2026-12-06')).toBe(true);expect(overlapsWorkplace({...active,ended_at:'2026-12-06T07:21:08Z'},'2026-12-06','2026-12-06')).toBe(false);});
 it('společný konec je nejbližší konec období tříd',()=>expect(defaultWorkplaceEnd('2026-12-05',data.students)).toBe('2027-05-31'));
 it('školní rok končí 31. srpna',()=>{expect(schoolYearEnd('2026-12-05')).toBe('2027-08-31');expect(schoolYearEnd('2027-06-05')).toBe('2027-08-31');});
 it('150 žáků se filtruje společně bez ztráty',()=>{const students=Array.from({length:150},(_,i)=>({...data.students[0],student_id:`s${i}`}));expect(workplaceCandidates({...data,students,placements:[]},['kuchar_cisnik'],[],'',true,'2026-12-05','2027-06-30')).toHaveLength(150);});
 it('žáka ve dvou odpovídajících třídách nabídne jednou se stabilní třídou',()=>{const result=workplaceCandidates({...data,students:[{...data.students[0],class_id:'c2'},data.students[0]]},['kuchar_cisnik'],[],'',false,'2026-12-05','2027-06-30');expect(result.map(s=>s.student_id)).toEqual(['a']);expect(result[0].class_id).toBe('c1');});
 it('u více tříd použije vybranou třídu místo stabilního prvního výběru',()=>{const result=workplaceCandidates({...data,students:[{...data.students[0],class_id:'c2',class_name:'Č2'},data.students[0]]},['kuchar_cisnik'],['c2'],'',false,'2026-12-05','2027-06-30');expect(result).toHaveLength(1);expect(result[0].class_id).toBe('c2');});
 it('označí placement s třídou, kde žák není členem, ale nemění jeho data',()=>{const placement={...data.placements[0],class_id:'c1'};expect(placementClassMismatch(data,placement)).toBe(true);expect(placementClassMismatch(data,data.placements[0])).toBe(false);});
 it('stará odpověď bez potvrzených funkcí akce skryje',()=>expect(workplaceActionCapabilities(data)).toEqual({end:false,move:false}));
 it('akce ukáže jen po výslovném potvrzení obou funkcí z DB',()=>expect(workplaceActionCapabilities({...data,capabilities:{end:true,move:true}})).toEqual({end:true,move:true}));
 it('technickou chybu schema cache nahradí srozumitelným textem',()=>expect(workplaceActionError()).toBe('Akci se nepodařilo provést, zkuste to znovu.'));
 it('přesun nabídne jen jiné pracoviště stejného dostupného oboru',()=>{const options=[{id:'w',name:'Původní',field_keys:['kuchar_cisnik']},{id:'w2',name:'Stejný obor',field_keys:['kuchar_cisnik']},{id:'w3',name:'Cizí obor',field_keys:['ekonomika']}];expect(workplaceMoveTargets({...data,workplaces:options},data.students[0],'w',['kuchar_cisnik']).map(w=>w.id)).toEqual(['w2']);});
});

describe('výchozí začátek přiřazení',()=>{
 it('začátek běžícího období, ne dnešek',()=>expect(defaultWorkplaceStart('2026-12-07',[{valid_from:'2026-11-30',valid_to:'2027-06-30'}])).toBe('2026-11-30'));
 it('jinak nejbližší budoucí období',()=>expect(defaultWorkplaceStart('2026-12-07',[{valid_from:'2025-09-01',valid_to:'2026-06-30'},{valid_from:'2027-01-04',valid_to:null}])).toBe('2027-01-04'));
 it('bez období dnešek',()=>expect(defaultWorkplaceStart('2026-12-07',[])).toBe('2026-12-07'));
});
