// @vitest-environment node
import {expect,it} from "vitest";
import {schoolMenu,schoolSection} from "./school-admin-navigation";
it("uchová adresy všech původních obrazovek",()=>{ for(const id of ["overview","engagement","teachers","students","import","resources","curriculum","license","sales","branding","banners"]) expect(schoolSection(id,false)).toBe(id); expect(schoolSection("practice-people",true)).toBe("practice-classes"); });
it("deník je skryt bez aktivního modulu nebo systémového admina",()=>{expect(schoolMenu(false).flatMap(g=>g.items).some(i=>i.id==="employers")).toBe(false);expect(schoolSection("employers",false)).toBe("overview");});
it("aktivní modul zpřístupní čtyři obrazovky deníku",()=>expect(schoolMenu(true).find(g=>g.label==="Digitální deník")?.items.map(i=>i.id)).toEqual(["practice-classes","practice-leads","practice-periods","employers"]));