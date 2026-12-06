import { supabase } from "@/integrations/supabase/client";

// On by default (the server function deploys with the app); VITE_PRACTICE_FILES_READY="false" is an emergency off switch.
export const practiceAttachmentsAvailable = import.meta.env.VITE_PRACTICE_FILES_READY !== "false";
const attachmentTypes = ["image/jpeg", "image/png", "image/webp"];
export const PRACTICE_PHOTO_LIMIT = 3;

export function validatePracticeAttachmentBatch(files: readonly File[], existingCount: number, maximum = PRACTICE_PHOTO_LIMIT) {
  if (files.length + existingCount > maximum) throw new Error(`K zápisu lze přiložit nejvýše ${maximum} fotky.`);
  for (const file of files) {
    if (!attachmentTypes.includes(file.type) || file.size === 0 || file.size > 10 * 1024 * 1024) throw new Error("Vyber fotku JPEG, PNG nebo WebP do 10 MiB.");
  }
}

export async function deletePracticeAttachment(attachmentId: string) {
  const result = await supabase.functions.invoke("practice-diary-files", { body: { action: "delete", attachmentId } });
  if (result.error || !result.data?.deleted) throw new Error("Fotku nelze odebrat. Týden může být odeslaný nebo zamčený.");
}

export async function uploadPracticeAttachments(entryId: string, files: readonly File[], options: { available?: boolean; existingCount?: number; onUploaded?: (file: File) => void } = {}) {
  const available = options.available ?? practiceAttachmentsAvailable;
  if (!available || !files.length) return;
  validatePracticeAttachmentBatch(files, options.existingCount ?? 0);
  for (const file of files) {
    const body = new FormData(); body.set("entryId", entryId); body.set("file", file);
    const result = await supabase.functions.invoke("practice-diary-files", { body });
    if (result.error || !result.data?.id) throw new Error("Přílohu nelze uložit. Obnov přehled a ověř, že týden není zamčený.");
    options.onUploaded?.(file);
  }
}
