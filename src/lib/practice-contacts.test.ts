// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {blankPracticeContact,practiceContactSchema,normalizePracticePhone,contactLinks,EMPLOYER_CSV_TEMPLATE,invitationEmail,type EmployerContact} from './practice-contacts';
import {previewEmployerImport} from './practice-employers';
describe('kontakty pracoviště',()=>{
 it.each(['777 123 456','+420 777 123 456','+420777123456'])('normalizuje český telefon %s',v=>expect(normalizePracticePhone(v)).toBe('+420777123456'));
 it.each(['+421777123456','12345678','+SUM(1)','777-123-456'])('odmítá neplatný telefon %s',v=>expect(practiceContactSchema.safeParse({...blankPracticeContact(),contact_name:'Test',contact_phone:v}).success).toBe(false));
 it('povoluje prázdná pole',()=>expect(practiceContactSchema.safeParse(blankPracticeContact()).success).toBe(true));
 it('povoluje kontakt jen s telefonem',()=>expect(practiceContactSchema.safeParse({...blankPracticeContact(),contact_phone:'777123456'}).success).toBe(true));
 it('povoluje kontakt jen s e-mailem',()=>expect(practiceContactSchema.safeParse({...blankPracticeContact(),contact_email:'test@example.test'}).success).toBe(true));
 it.each(['bad','a@','a@b','@SUM(1)'])('odmítá neplatný e-mail %s',v=>expect(practiceContactSchema.safeParse({...blankPracticeContact(),contact_name:'Test',contact_email:v}).success).toBe(false));
 it('CSV zachová jméno i oba kontakty a povolí bezpečnou +420',()=>{const row=previewEmployerImport(EMPLOYER_CSV_TEMPLATE+'Firma;;;Pracoviště;;hotelnictvi;;;Test;+420 777 123 456;test@example.test;Vedoucí',['hotelnictvi'])[0];expect(row.errors).toEqual([]);expect(row.row.contact_phone).toBe('+420777123456');expect(row.row.contact_email).toBe('test@example.test');expect(row.row.contact_name).toBe('Test');});
 it.each(['=SUM(1)','+SUM(1)','-SUM(1)','@SUM(1)'])('CSV odmítá vzorec v kontaktu %s',v=>expect(previewEmployerImport(EMPLOYER_CSV_TEMPLATE+`Firma;;;Pracoviště;;hotelnictvi;;;${v};;;`,['hotelnictvi'])[0].errors.length).toBeGreaterThan(0));
 it('linky vytváří jen pro validní kontakty',()=>{expect(contactLinks({phone:'+420777123456',email:'test@example.test'}).tel).toBe('tel:+420777123456');expect(contactLinks({phone:'javascript:foo',email:'bad'})).toEqual({tel:null,mailto:null});});
});
it('CSV rozliší firemní spojení a osobu pracoviště bez jména',()=>{const r=previewEmployerImport(EMPLOYER_CSV_TEMPLATE+'Firma;;;P;;hotelnictvi;+420 777 123 451;company@example.test;;777 123 452;site@example.test;',['hotelnictvi'])[0];expect(r.errors).toEqual([]);expect(r.row.company_phone).toBe('+420777123451');expect(r.row.company_email).toBe('company@example.test');expect(r.row.contact_phone).toBe('+420777123452');expect(r.row.contact_email).toBe('site@example.test');expect(r.row.contact_name).toBe('');});
const row=(patch:Partial<EmployerContact>):EmployerContact=>({id:'a',school_id:'s',company_id:null,workplace_id:null,kind:'person',name:'',role:'',phone:'',email:'',note:'',is_primary:false,ended_at:null,...patch});
it('pozvánka upřednostní hlavní kontakt pracoviště',()=>expect(invitationEmail([row({workplace_id:'w',is_primary:true,email:'site@example.test'}),row({company_id:'c',kind:'corporate',email:'company@example.test'})],'w','c')).toBe('site@example.test'));
it('pozvánka použije firemní e-mail při chybějícím e-mailu hlavního kontaktu',()=>expect(invitationEmail([row({workplace_id:'w',is_primary:true}),row({company_id:'c',kind:'corporate',email:'company@example.test'})],'w','c')).toBe('company@example.test'));
it('pozvánka nepoužije cizí, vedlejší ani ukončený kontakt',()=>expect(invitationEmail([row({workplace_id:'other',is_primary:true,email:'other@example.test'}),row({workplace_id:'w',email:'secondary@example.test'}),row({company_id:'c',kind:'corporate',email:'old@example.test',ended_at:'2026-12-05'})],'w','c')).toBe(''));
it('firemní hlavní osoba nenahrazuje firemní e-mail',()=>expect(invitationEmail([row({company_id:'c',is_primary:true,email:'person@example.test'})],'w','c')).toBe(''));
