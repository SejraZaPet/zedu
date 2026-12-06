import { supabase } from "@/integrations/supabase/client";
export function validateWeekReturnReason(reason: string) {
  const value = reason.trim();
  if (!value) throw new Error("Uveďte důvod vrácení.");
  if (value.length > 2000) throw new Error("Důvod vrácení může mít nejvýše 2 000 znaků.");
  return value;
}
export function practiceReviewInvalidated(createdAt: string, returnedAt?: string | null) {
  return !!returnedAt && Date.parse(createdAt) <= Date.parse(returnedAt);
}
export async function returnPracticeWeek(weekId: string, reason: string) {
  const value = validateWeekReturnReason(reason);
  const result = await supabase.rpc("practice_school_return_week", { p_week: weekId, p_reason: value });
  if (result.error) throw new Error(result.error.code === "42501" ? "Týden smí vrátit pouze Vedoucí OV oboru nebo vedení školy." : result.error.message || "Týden se nepodařilo vrátit. Obnovte přehled a zkuste to znovu.");
}
