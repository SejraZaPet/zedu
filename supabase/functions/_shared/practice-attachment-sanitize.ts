import { ImageMagick, initializeImageMagick, MagickFormat, ResourceLimits } from 'npm:@imagemagick/magick-wasm@0.0.46';
import { PDFDict, PDFDocument, PDFName } from 'npm:pdf-lib@1.17.1';
import { validatePracticeAttachment, PRACTICE_ATTACHMENT_MAX_BYTES, type PracticeAttachmentMime } from './practice-attachment-validation.ts';

let initialized: Promise<void> | undefined;
async function imageEngine() {
  initialized ??= (async () => {
    const wasm = new URL(import.meta.resolve('npm:@imagemagick/magick-wasm@0.0.46/magick.wasm'));
    await initializeImageMagick(await Deno.readFile(wasm));
    ResourceLimits.memory = 128n * 1024n * 1024n;
    ResourceLimits.disk = 0n;
    ResourceLimits.width = 6000n;
    ResourceLimits.height = 6000n;
    ResourceLimits.listLength = 8n;
    ResourceLimits.time = 10n;
  })();
  return initialized;
}

/** Decode and re-encode photos: neither EXIF/GPS nor original file bytes are stored. */
export async function sanitizePracticeAttachment(bytes: Uint8Array, mime: string, count: number): Promise<{ bytes: Uint8Array; mime: PracticeAttachmentMime }> {
  const detected = validatePracticeAttachment(bytes, mime, count);
  let output: Uint8Array;
  if (detected === 'application/pdf') {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: false, updateMetadata: false });
    if (doc.getPageCount() < 1 || doc.getPageCount() > 100) throw new Error('PDF může mít 1 až 100 stran.');
    const forbidden = new Set(['JS', 'JavaScript', 'AA', 'OpenAction', 'Launch', 'SubmitForm', 'ImportData', 'EmbeddedFiles', 'EmbeddedFile', 'RichMedia', 'XFA', 'URI']);
    for (const [, object] of doc.context.enumerateIndirectObjects()) {
      if (!(object instanceof PDFDict)) continue;
      for (const [key, value] of object.entries()) {
        if (forbidden.has(key.decodeText()) || (value instanceof PDFName && forbidden.has(value.decodeText()))) throw new Error('PDF obsahuje nepovolené aktivní prvky.');
      }
    }
    doc.setAuthor(''); doc.setTitle(''); doc.setSubject(''); doc.setKeywords([]);
    output = await doc.save();
  } else {
    await imageEngine();
    const format = detected === 'image/jpeg' ? MagickFormat.Jpeg : detected === 'image/png' ? MagickFormat.Png : MagickFormat.WebP;
    output = ImageMagick.read(bytes, format, image => {
      if (image.width * image.height > 12000000) throw new Error('Fotografie může mít nejvýše 12 milionů pixelů.');
      image.autoOrient(); image.strip();
      return image.write(format, data => new Uint8Array(data));
    });
  }
  if (!output.length || output.length > PRACTICE_ATTACHMENT_MAX_BYTES) throw new Error('Upravený soubor překračuje 10 MiB.');
  return { bytes: output, mime: detected };
}