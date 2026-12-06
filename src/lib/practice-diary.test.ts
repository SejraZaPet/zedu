// @vitest-environment node
import {it,expect} from "vitest";
import {diaryHours,diaryOverlap,diaryDayHours,minorHoursWarning,diaryEditable} from "./practice-diary";
it("OD–DO dopočítá hodiny",()=>{expect(diaryHours("07:30","15:00")).toBe(7.5);expect(diaryHours("07:00","07:20")).toBe(.33);});
it("odmítne obrácený nebo nulový čas",()=>{expect(()=>diaryHours("15:00","07:00")).toThrow();expect(()=>diaryHours("07:00","07:00")).toThrow();});
it("odmítne neplatný čas",()=>expect(()=>diaryHours("25:00","26:00")).toThrow());
it("sekundy ze serveru nezkrátí čas ani neskryjí překryv",()=>{expect(diaryHours("07:00:30","08:00:00")).toBe(.99);expect(diaryOverlap({work_date:"2026-12-05",time_from:"08:00:00",time_to:"09:00:00"},[{id:"a",work_date:"2026-12-05",time_from:"07:00:00",time_to:"08:00:30"}])).toBe(true);expect(()=>diaryHours("07:00:60","08:00:00")).toThrow();});
it("překryv odmítá, navazující časy připouští",()=>{const e=[{id:"a",work_date:"2026-12-04",time_from:"07:00",time_to:"11:00"}];expect(diaryOverlap({work_date:"2026-12-04",time_from:"10:00",time_to:"12:00"},e)).toBe(true);expect(diaryOverlap({work_date:"2026-12-04",time_from:"11:00",time_to:"12:00"},e)).toBe(false);});
it("nepřítomnost má nula hodin a nesmí se kombinovat s jiným zápisem dne",()=>{const absent={id:"x",work_date:"2026-12-04",time_from:"00:00",time_to:"00:00",absent:true};const work={id:"w",work_date:"2026-12-04",time_from:"07:00",time_to:"15:00",absent:false};expect(diaryHours("00:00","00:00",true)).toBe(0);expect(()=>diaryHours("07:00","15:00",true)).toThrow();expect(diaryOverlap(absent,[work])).toBe(true);expect(diaryOverlap(work,[absent])).toBe(true);expect(diaryDayHours(absent,[absent])).toBe(0);});
it("úprava nepočítá původní řádek dvakrát",()=>expect(diaryDayHours({id:"a",work_date:"2026-12-04",time_from:"07:00",time_to:"15:00"},[{id:"a",work_date:"2026-12-04",time_from:"07:00",time_to:"11:00"}])).toBe(8));
it("orientační upozornění nezletilým až nad 8 hodin",()=>{expect(minorHoursWarning(true,8)).toBe(false);expect(minorHoursWarning(true,8.01)).toBe(true);expect(minorHoursWarning(false,9)).toBe(false);});
it("odeslaný a potvrzený týden jsou zamčené",()=>{expect(diaryEditable("draft")).toBe(true);expect(diaryEditable("submitted")).toBe(false);expect(diaryEditable("confirmed")).toBe(false);});
