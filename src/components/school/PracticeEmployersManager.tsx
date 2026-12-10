import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, Json } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PracticePill } from "@/components/practice/PracticeVisual";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, RefreshCw, Save, Archive, Pencil, Download, Printer } from "lucide-react";
import { PRACTICE_FIELDS, practiceFieldLabel, practiceToday, dateRangeValid } from "@/lib/practice-permissions";
import { readFormDraft, writeFormDraft, clearFormDraft } from "@/lib/form-draft";
import { agreementState, previewEmployerImport, employerDraftErrors, employerPage, loadEmployerPages, type EmployerPreview, type EmployerImportRow } from "@/lib/practice-employers";

import PracticeContactFields from './PracticeContactFields';
import EmployerContactsPanel from './EmployerContactsPanel';
import { blankPracticeContact, practiceContactSchema, contactLinks, EMPLOYER_CSV_TEMPLATE, companyConnectionSchema, invitationEmail, type EmployerContact, type PracticeContactDetail } from '@/lib/practice-contacts';
import WorkplaceStudents from "@/components/school/WorkplaceStudents";
import PracticeWorkplaceAccess from "@/components/practice/PracticeWorkplaceAccess";
import PracticePrintPreview from "@/components/practice/PracticePrintPreview";
import { workplacesPrintHtml, workplaceStudentCounts } from "@/lib/practice-reports";
import { overlapsWorkplace, type WorkplaceAssignment, type WorkplaceStudentData } from "@/lib/workplace-students";
import { currentWorkplaceContact } from "@/lib/practice-workplace-info";
import { czDate } from "@/lib/practice-date-format";

