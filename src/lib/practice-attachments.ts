import { supabase } from "@/integrations/supabase/client";

// Rollout stays off until the protected server function has been deployed and verified.
export const practiceAttachmentsAvailable = import.meta.env.VITE_PRACTICE_FILES_READY === "true";
const attachmentTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export function validatePracticeAttachmentBatch(files: readonly File[], existingCount: number, maximum = 6) {
  if (files.length + existingCount > maximum) throw new Error(`K zápisu lze přiložit nejvýše ${maximum} souborů.`);
  for (const file of files) {
    if (!attachmentTypes.includes(file.type) || file.size === 0 || file.size > 10 * 1024 * 1024) throw new Error("Vyber JPEG, PNG, WebP nebo PDF do 10 MiB.");
  }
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
