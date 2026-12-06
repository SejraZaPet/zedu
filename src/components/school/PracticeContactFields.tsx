import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { PracticeContactDraft } from '@/lib/practice-contacts';
export default function PracticeContactFields({value,onChange,prefix='contact',company=false}:{value:PracticeContactDraft;onChange:(v:PracticeContactDraft)=>void;prefix?:string;company?:boolean}){
 const labels=company?['Kontakt jméno','Funkce','Telefon','E-mail','Poznámka']:['Odpovědná osoba','Funkce','Telefon','E-mail'];
 return <fieldset className="space-y-3"><legend className="text-sm font-medium">{company?'Kontaktní osoba firmy':'Kontakt (telefon / e-mail)'}</legend>{(['contact_name','contact_role','contact_phone','contact_email',...(company?['contact_note' as const]:[])] as const).map((key,i)=><div key={key}><Label htmlFor={`${prefix}-${key}`}>{labels[i]}</Label><Input id={`${prefix}-${key}`} type={key==='contact_phone'?'tel':key==='contact_email'?'email':'text'} maxLength={key==='contact_name'?200:key==='contact_role'?120:key==='contact_phone'?40:key==='contact_note'?1000:254} value={value[key]??''} onChange={e=>onChange({...value,[key]:e.target.value})}/></div>)}</fieldset>;
}
