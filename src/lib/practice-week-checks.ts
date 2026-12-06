import { supabase } from "@/integrations/supabase/client";
import { validatePracticeCheckSelection } from "./practice-review-queue";
export async function setPracticeWeekChecks(ids: readonly string[], checked: boolean) {
  validatePracticeCheckSelection(ids);
  const result = await supabase.rpc("practice_week_checks_set", { p_week_ids: [...ids], p_checked: checked });
  if (result.error) throw new Error(result.error.code === "42501" ? "Kontrolovat smí pouze Vedoucí OV svého oboru nebo vedení školy." : "Kontrolu týdnů se nepodařilo uložit. Obnovte přehled a zkuste to znovu.");
  return result.data ?? [];
}
