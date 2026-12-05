import { z } from 'zod';
export const normalizePracticePhone=(value:string)=>{const compact=value.replace(/\s/g,'');if(!compact)return '';if(/^\d{9}$/.test(compact))return `+420${compact}`;return compact;};
export const practiceContactSchema=z.object({
 contact_name:z.string().trim().max(200),
 contact_role:z.string().trim().max(120),
 contact_phone:z.string().trim().max(40).transform(normalizePracticePhone).refine(v=>!v||/^\+420\d{9}$/.test(v),'Telefon musí mít 9 číslic, případně předvolbu +420.'),
 contact_email:z.string().trim().max(254).refine(v=>!v||z.string().email().safeParse(v).success,'Zadejte platný e-mail.'),
 contact_note:z.string().trim().max(1000).optional().default(''),
}).superRefine((v,ctx)=>{for(const key of ['contact_name','contact_role','contact_email','contact_note'] as const)if(/^[=+\-@]/.test(v[key]))ctx.addIssue({code:'custom',path:[key],message:'Vložte prostý text bez tabulkových vzorců.'});});
export type PracticeContactDraft=z.input<typeof practiceContactSchema>;
export const blankPracticeContact=():PracticeContactDraft=>({contact_name:'',contact_role:'',contact_phone:'',contact_email:'',contact_note:''});
export type PracticeContactDetail={id:string;school_id:string;workplace_id:string;name:string;role:string;phone:string;email:string;is_primary:boolean;ended_at:string|null};
export function contactErrors(value:PracticeContactDraft){const result=practiceContactSchema.safeParse(value);return result.success?[]:result.error.issues.map(i=>i.message);}
export function hasPracticeContact(v:PracticeContactDraft){return Object.values(v).some(s=>s?.trim());}
export function contactLinks(c:{phone:string;email:string}){const parsed=practiceContactSchema.safeParse({contact_name:'Kontakt',contact_role:'',contact_phone:c.phone,contact_email:c.email});return parsed.success?{tel:parsed.data.contact_phone?`tel:${parsed.data.contact_phone}`:null,mailto:parsed.data.contact_email?`mailto:${encodeURIComponent(parsed.data.contact_email)}`:null}:{tel:null,mailto:null};}
export const EMPLOYER_CSV_TEMPLATE='\uFEFFFirma;IČO;Adresa firmy;Pracoviště;Adresa;Obory;Firemní telefon;Firemní e-mail;Kontakt jméno;Kontakt telefon;Kontakt e-mail;Kontakt funkce\r\n';
export const companyConnectionSchema=z.object({company_phone:practiceContactSchema.shape.contact_phone,company_email:practiceContactSchema.shape.contact_email});
export type EmployerContact={id:string;school_id:string;company_id:string|null;workplace_id:string|null;kind:string;name:string;role:string;phone:string;email:string;note:string;is_primary:boolean;ended_at:string|null};
export function invitationEmail(contacts:readonly EmployerContact[],workplaceId:string,companyId:string,legacy:readonly PracticeContactDetail[]=[]){
 const current=contacts.find(c=>c.workplace_id===workplaceId&&c.is_primary&&!c.ended_at&&c.kind==='person');
 const old=legacy.find(c=>c.workplace_id===workplaceId&&c.is_primary&&!c.ended_at);
 const company=contacts.find(c=>c.company_id===companyId&&c.kind==='corporate'&&!c.ended_at);
 return (current?current.email:old?.email)||company?.email||'';
}