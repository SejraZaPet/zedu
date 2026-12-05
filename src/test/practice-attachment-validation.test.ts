import { describe, it, expect } from 'vitest';
import { validatePracticeAttachment, PRACTICE_ATTACHMENT_MAX_BYTES } from '../../supabase/functions/_shared/practice-attachment-validation';
describe('server first gate for diary attachments', () => {
 it('accepts the four declared signatures', () => {
  for (const [mime, signature, size] of [['image/jpeg',[255,216,255],4],['image/png',[137,80,78,71,13,10,26,10],24],['image/webp',[82,73,70,70,0,0,0,0,87,69,66,80],20],['application/pdf',[37,80,68,70,45,49,46,55],8]] as const) {
   const b=new Uint8Array(size);b.set(signature);expect(validatePracticeAttachment(b,mime,5)).toBe(mime);
  }
 });
 it('rejects a seventh attachment',()=>expect(()=>validatePracticeAttachment(new Uint8Array([255,216,255,0]),'image/jpeg',6)).toThrow('6 souborů'));
 it('rejects files over 10 MiB',()=>expect(()=>validatePracticeAttachment(new Uint8Array(PRACTICE_ATTACHMENT_MAX_BYTES+1),'image/png',0)).toThrow('10 MiB'));
 it('rejects an empty file',()=>expect(()=>validatePracticeAttachment(new Uint8Array(),'image/png',0)).toThrow());
 it('rejects disguised HTML and wrong MIME',()=>{expect(()=>validatePracticeAttachment(new TextEncoder().encode('<script>alert(1)</script>'),'image/jpeg',0)).toThrow();expect(()=>validatePracticeAttachment(new Uint8Array([255,216,255,0]),'application/pdf',0)).toThrow();});
 it('rejects invalid attachment counters',()=>{for(const n of [-1,0.5,NaN])expect(()=>validatePracticeAttachment(new Uint8Array([255,216,255,0]),'image/jpeg',n)).toThrow();});
});
