import { assertEquals, assertRejects } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { ImageMagick, MagickColors, MagickFormat } from 'npm:@imagemagick/magick-wasm@0.0.46';
import { PDFDocument, PDFName } from 'npm:pdf-lib@1.17.1';
import { sanitizePracticeAttachment } from './practice-attachment-sanitize.ts';

Deno.test('PDF validation, 6 attachments and 10 MiB enforced', async () => {
  const doc = await PDFDocument.create(); doc.addPage(); const bytes = await doc.save();
  const result = await sanitizePracticeAttachment(bytes, 'application/pdf', 5);
  assertEquals((await PDFDocument.load(result.bytes)).getPageCount(), 1);
  await assertRejects(() => sanitizePracticeAttachment(bytes, 'application/pdf', 6));
  await assertRejects(() => sanitizePracticeAttachment(new Uint8Array(10 * 1024 * 1024 + 1), 'application/pdf', 0));
  await assertRejects(() => sanitizePracticeAttachment(bytes, 'image/jpeg', 0));
});
Deno.test('active PDF rejected, not silently stored', async () => {
  const doc = await PDFDocument.create(); doc.addPage();
  doc.catalog.set(PDFName.of('OpenAction'), doc.context.obj({ S: 'JavaScript', JS: 'alert(1)' }));
  const bytes = await doc.save();
  await assertRejects(() => sanitizePracticeAttachment(bytes, 'application/pdf', 0));
});
Deno.test('photo re-encoding strips metadata', async () => {
  // Initialize with a malformed JPEG; then create a real image using the same engine.
  await assertRejects(() => sanitizePracticeAttachment(new Uint8Array([255,216,255,0]), 'image/jpeg', 0));
  const original = ImageMagick.read(MagickColors.Red, 32, 16, image => {
    image.setAttribute('comment', 'PRIVATE GPS NOTE');
    return image.write(MagickFormat.Jpeg, data => new Uint8Array(data));
  });
  const result = await sanitizePracticeAttachment(original, 'image/jpeg', 0);
  ImageMagick.read(result.bytes, image => {
    assertEquals(image.width, 32); assertEquals(image.height, 16);
    assertEquals(image.comment ?? '', '');
    assertEquals(image.profileNames.length, 0);
  });
});
Deno.test("GPS/EXIF removed while orientation is preserved", async () => {
  const bytes = Uint8Array.from(atob("/9j/4AAQSkZJRgABAQAAAQABAAD/4QCURXhpZgAATU0AKgAAAAgAAgESAAMAAAABAAYAAIglAAQAAAABAAAAJgAAAAAABAABAAIAAAACTgAAAAACAAUAAAADAAAAXAADAAIAAAACRQAAAAAEAAUAAAADAAAAdAAAAAAAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAH/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAQACADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDMooorhPkwooooA//Z"), c => c.charCodeAt(0));
  const result = await sanitizePracticeAttachment(bytes, "image/jpeg", 0);
  ImageMagick.read(result.bytes, image => {
    assertEquals(image.width, 16); assertEquals(image.height, 32);
    assertEquals(image.profileNames.length, 0);
  });
});
