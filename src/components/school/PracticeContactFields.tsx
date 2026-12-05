import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { PracticeContactDraft } from '@/lib/practice-contacts';
export default function PracticeContactFields({value,onChange,prefix='contact'}:{value:PracticeContactDraft;onChange:(v:PracticeContactDraft)=>void;prefix?:string}){
 return <fieldset className="space-y-3"><legend className="text-sm font-medium">Kontaktní osoba pracoviště</legend>{(['contact_name','contact_role','contact_phone','contact_email'] as const).map((key,i)=><div key={key}><Label htmlFor={`${prefix}-${key}`}>{['Kontakt jméno','Funkce','Telefon','E-mail'][i]}</Label><Input id={`${prefix}-${key}`} type={key==='contact_phone'?'tel':key==='contact_email'?'email':'text'} maxLength={key==='contact_name'?200:key==='contact_role'?120:key==='contact_phone'?40:254} value={value[key]} onChange={e=>onChange({...value,[key]:e.target.value})}/></div>)}</fieldset>;
}