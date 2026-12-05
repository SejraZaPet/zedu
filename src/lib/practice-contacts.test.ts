// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {blankPracticeContact,practiceContactSchema,normalizePracticePhone,contactLinks,EMPLOYER_CSV_TEMPLATE} from './practice-contacts';
import {previewEmployerImport} from './practice-employers';
describe('kontakty pracoviště',()=>{
 it.each(['777 123 456','+420 777 123 456','+420777123456'])('normalizuje český telefon %s',v=>expect(normalizePracticePhone(v)).toBe('+420777123456'));
 it.each(['+421777123456','12345678','+SUM(1)','777-123-456'])('odmítá neplatný telefon %s',v=>expect(practiceContactSchema.safeParse({...blankPracticeContact(),contact_name:'Test',contact_phone:v}).success).toBe(false));
 it('povoluje prázdná pole',()=>expect(practiceContactSchema.safeParse(blankPracticeContact()).success).toBe(true));
 it('vyžaduje jméno kontaktu při vloženém telefonu',()=>expect(practiceContactSchema.safeParse({...blankPracticeContact(),contact_phone:'777123456'}).success).toBe(false));
 it.each(['bad','a@','a@b','@SUM(1)'])('odmítá neplatný e-mail %s',v=>expect(practiceContactSchema.safeParse({...blankPracticeContact(),contact_name:'Test',contact_email:v}).success).toBe(false));
 it('CSV zachová jméno i oba kontakty a povolí bezpečnou +420',()=>{const row=previewEmployerImport(EMPLOYER_CSV_TEMPLATE+'Firma;;;Pracoviště;;hotelnictvi;Test;+420 777 123 456;test@example.test;Vedoucí',['hotelnictvi'])[0];expect(row.errors).toEqual([]);expect(row.row.contact_phone).toBe('+420777123456');expect(row.row.contact_email).toBe('test@example.test');expect(row.row.contact_name).toBe('Test');});
 it.each(['=SUM(1)','+SUM(1)','-SUM(1)','@SUM(1)'])('CSV odmítá vzorec v kontaktu %s',v=>expect(previewEmployerImport(EMPLOYER_CSV_TEMPLATE+`Firma;;;Pracoviště;;hotelnictvi;${v};;;`,['hotelnictvi'])[0].errors.length).toBeGreaterThan(0));
 it('linky vytváří jen pro validní kontakty',()=>{expect(contactLinks({phone:'+420777123456',email:'test@example.test'}).tel).toBe('tel:+420777123456');expect(contactLinks({phone:'javascript:foo',email:'bad'})).toEqual({tel:null,mailto:null});});
});