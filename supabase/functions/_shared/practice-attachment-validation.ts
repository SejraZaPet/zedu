/** First gate only: decoding/sanitizing and authorization must precede storage. */
export const PRACTICE_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
export const PRACTICE_ATTACHMENT_MAX_COUNT = 6;
export type PracticeAttachmentMime = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
const starts = (b: Uint8Array, signature: number[]) => signature.every((v, i) => b[i] === v);
export function validatePracticeAttachment(bytes: Uint8Array, declaredMime: string, existingCount: number): PracticeAttachmentMime {
  if (!Number.isInteger(existingCount) || existingCount < 0 || existingCount >= PRACTICE_ATTACHMENT_MAX_COUNT) throw new Error('K zápisu lze přiložit nejvýše 6 souborů.');
  if (!bytes.length || bytes.length > PRACTICE_ATTACHMENT_MAX_BYTES) throw new Error('Soubor musí mít nejvýše 10 MiB a nesmí být prázdný.');
  let detected: PracticeAttachmentMime | undefined;
  if (bytes.length >= 4 && starts(bytes, [255, 216, 255])) detected = 'image/jpeg';
  else if (bytes.length >= 24 && starts(bytes, [137, 80, 78, 71, 13, 10, 26, 10])) detected = 'image/png';
  else if (bytes.length >= 20 && starts(bytes, [82, 73, 70, 70]) && starts(bytes.subarray(8), [87, 69, 66, 80])) detected = 'image/webp';
  else if (bytes.length >= 8 && starts(bytes, [37, 80, 68, 70, 45])) detected = 'application/pdf';
  if (!detected || detected !== declaredMime) throw new Error('Obsah souboru neodpovídá povolenému typu JPEG, PNG, WebP nebo PDF.');
  return detected;
}
