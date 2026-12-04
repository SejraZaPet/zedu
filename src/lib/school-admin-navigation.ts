export const SCHOOL_MENU = [
  {label:"Přehled",items:[{id:"overview",label:"Přehled školy"},{id:"engagement",label:"Žáci – statistiky"}]},
  {label:"Lidé",items:[{id:"teachers",label:"Učitelé"},{id:"students",label:"Studenti"},{id:"import",label:"Hromadný import"}]},
  {label:"Škola",items:[{id:"resources",label:"Místnosti a inventář"},{id:"curriculum",label:"Celoškolní ŠVP"},{id:"school-days",label:"Školní rok a volna"}]},
  {label:"Digitální deník",practice:true,items:[{id:"practice-classes",label:"Obory a třídní"},{id:"practice-leads",label:"Vedoucí OV"},{id:"practice-periods",label:"Období praxe"},{id:"employers",label:"Zaměstnavatelé"}]},
  {label:"Nastavení",items:[{id:"license",label:"Licence"},{id:"branding",label:"Branding"},{id:"banners",label:"Bannery"},{id:"sales",label:"Tvorba a prodej"}]},
] as const;
export function schoolMenu(practice:boolean): {label:string;items:readonly {id:string;label:string}[]}[] { return SCHOOL_MENU.filter(g=>!("practice" in g)||practice); }
export function schoolSection(value:string|null,practice:boolean) {
  const normalized = value==="practice-people"?"practice-classes":value;
  return schoolMenu(practice).flatMap(g=>g.items).some(i=>i.id===normalized)?normalized??"overview":"overview";
}