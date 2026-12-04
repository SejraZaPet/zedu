import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { parsePracticeAccess, type PracticeAccess } from "./practice-permissions";
export type PracticePeriodRow = Database["public"]["Tables"]["class_practice_periods"]["Row"];
export type PracticeRoleRow = Database["public"]["Tables"]["school_staff_roles"]["Row"];
export type PracticeModuleRow = Database["public"]["Tables"]["school_modules"]["Row"];
export const practiceError = (error: unknown) => error instanceof Error ? error.message : "Operace se nezdařila. Zkuste to znovu.";
export async function loadPracticeAccess(): Promise<{ access: PracticeAccess; periods: PracticePeriodRow[] }> {
  const { data, error } = await supabase.rpc("my_practice_access");
  if (error) throw new Error("Oprávnění k Digitálnímu deníku se nepodařilo načíst. Zkuste to znovu.");
  const access = parsePracticeAccess(data);
  const ids = [...new Set([...access.managed_class_ids, ...access.attendance_class_ids])];
  if (!ids.length) return { access, periods: [] };
  const result = await supabase.from("class_practice_periods").select("*").in("class_id", ids).order("valid_from", { ascending: false });
  if (result.error) throw new Error("Období praxe se nepodařilo načíst. Zkuste to znovu.");
  return { access, periods: result.data ?? [] };
}