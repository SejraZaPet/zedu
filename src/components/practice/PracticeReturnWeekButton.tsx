import { useState } from "react";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { returnPracticeWeek, validateWeekReturnReason } from "@/lib/practice-week-return";
export default function PracticeReturnWeekButton({weekId,onReturned}:{weekId:string;onReturned:()=>void|Promise<void>}) {
 const [open,setOpen]=useState(false);const [reason,setReason]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 const submit=async()=>{setBusy(true);setError("");try{validateWeekReturnReason(reason);await returnPracticeWeek(weekId,reason);setOpen(false);setReason("");await onReturned();}catch(e){setError(e instanceof Error?e.message:"Týden se nepodařilo vrátit.");}finally{setBusy(false);}};
 return <><Button className="practice-button-outline" variant="outline" disabled={busy} onClick={()=>setOpen(true)}><Undo2/>Vrátit k doplnění</Button><Dialog open={open} onOpenChange={value=>{if(!busy){setOpen(value);if(!value)setError("");}}}><DialogContent><DialogHeader><DialogTitle>Vrátit týden žákovi k doplnění?</DialogTitle><DialogDescription>Týden se odemkne pro úpravy. Původní hodnocení zůstane v historii jako neplatné a bude potřeba nové potvrzení.</DialogDescription></DialogHeader><div><Label htmlFor={`return-reason-${weekId}`}>Důvod vrácení *</Label><Textarea id={`return-reason-${weekId}`} rows={4} maxLength={2000} value={reason} disabled={busy} onChange={event=>setReason(event.target.value)} placeholder="Např. chybí zápis za úterý…"/></div>{error&&<p role="alert" className="text-destructive">{error}</p>}<DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setOpen(false)}>Zrušit</Button><Button variant="destructive" disabled={busy||!reason.trim()} onClick={()=>void submit()}>{busy?"Vracím…":"Vrátit s důvodem"}</Button></DialogFooter></DialogContent></Dialog></>;
}
