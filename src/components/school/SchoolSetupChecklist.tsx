import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {supabase} from "@/integrations/supabase/client";
import {Button} from "@/components/ui/button";
import {practiceToday} from "@/lib/practice-permissions";
import {ArrowRight,Check} from "lucide-react";
export default function SchoolSetupChecklist({schoolId,practiceVisible}:{schoolId:string;practiceVisible:boolean}) {
  const [checks,setChecks]=useState<{fields:number;teachers:number;leads:boolean;employers:boolean}|null>(null);
  const [error,setError]=useState(false); const [reload,setReload]=useState(0);
  useEffect(()=>{let stale=false;setChecks(null);setError(false);void(async()=>{
    const [classes,fields,roles,sites]=await Promise.all([
      supabase.from("classes").select("id").eq("school_id",schoolId),
      supabase.from("class_practice_fields").select("class_id").eq("school_id",schoolId),
      supabase.from("school_staff_roles").select("class_id,role_kind,valid_from,valid_to").eq("school_id",schoolId),
      supabase.from("practice_workplaces").select("id").eq("school_id",schoolId).is("archived_at",null),
    ]);
    if(stale)return;if([classes,fields,roles,sites].some(r=>r.error)){setError(true);return;}
    const today=practiceToday();const active=(roles.data??[]).filter(r=>r.valid_from<=today&&(!r.valid_to||r.valid_to>=today));
    setChecks({fields:(classes.data??[]).filter(c=>!(fields.data??[]).some(f=>f.class_id===c.id)).length,teachers:(classes.data??[]).filter(c=>!active.some(r=>r.role_kind==="class_teacher"&&r.class_id===c.id)).length,leads:active.some(r=>r.role_kind==="practice_lead"),employers:!!sites.data?.length});
  })();return()=>{stale=true;};},[schoolId,reload]);
  const items=[{label:"Obor u tříd",id:"practice-classes",done:checks?.fields===0,detail:checks?`${checks.fields} bez oboru`:""},{label:"Třídní učitelé",id:"practice-classes",done:checks?.teachers===0,detail:checks?`${checks.teachers} bez třídního`:""},{label:"Vedoucí OV",id:"practice-leads",done:checks?.leads,detail:""},{label:"Zaměstnavatelé",id:"employers",done:checks?.employers,detail:""},{label:"Školní rok a volna",id:"school-days",done:false,detail:"Připravuje se"}];
  return <section className="mb-6 border border-border rounded-lg p-5"><h2 className="font-heading text-lg mb-3">Co ještě nastavit</h2>{error?<p role="alert" className="text-sm text-destructive">Stav nastavení se nepodařilo načíst. <Button variant="link" onClick={()=>setReload(v=>v+1)}>Zkusit znovu</Button></p>:!checks?<p role="status" className="text-sm text-muted-foreground">Načítám nastavení…</p>:<div className="divide-y divide-border">{items.map(i=><div key={i.label} className="flex items-center justify-between gap-3 py-2 text-sm"><div className="flex gap-2 items-center">{i.done&&<Check className="h-4 w-4 text-primary"/>}<span>{i.label} <span className="text-muted-foreground">{i.detail}</span></span></div>{(practiceVisible||i.id==="school-days")&&<Button variant="ghost" size="icon" asChild><Link aria-label={`Nastavit: ${i.label}`} to={`?view=${i.id}`}><ArrowRight className="h-4 w-4"/></Link></Button>}</div>)}</div>}</section>;
}