type Company = Tables<"practice_companies">;
type Workplace = Tables<"practice_workplaces">;
type Contact = Tables<"practice_workplace_contacts">;
type Agreement = Tables<"practice_workplace_agreements">;
type SchoolAccess = { school_id:string; school_name:string; all_fields:boolean; field_keys:string[] };
const message = (e: unknown) => e instanceof Error ? e.message : "Operace se nezdařila. Zkuste to znovu.";
const blank = () => ({ company_name:"", registration_number:"", company_address:"", name:"", address:"", field_keys:[] as string[], ...blankPracticeContact(),company_phone:"",company_email:"" });
export default function PracticeEmployersManager({ schoolId }: { schoolId?: string }) {
  const [schools,setSchools] = useState<SchoolAccess[]>([]);
  const [chosen,setChosen] = useState("");
  const [companies,setCompanies] = useState<Company[]>([]);
  const [sites,setSites] = useState<Workplace[]>([]);
  const [contacts,setContacts] = useState<Contact[]>([]);
  const [contactDetails,setContactDetails]=useState<PracticeContactDetail[]>([]);
  const [dualContacts,setDualContacts]=useState<EmployerContact[]>([]);
  const [agreements,setAgreements] = useState<Agreement[]>([]);
  const [placements,setPlacements] = useState<WorkplaceAssignment[]>([]);
  const [loading,setLoading] = useState(true); const [busy,setBusy] = useState(false);
  const [error,setError] = useState(""); const [notice,setNotice] = useState("");
  const [search,setSearch] = useState(""); const [cooperation,setCooperation] = useState("active");
  const [page,setPage] = useState(1);
  const [exportField,setExportField] = useState("");
  const [exporting,setExporting] = useState(false);
  const [printPreview,setPrintPreview] = useState("");
  const [dialog,setDialog] = useState(false); const [editing,setEditing] = useState<Workplace | null>(null);
  const [draft,setDraft] = useState(blank); const [companyId,setCompanyId] = useState("");
  const [detail,setDetail] = useState("");
  const [responsibleName,setResponsibleName] = useState("");
  const [responsibleContact,setResponsibleContact] = useState("");
  const detailTrigger=useRef<HTMLButtonElement|null>(null);
  const [from,setFrom] = useState(practiceToday); const [to,setTo] = useState(""); const [agreement,setAgreement] = useState("signed"); const [note,setNote] = useState("");
  const [csv,setCsv] = useState(""); const [preview,setPreview] = useState<EmployerPreview[]>([]);
  const selectedSchool = schoolId || chosen || schools[0]?.school_id || "";
  const access = schools.find(s=>s.school_id===selectedSchool);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result = await supabase.rpc("my_practice_employer_schools");
      if (result.error) throw new Error("Oprávnění ke správě zaměstnavatelů se nepodařilo načíst.");
      const allowed = result.data ?? []; setSchools(allowed);
      const id = schoolId || chosen || allowed[0]?.school_id;
      if (!id || !allowed.some(s=>s.school_id===id)) { setCompanies([]); setSites([]); setContacts([]); setContactDetails([]); setDualContacts([]); setAgreements([]); setPlacements([]); return; }
      const results = await Promise.all([
        loadEmployerPages<Company>((from,to)=>supabase.from("practice_companies").select("*").eq("school_id",id).order("name").order("id").range(from,to)),
        loadEmployerPages<Workplace>((from,to)=>supabase.from("practice_workplaces").select("*").eq("school_id",id).order("name").order("id").range(from,to)),
        loadEmployerPages<Contact>((from,to)=>supabase.from("practice_workplace_contacts").select("*").eq("school_id",id).order("valid_from",{ascending:false}).order("id").range(from,to)),
        loadEmployerPages<Agreement>((from,to)=>supabase.from("practice_workplace_agreements").select("*").eq("school_id",id).order("valid_from",{ascending:false}).order("id").range(from,to)),
      ]);
      setCompanies(results[0]); setSites(results[1]); setContacts(results[2]); setAgreements(results[3]);
      const cr=await loadEmployerPages<PracticeContactDetail>((from,to)=>supabase.from("practice_workplace_contact_details").select("*").eq("school_id",id).order("created_at").range(from,to));setContactDetails(cr);
      const dr=await loadEmployerPages<EmployerContact>((from,to)=>supabase.from("practice_employer_contacts").select("*").eq("school_id",id).order("created_at").order("id").range(from,to));setDualContacts(dr);
      const assigned=await supabase.rpc("practice_workplace_student_data",{p_school:id});
      if(assigned.error) throw new Error("Přiřazení žáků k pracovištím se nepodařilo načíst.");
      setPlacements((assigned.data as unknown as WorkplaceStudentData).placements??[]);
    } catch(e) { setError(message(e)); } finally { setLoading(false); }
  },[schoolId,chosen]);
  useEffect(()=> { setPreview([]); setDetail(""); void load(); },[load]);
  const [loaded,setLoaded] = useState(false);
  useEffect(()=> { if(!loading) setLoaded(true); },[loading]);
  // Restore an unsaved new-workplace form and pasted CSV after a remount; cleared on save or cancel.
  const restoredFor = useRef<string|null>(null);
  const workplaceKey = `employer-workplace:${selectedSchool}`, csvKey = `employer-csv:${selectedSchool}`;
  useEffect(()=> {
    if(!selectedSchool || restoredFor.current===selectedSchool) return;
    restoredFor.current = selectedSchool;
    const w = readFormDraft<{ draft:ReturnType<typeof blank>; companyId:string }>(workplaceKey);
    if(w?.draft) { setEditing(null); setDraft({ ...blank(), ...w.draft }); setCompanyId(w.companyId ?? ""); setDialog(true); }
    const c = readFormDraft<string>(csvKey); if(typeof c==="string" && c) setCsv(c);
  },[selectedSchool,workplaceKey,csvKey]);
  useEffect(()=> { if(restoredFor.current!==selectedSchool) return; if(dialog && !editing) writeFormDraft(workplaceKey,{draft,companyId}); else clearFormDraft(workplaceKey); },[dialog,editing,draft,companyId,selectedSchool,workplaceKey]);
  useEffect(()=> { if(restoredFor.current!==selectedSchool) return; if(csv) writeFormDraft(csvKey,csv); else clearFormDraft(csvKey); },[csv,selectedSchool,csvKey]);
  useEffect(()=>setPage(1),[search,cooperation,selectedSchool]);
  const mutate = async (action:()=>Promise<void>, success:string) => { setBusy(true); setError(""); setNotice(""); try { await action(); await load(); setNotice(success); } catch(e) { setError(message(e)); } finally { setBusy(false); } };
  const check = (error: {message:string} | null) => { if(error) throw new Error(error.message); };
  const save = () => mutate(async()=> {
    if (!selectedSchool || !draft.name.trim() || !draft.field_keys.length) throw new Error("Vyplňte pracoviště a obory.");
    const errors=employerDraftErrors(draft,editing?draft.field_keys:access?.field_keys??[],!!editing||!!companyId&&companyId!=="new");
    if(errors.length) throw new Error(errors.join(" "));
    if (editing) {
      const r = await supabase.from("practice_workplaces").update({name:draft.name.trim(),address:draft.address.trim(),field_keys:draft.field_keys}).eq("id",editing.id).eq("school_id",selectedSchool).select("id"); check(r.error); if(r.data?.length!==1) throw new Error("Pracoviště se změnilo nebo chybí oprávnění.");
    } else {
      const parsed=practiceContactSchema.safeParse({contact_name:draft.contact_name,contact_role:draft.contact_role,contact_phone:draft.contact_phone,contact_email:draft.contact_email});
      if(!parsed.success)throw new Error(parsed.error.issues.map(i=>i.message).join(' '));
      const corporate=companyConnectionSchema.safeParse(draft);if(!corporate.success)throw new Error(corporate.error.issues.map(i=>i.message).join(' '));
      const r=await supabase.rpc('create_employer_workplace_contacts',{p_school:selectedSchool,p_company:companyId&&companyId!=='new'?companyId:undefined,p_row:{...draft,...parsed.data,...corporate.data} as Json});check(r.error);
    }
    setDialog(false);
  },"Pracoviště bylo uloženo.");
  const editCompany = (company: Company) => mutate(async()=> {
    const r = await supabase.from("practice_companies").update({name:draft.company_name.trim(),address:draft.company_address.trim(),registration_number:draft.registration_number.trim()}).eq("id",company.id).eq("school_id",selectedSchool).select("id"); check(r.error); if(r.data?.length!==1) throw new Error("Firmu nelze upravit bez oprávnění ke všem jejím pracovištím.");
  },"Firma byla uložena.");
  const history = () => mutate(async()=> {
    if(!detail || !dateRangeValid(from,to || null)) throw new Error("Zadejte platný rozsah dat.");
    const r = await supabase.from("practice_workplace_agreements").insert({school_id:selectedSchool,workplace_id:detail,status:agreement,valid_from:from,valid_to:to||null,note});check(r.error);setNote("");
  },"Historický záznam byl přidán.");
  const saveResponsibleContact = () => mutate(async()=>{
    if(!detail||!responsibleName.trim()||!responsibleContact.trim()) throw new Error("Vyplňte odpovědnou osobu a její kontakt.");
    const r=await supabase.from("practice_workplace_contacts").insert({school_id:selectedSchool,workplace_id:detail,name:responsibleName.trim(),contact:responsibleContact.trim(),valid_from:practiceToday(),valid_to:null}).select("id");
    check(r.error);if(r.data?.length!==1)throw new Error("Kontakt se nepodařilo uložit.");
  },"Odpovědná osoba byla uložena.");
  const closeHistory = (kind:"contact"|"agreement",id:string,start:string) => mutate(async()=> {
    if(!dateRangeValid(start,to || null) || !to) throw new Error("Zadejte datum ukončení v poli Platnost do.");
    const r = await supabase.from(kind==="contact"?"practice_workplace_contacts":"practice_workplace_agreements").update({valid_to:to}).eq("id",id).eq("school_id",selectedSchool).is("valid_to",null).select("id"); check(r.error); if(r.data?.length!==1) throw new Error("Záznam se mezitím změnil. Obnovte přehled.");
  },"Platnost byla ukončena.");
  const existing: EmployerImportRow[] = sites.map(s=> { const c=companies.find(c=>c.id===s.company_id); return {company_name:c?.name??"",registration_number:c?.registration_number??"",company_address:c?.address??"",name:s.name,address:s.address,field_keys:s.field_keys.filter((f):f is EmployerImportRow["field_keys"][number]=>PRACTICE_FIELDS.some(p=>p.value===f))}; });
  const makePreview = () => { setError(""); try { setPreview(previewEmployerImport(csv,access?.field_keys??[],existing)); } catch(e){setError(message(e));setPreview([]);} };
  const activeSite = sites.find(s=>s.id===detail); const activeCompany = companies.find(c=>c.id===activeSite?.company_id);
  const needsResponsibleContact=(workplaceId:string)=>placements.some(p=>p.workplace_id===workplaceId&&overlapsWorkplace(p,practiceToday(),practiceToday()))&&!currentWorkplaceContact(contacts,workplaceId,practiceToday());
  const filtered = sites.filter(s=> { const c=companies.find(c=>c.id===s.company_id); return (cooperation === "all" || (cooperation === "inactive" ? !!(s.archived_at || c?.archived_at) : !s.archived_at && !c?.archived_at)) && `${s.name} ${s.address} ${c?.name}`.toLocaleLowerCase("cs").includes(search.toLocaleLowerCase("cs")); });
  const visible=employerPage(filtered,page);
  const exportWorkplaces = async (pdf:boolean) => {
    if (!access || !exportField || (!access.all_fields && !access.field_keys.includes(exportField))) return;
    setExporting(true); setError(""); setNotice("");
    try {
      const permission = await supabase.rpc("my_practice_employer_schools");
      const current = permission.data?.find(s=>s.school_id===selectedSchool);
      if(permission.error || !current || (!current.all_fields&&!current.field_keys.includes(exportField))) throw new Error("Export pro tento obor není dostupný.");
      const result = await supabase.rpc("practice_workplace_student_data",{p_school:selectedSchool});
      if(result.error) throw new Error("Počty žáků se nepodařilo načíst. Zkuste to znovu.");
      const data = result.data as unknown as WorkplaceStudentData;
      const allowed = new Set(data.students.filter(s=>s.field_key===exportField).map(s=>s.student_id));
      const counts = workplaceStudentCounts(data.placements,practiceToday(),allowed);
      const rows = filtered.filter(s=>s.field_keys.includes(exportField)).map(s=>({name:s.name,contacts:[...contactDetails.filter(c=>c.workplace_id===s.id&&!c.ended_at),...dualContacts.filter(c=>(c.workplace_id===s.id||c.company_id===s.company_id)&&!c.ended_at)].map(c=>[c.name,c.role,c.phone,c.email].filter(Boolean).join(" · ")),cooperating:!s.archived_at&&!companies.find(c=>c.id===s.company_id)?.archived_at,students:counts.get(s.id)??0}));
      const html = workplacesPrintHtml(rows,practiceFieldLabel(exportField),{school:current.school_name,generated:new Date().toLocaleString("cs-CZ",{timeZone:"Europe/Prague"})});
      setPrintPreview(html);
      if(pdf){const {downloadHtmlAsPdf}=await import("@/lib/html-to-pdf");await downloadHtmlAsPdf({html,filename:`Bezli-pracoviste-${exportField}.pdf`,orientation:"landscape",marginMm:10});setNotice("PDF pracovišť bylo připraveno ke stažení.");}
    }catch(e){setError(message(e));}finally{setExporting(false);}
  };
  const openDetail = (s:Workplace,trigger:HTMLButtonElement) => { detailTrigger.current=trigger; setDetail(s.id); const c=companies.find(c=>c.id===s.company_id);const current=currentWorkplaceContact(contacts,s.id,practiceToday());setResponsibleName(current?.name??"");setResponsibleContact(current?.contact??""); setDraft({...blank(),company_name:c?.name??"",registration_number:c?.registration_number??"",company_address:c?.address??""}); };
  return <section id="zamestnavatele" className="space-y-6 py-4 min-w-0">
    <div className="practice-toolbar"><h2 className="practice-section-title">Pracoviště</h2><Button className="practice-button-outline" variant="outline" disabled={loading||busy} onClick={()=>void load()}><RefreshCw/>Obnovit</Button></div>
    {error&&<p role="alert" className="text-destructive">{error}</p>}{notice&&<p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    {loading&&!loaded?<p role="status">Načítám zaměstnavatele…</p>:!access?<p className="text-muted-foreground">Správa zaměstnavatelů není dostupná. Vyžaduje aktivní modul a roli vedení školy nebo Vedoucí OV.</p>:<>
      {!schoolId&&<SearchableSelect label="Škola zaměstnavatelů" value={selectedSchool} onValueChange={setChosen} options={schools.map(s=>({value:s.school_id,label:s.school_name}))}/>}
      <div className="practice-card space-y-4"><div className="practice-toolbar"><Tabs value={cooperation === "all" ? "active" : cooperation} onValueChange={setCooperation}><TabsList className="practice-tabs"><TabsTrigger value="active">Spolupracujeme</TabsTrigger><TabsTrigger value="inactive">Nespolupracujeme</TabsTrigger></TabsList></Tabs><Button className="practice-button" disabled={busy} onClick={()=>{setError("");setEditing(null);setDraft(blank());setCompanyId("");setDialog(true);}}><Plus/>Přidat</Button></div><Input aria-label="Hledat zaměstnavatele" className="sm:max-w-md" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Hledat firmu nebo pracoviště"/></div>
      {!filtered.length&&<p className="text-muted-foreground">Zatím žádná odpovídající pracoviště.</p>}
      <div className="practice-card flex flex-wrap items-end gap-3"><SearchableSelect label="Obor exportu" value={exportField} onValueChange={setExportField} disabled={exporting} options={PRACTICE_FIELDS.filter(f=>access.all_fields||access.field_keys.includes(f.value)).map(f=>({value:f.value,label:f.label}))}/><Button className="practice-button-outline" variant="outline" disabled={loading||busy||exporting||!exportField} onClick={()=>void exportWorkplaces(true)}><Download className="mr-2 h-4 w-4"/>Export PDF</Button><Button className="practice-button-outline" variant="outline" disabled={loading||busy||exporting||!exportField} onClick={()=>void exportWorkplaces(false)}><Printer className="mr-2 h-4 w-4"/>Tisk</Button>{exporting&&<p role="status">Připravuji seznam…</p>}</div>
      <div className="practice-employer-grid">{visible.rows.map(s=> { const c=companies.find(c=>c.id===s.company_id);const siteContacts=[...contactDetails.filter(c=>c.workplace_id===s.id&&!c.ended_at),...dualContacts.filter(c=>(c.workplace_id===s.id||c.company_id===s.company_id)&&!c.ended_at)];const state=agreementState(agreements.filter(a=>a.workplace_id===s.id),practiceToday());const cooperating=!s.archived_at&&!c?.archived_at;return <article key={s.id} className="practice-employer-card"><div className="practice-toolbar"><PracticePill tone={cooperating?"ok":"off"}>{cooperating?"Spolupracujeme":"Nespolupracujeme"}</PracticePill><PracticePill tone={state==="signed"?"ok":state==="expired"?"back":"wait"}>{state==="signed"?"Dohoda podepsána":state==="expired"?"Dohoda vypršela":"Dohoda chybí"}</PracticePill>{needsResponsibleContact(s.id)&&<PracticePill tone="back">Chybí odpovědná osoba</PracticePill>}</div><div><p className="text-sm text-muted-foreground">{c?.name??"Firma"} {c?.registration_number&&`· IČO ${c.registration_number}`}</p><h3>{s.name}</h3><p className="mt-1 text-sm text-muted-foreground">{s.field_keys.map(practiceFieldLabel).join(" · ")}</p></div><p className="text-sm">{s.address||"Adresa není vyplněna"}</p>{siteContacts.length>0&&<div className="space-y-2 border-t border-border pt-3">{siteContacts.map(c=>{const links=contactLinks(c);return <div className="text-sm" key={c.id}><strong>{"kind" in c&&c.kind==="corporate"?"Firemní spojení":c.name||"Kontakt"}</strong>{c.role&&` · ${c.role}`}{c.is_primary&&" · Hlavní"}<div className="flex flex-wrap gap-x-3">{links.tel&&<a className="text-primary underline break-all" href={links.tel}>{c.phone}</a>}{links.mailto&&<a className="text-primary underline break-all" href={links.mailto}>{c.email}</a>}</div></div>;})}</div>}{!cooperating&&<p className="text-sm text-muted-foreground">Ukončeno {new Date(s.archived_at??c?.archived_at??"").toLocaleDateString("cs-CZ")}</p>}<div className="practice-actions practice-actions--mobile-full mt-auto"><Button className="practice-button-outline" variant="outline" onClick={e=>openDetail(s,e.currentTarget)}>Žáci a detail</Button><Button className="practice-button-outline" variant="outline" onClick={()=>{setEditing(s);setDraft({...blank(),name:s.name,address:s.address,field_keys:s.field_keys});setDialog(true);}}><Pencil/>Upravit</Button></div></article>;})}</div>
      {visible.pages>1&&<nav aria-label="Stránky zaměstnavatelů" className="flex flex-wrap items-center gap-3"><Button variant="outline" disabled={visible.current===1} onClick={()=>setPage(visible.current-1)}>Předchozí</Button><span role="status">Strana {visible.current} z {visible.pages} · {filtered.length} pracovišť</span><Button variant="outline" disabled={visible.current===visible.pages} onClick={()=>setPage(visible.current+1)}>Další</Button></nav>}
      <details className="border-t border-border pt-5"><summary className="cursor-pointer font-semibold">Import CSV</summary><div className="mt-4 space-y-3"><p className="text-sm text-muted-foreground">Sloupce: Firma;IČO;Adresa firmy;Pracoviště;Adresa;Obory;Firemní telefon;Firemní e-mail;Kontakt jméno;Kontakt telefon;Kontakt e-mail;Kontakt funkce. Více oborů oddělte |. Nejvýše 200 řádků.</p><Button variant="outline" onClick={()=>{const url=URL.createObjectURL(new Blob([EMPLOYER_CSV_TEMPLATE],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='bezli-zamestnavatele-sablona.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Stáhnout šablonu CSV</Button><Button variant="ghost" onClick={()=>{setCsv('');setPreview([]);clearFormDraft(csvKey);}}>Zrušit import</Button><Input aria-label="Soubor CSV" type="file" accept=".csv,.tsv,text/csv" onChange={async e=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;setPreview([]);if(file.size>1_000_000){setError("Soubor je příliš velký (nejvýše 1 MB).");return;}setCsv(await file.text());}}/><Textarea aria-label="CSV tabulka" value={csv} onChange={e=>{setCsv(e.target.value);setPreview([]);}} rows={5}/><Button variant="outline" onClick={makePreview} disabled={busy}>Zobrazit náhled</Button>{preview.length>0&&<><div className="max-h-80 overflow-y-auto divide-y divide-border">{preview.map(p=><div key={p.line} className="py-2 text-sm"><strong>{p.line}. {p.row.company_name} → {p.row.name}</strong><p>{p.row.field_keys.map(practiceFieldLabel).join(", ")}</p><p>{p.row.company_phone} {p.row.company_email} · {p.row.contact_name} {p.row.contact_phone} {p.row.contact_email}</p>{p.errors.map(e=><p key={e} className="text-destructive">{e}</p>)}</div>)}</div><Button disabled={busy||preview.some(p=>p.errors.length>0)} onClick={()=>void mutate(async()=>{const r=await supabase.rpc("import_employer_contacts",{p_school:selectedSchool,p_rows:preview.map(p=>p.row) as unknown as Json});check(r.error);setPreview([]);setCsv("");},"Import byl uložen. Pozvánky nebyly odeslány.")}>Potvrdit import ({preview.length})</Button></>}</div></details>
      <Dialog open={dialog} onOpenChange={v=>{if(!busy)setDialog(v);}}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{editing?"Upravit pracoviště":"Přidat pracoviště"}</DialogTitle></DialogHeader>{error&&<p role="alert" className="text-destructive">{error}</p>}{!editing&&<SearchableSelect label="Firma" value={companyId} onValueChange={setCompanyId} placeholder="Nová firma" options={[{value:"new",label:"Nová firma"},...companies.filter(c=>!c.archived_at).map(c=>({value:c.id,label:c.name}))]}/>}<div className="space-y-3">{!editing&&(!companyId||companyId==="new")&&<>{["company_name","registration_number","company_address"].map((k,i)=><div key={k}><Label htmlFor={k}>{["Název firmy","IČO","Adresa firmy"][i]}</Label><Input id={k} value={draft[k as keyof typeof draft] as string} onChange={e=>setDraft({...draft,[k]:e.target.value})}/></div>)}</>}{["name","address"].map((k,i)=><div key={k}><Label htmlFor={`site-${k}`}>{["Název pracoviště","Adresa pracoviště"][i]}</Label><Input id={`site-${k}`} value={draft[k as "name"|"address"]} onChange={e=>setDraft({...draft,[k]:e.target.value})}/></div>)}<fieldset className="space-y-2"><legend className="text-sm font-medium">Obory pracoviště</legend>{PRACTICE_FIELDS.filter(f=>access.all_fields||access.field_keys.includes(f.value)||draft.field_keys.includes(f.value)).map(f=><Label className="flex items-center gap-2" key={f.value}><Checkbox disabled={!access.all_fields&&!!editing&&!editing.field_keys.every(k=>access.field_keys.includes(k))} checked={draft.field_keys.includes(f.value)} onCheckedChange={v=>setDraft({...draft,field_keys:v===true?[...draft.field_keys,f.value]:draft.field_keys.filter(k=>k!==f.value)})}/>{f.label}</Label>)}</fieldset>{!editing&&<>{["company_phone","company_email"].map((k,i)=><div key={k}><Label htmlFor={`new-${k}`}>{["Firemní telefon","Firemní e-mail"][i]}</Label><Input id={`new-${k}`} type={i===0?'tel':'email'} maxLength={i===0?40:254} value={draft[k as "company_phone"|"company_email"]} onChange={e=>setDraft({...draft,[k]:e.target.value})}/></div>)}<PracticeContactFields value={draft} onChange={v=>setDraft({...draft,...v})} prefix="new-site"/></>}<Button disabled={busy} onClick={()=>void save()}><Save className="mr-2 h-4 w-4"/>Uložit</Button></div></DialogContent></Dialog>
      <Dialog open={!!activeSite} onOpenChange={v=>{if(!v&&!busy){setDetail("");}}}><DialogContent onCloseAutoFocus={e=>{e.preventDefault();if(detailTrigger.current?.isConnected)detailTrigger.current.focus();}} className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{activeSite?.name}</DialogTitle></DialogHeader>{activeSite&&<div className="space-y-6">{needsResponsibleContact(activeSite.id)&&<PracticePill tone="back">Chybí odpovědná osoba</PracticePill>}<WorkplaceStudents schoolId={selectedSchool} workplaceId={activeSite.id} fields={activeSite.field_keys} archived={!!activeSite.archived_at||!!activeCompany?.archived_at}/>
        <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>{setEditing(activeSite);setDraft({...blank(),name:activeSite.name,address:activeSite.address,field_keys:activeSite.field_keys});setDetail("");setDialog(true);}}><Pencil className="mr-2 h-4 w-4"/>Upravit pracoviště</Button>{!activeSite.archived_at&&<Button variant="outline" disabled={busy} onClick={()=>void mutate(async()=>{const r=await supabase.from("practice_workplaces").update({archived_at:new Date().toISOString()}).eq("id",activeSite.id).eq("school_id",selectedSchool).select("id");check(r.error);if(r.data?.length!==1)throw new Error("Archivace selhala.");},"Pracoviště archivováno.")}><Archive className="mr-2 h-4 w-4"/>Ukončit spolupráci</Button>}{activeSite.archived_at&&<Button variant="outline" disabled={busy||!!activeCompany?.archived_at} onClick={()=>void mutate(async()=>{const r=await supabase.from("practice_workplaces").update({archived_at:null}).eq("id",activeSite.id).eq("school_id",selectedSchool).select("id");check(r.error);if(r.data?.length!==1)throw new Error("Obnova selhala.");},"Pracoviště obnoveno.")}>Obnovit spolupráci</Button>}</div>
        {activeCompany&&<details><summary className="cursor-pointer font-medium">Firma · {activeCompany.name}</summary><div className="mt-3 space-y-2">{["company_name","registration_number","company_address"].map((k,i)=><div key={k}><Label>{["Název firmy","IČO","Adresa firmy"][i]}</Label><Input aria-label={["Upravit název firmy","Upravit IČO","Upravit adresu firmy"][i]} value={draft[k as keyof typeof draft] as string} onChange={e=>setDraft({...draft,[k]:e.target.value})}/></div>)}<Button disabled={busy} variant="outline" onClick={()=>void editCompany(activeCompany)}>Uložit firmu</Button>{!activeCompany.archived_at&&<Button variant="outline" disabled={busy} onClick={()=>void mutate(async()=>{const r=await supabase.from("practice_companies").update({archived_at:new Date().toISOString()}).eq("id",activeCompany.id).eq("school_id",selectedSchool).select("id");check(r.error);if(r.data?.length!==1)throw new Error("Archivace firmy vyžaduje oprávnění ke všem pracovištím.");},"Firma archivována.")}>Ukončit spolupráci s firmou</Button>}{activeCompany.archived_at&&<Button variant="outline" disabled={busy} onClick={()=>void mutate(async()=>{const r=await supabase.from("practice_companies").update({archived_at:null}).eq("id",activeCompany.id).eq("school_id",selectedSchool).select("id");check(r.error);if(r.data?.length!==1)throw new Error("Obnova firmy vyžaduje oprávnění ke všem pracovištím.");},"Firma obnovena.")}>Obnovit spolupráci s firmou</Button>}</div></details>}
        <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="history-from">Platnost od</Label><Input id="history-from" type="date" value={from} onChange={e=>setFrom(e.target.value)}/></div><div><Label htmlFor="history-to">Platnost do</Label><Input id="history-to" type="date" min={from} value={to} onChange={e=>setTo(e.target.value)}/></div></div>
        {activeCompany&&<EmployerContactsPanel key={`company-${activeCompany.id}`} target={activeCompany.id} level="company" schoolId={selectedSchool} contacts={dualContacts.filter(c=>c.company_id===activeCompany.id)} reload={load} disabled={busy||!!activeCompany.archived_at}/>}
        <EmployerContactsPanel key={`workplace-${activeSite.id}`} target={activeSite.id} level="workplace" schoolId={selectedSchool} contacts={dualContacts.filter(c=>c.workplace_id===activeSite.id)} reload={load} disabled={busy||!!activeSite.archived_at||!!activeCompany?.archived_at}/>
        <p className="text-sm text-muted-foreground">E-mail pro pozvánku: {invitationEmail(dualContacts,activeSite.id,activeSite.company_id,contactDetails)||"Není vyplněn"}</p>
        {contactDetails.filter(c=>c.workplace_id===detail).map(c=><p key={c.id} className="text-sm">Původní kontakt: {c.name} · {c.phone} · {c.email}{c.is_primary&&' · Hlavní'}</p>)}
        <section className="space-y-3"><h3 className="font-semibold">Odpovědná osoba</h3><p className="text-sm text-muted-foreground">Tento kontakt uvidí žáci přiřazení k tomuto pracovišti, aby věděli, komu dát vědět při nepřítomnosti. Nevyplňujte soukromé údaje, které nemají žáci znát.</p><div><Label htmlFor="responsible-name">Odpovědná osoba</Label><Input id="responsible-name" maxLength={200} value={responsibleName} onChange={e=>setResponsibleName(e.target.value)}/></div><div><Label htmlFor="responsible-contact">Kontakt (telefon / e-mail)</Label><Input id="responsible-contact" maxLength={500} value={responsibleContact} onChange={e=>setResponsibleContact(e.target.value)}/></div><Button variant="outline" disabled={busy||!responsibleName.trim()||!responsibleContact.trim()} onClick={()=>void saveResponsibleContact()}>Uložit odpovědnou osobu</Button><h3 className="font-semibold">Původní kontakty · historie</h3>{contacts.filter(c=>c.workplace_id===detail).map(c=><div key={c.id} className="border-b border-border py-2 text-sm"><strong>{c.name}</strong><p>{c.contact} · {czDate(c.valid_from)} – {c.valid_to??"bez konce"}</p>{!c.valid_to&&<Button variant="ghost" size="sm" disabled={busy||!to} onClick={()=>void closeHistory("contact",c.id,c.valid_from)}>Ukončit kontakt</Button>}</div>)}</section>
        <section className="space-y-3"><h3 className="font-semibold">Dohody · historie</h3><SearchableSelect label="Stav dohody" value={agreement} onValueChange={setAgreement} options={[{value:"signed",label:"Podepsaná"},{value:"missing",label:"Chybí"}]}/><Textarea aria-label="Poznámka k dohodě" value={note} onChange={e=>setNote(e.target.value)} placeholder="Interní poznámka"/><Button variant="outline" disabled={busy} onClick={()=>void history()}>Přidat stav dohody</Button>{agreements.filter(a=>a.workplace_id===detail).map(a=><div key={a.id} className="border-b border-border py-2 text-sm"><strong>{a.status==="signed"?"Podepsaná":"Chybí"}</strong><p>{czDate(a.valid_from)} – {a.valid_to??"bez konce"} · {a.note}</p>{!a.valid_to&&<Button variant="ghost" size="sm" disabled={busy||!to} onClick={()=>void closeHistory("agreement",a.id,a.valid_from)}>Ukončit platnost dohody</Button>}</div>)}</section>
        <PracticeWorkplaceAccess workplaceId={activeSite.id} workplaceName={activeSite.name} disabled={busy||!!activeSite.archived_at||!!activeCompany?.archived_at}/>
        {error&&<p role="alert" className="text-destructive">{error}</p>}{notice&&<p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      </div>}</DialogContent></Dialog>
    </>}
    <PracticePrintPreview html={printPreview} onClose={()=>setPrintPreview("")}/>
  </section>;
}
