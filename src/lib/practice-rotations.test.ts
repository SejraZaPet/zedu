// @vitest-environment node
import {it,expect} from "vitest";
import {generateRotationDays,isoWeekKey,validateRotation,type RotationPreset} from "./practice-rotations";
const base:RotationPreset={class_id:"c",student_id:null,valid_from:"2026-12-01",valid_to:"2027-01-10",weekdays:[1,3],week_parity:"all",fixed_block:false,ended_at:null};
const gen=(presets:RotationPreset[]=[base],extra:Partial<Parameters<typeof generateRotationDays>[0]>={})=>generateRotationDays({from:"2026-12-07",to:"2026-12-13",schoolId:"s",classId:"c",presets,...extra});
it("jeden i více dnů",()=>{expect(gen().filter(d=>d.planned).map(d=>d.date)).toEqual(["2026-12-07","2026-12-09"]);expect(gen([{...base,weekdays:[5]}]).filter(d=>d.planned).map(d=>d.date)).toEqual(["2026-12-11"]);});
it("sudé a liché ISO týdny",()=>{expect(gen([{...base,week_parity:"even"}]).filter(d=>d.planned)).toHaveLength(2);expect(gen([{...base,week_parity:"odd"}]).filter(d=>d.planned)).toHaveLength(0);});
it("ISO rok na hranici roku",()=>expect(isoWeekKey("2027-01-01")).toBe("2026-W53"));
it("individuální předvolba přebije třídu",()=>expect(gen([base,{...base,student_id:"u",weekdays:[2]}],{studentId:"u"}).filter(d=>d.planned).map(d=>d.date)).toEqual(["2026-12-08"]));
it("vyloučení přebije zařazení",()=>expect(gen([base],{exceptions:[{class_id:"c",student_id:null,valid_from:"2026-12-07",valid_to:"2026-12-07",mode:"include",ended_at:null,note:"A"},{class_id:"c",student_id:null,valid_from:"2026-12-07",valid_to:"2026-12-07",mode:"exclude",ended_at:null,note:"B"}]}).find(d=>d.date==="2026-12-07")?.planned).toBe(false));
it("pevný blok zahrnuje víkend",()=>expect(gen([{...base,fixed_block:true,weekdays:[1,2,3,4,5,6,7]}]).filter(d=>d.planned)).toHaveLength(7));
it("vánoční svátky vyřazeny",()=>expect(gen([{...base,fixed_block:true,weekdays:[1,2,3,4,5,6,7]}],{from:"2026-12-24",to:"2026-12-26"}).filter(d=>d.planned)).toHaveLength(0));
it("volno dané školy a třídy vyřazeno",()=>expect(gen([base],{schoolDays:[{id:"off",school_id:"s",kind:"holiday",title:"Prázdniny",date_from:"2026-12-07",date_to:"2026-12-07",scope:"school",targets:[],source:"manual"}]}).filter(d=>d.planned).map(d=>d.date)).toEqual(["2026-12-09"]));
it("cizí škola nemění praxi",()=>expect(gen([base],{schoolDays:[{id:"off",school_id:"other",kind:"holiday",title:"Prázdniny",date_from:"2026-12-07",date_to:"2026-12-07",scope:"school",targets:[],source:"manual"}]}).filter(d=>d.planned)).toHaveLength(2));
it("respektuje aktivní období",()=>expect(gen([base],{periods:[{valid_from:"2026-12-08",valid_to:"2026-12-10"}]}).filter(d=>d.planned).map(d=>d.date)).toEqual(["2026-12-09"]));
it("odmítne chybný blok",()=>expect(()=>validateRotation({...base,fixed_block:true})).toThrow());
it("ukončená předvolba není použita",()=>expect(gen([{...base,ended_at:"2026-12-01"}]).filter(d=>d.planned)).toHaveLength(0));
it("lichý týden 53 přechází do lichého týdne 1 a Nový rok zůstává volný",()=>{const result=gen([{...base,valid_to:"2027-01-10",weekdays:[1,5],week_parity:"odd"}],{from:"2026-12-28",to:"2027-01-10"});expect(result.filter(d=>d.planned).map(d=>d.date)).toEqual(["2026-12-28","2027-01-04","2027-01-08"]);expect(result.find(d=>d.date==="2027-01-01")?.planned).toBe(false);});
