import { describe, it, expect } from 'vitest';
import { validatePracticeAttachment, PRACTICE_ATTACHMENT_MAX_BYTES } from '../../supabase/functions/_shared/practice-attachment-validation';
describe('server first gate for diary attachments', () => {
 it('accepts the three photo signatures', () => {
  for (const [mime, signature, size] of [['image/jpeg',[255,216,255],4],['image/png',[137,80,78,71,13,10,26,10],24],['image/webp',[82,73,70,70,0,0,0,0,87,69,66,80],20]] as const) {
   const b=new Uint8Array(size);b.set(signature);expect(validatePracticeAttachment(b,mime,2)).toBe(mime);
  }
 });
 it('rejects a fourth photo',()=>expect(()=>validatePracticeAttachment(new Uint8Array([255,216,255,0]),'image/jpeg',3)).toThrow('3 fotky'));
 it('rejects PDF',()=>{const b=new Uint8Array(8);b.set([37,80,68,70,45,49,46,55]);expect(()=>validatePracticeAttachment(b,'application/pdf',0)).toThrow();});
 it('rejects files over 10 MiB',()=>expect(()=>validatePracticeAttachment(new Uint8Array(PRACTICE_ATTACHMENT_MAX_BYTES+1),'image/png',0)).toThrow('10 MiB'));
 it('rejects an empty file',()=>expect(()=>validatePracticeAttachment(new Uint8Array(),'image/png',0)).toThrow());
 it('rejects disguised HTML and wrong MIME',()=>{expect(()=>validatePracticeAttachment(new TextEncoder().encode('<script>alert(1)</script>'),'image/jpeg',0)).toThrow();expect(()=>validatePracticeAttachment(new Uint8Array([255,216,255,0]),'application/pdf',0)).toThrow();});
 it('rejects invalid attachment counters',()=>{for(const n of [-1,0.5,NaN])expect(()=>validatePracticeAttachment(new Uint8Array([255,216,255,0]),'image/jpeg',n)).toThrow();});
});
