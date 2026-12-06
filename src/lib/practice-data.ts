import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { dateRangeValid, parsePracticeAccess, practiceToday, type PracticeAccess } from "./practice-permissions";
export type PracticePeriodRow = Database["public"]["Tables"]["class_practice_periods"]["Row"];
export type PracticeRoleRow = Database["public"]["Tables"]["school_staff_roles"]["Row"];
export type PracticeModuleRow = Database["public"]["Tables"]["school_modules"]["Row"];
export const practiceError = (error: unknown) => error instanceof Error ? error.message : "Operace se nezdařila. Zkuste to znovu.";
export function practicePeriodSaveError(error: { code?: string; message?: string } | null): string {
  if (error?.code === "42501") return "Období nebylo uloženo. Pro tuto třídu nemáte oprávnění ke správě praxe. Obraťte se na administrátora školy.";
  if (error?.code === "23514") return "Období nebylo uloženo. Zkontrolujte začátek a konec praxe a délku poznámky.";
  if (error?.message?.includes("obor")) return "Období nebylo uloženo. Nejprve nastavte obor praxe u vybrané třídy.";
  if (error?.message?.includes("škol")) return "Období nebylo uloženo. Zkontrolujte školu vybrané třídy.";
  return "Uložení období se nepodařilo potvrdit. Obnovte přehled a zkontrolujte období, než jej přidáte znovu.";
}
export function assertPracticePeriodSaved(row: Pick<PracticePeriodRow, "id" | "class_id" | "school_id" | "valid_from" | "valid_to"> | null, expected: { class_id: string; school_id: string; valid_from: string; valid_to: string | null }) {
  if (!row?.id || row.class_id !== expected.class_id || row.school_id !== expected.school_id || row.valid_from !== expected.valid_from || row.valid_to !== expected.valid_to) throw new Error(practicePeriodSaveError(null));
}
export async function savePracticePeriod(input: { class_id: string; school_id: string; valid_from: string; valid_to: string | null; note: string | null; created_by: string }) {
  if (!dateRangeValid(input.valid_from, input.valid_to)) throw new Error("Zadejte platný začátek a konec nejdříve v den začátku.");
  const result = await supabase.from("class_practice_periods").insert(input).select("id,class_id,school_id,valid_from,valid_to").single();
  if (result.error) throw new Error(practicePeriodSaveError(result.error));
  assertPracticePeriodSaved(result.data, input);
  if (!result.data) return;
  const read = await supabase.from("class_practice_periods").select("id,class_id,school_id,valid_from,valid_to").eq("id", result.data.id).eq("class_id", input.class_id).eq("school_id", input.school_id).single();
  if (read.error) throw new Error(practicePeriodSaveError(read.error));
  assertPracticePeriodSaved(read.data, input);
}
export type PracticeQueueRow = Database["public"]["Functions"]["my_practice_review_queue"]["Returns"][number];
export async function loadPracticeReviewQueue(classIds: readonly string[]): Promise<PracticeQueueRow[]> {
  if (!classIds.length) return [];
  const today = practiceToday();
  const from = new Date(`${today}T12:00Z`); from.setUTCDate(from.getUTCDate() - 90);
  const rows: PracticeQueueRow[] = [];
  const allowed = new Set(classIds);
  for (let offset = 0; ; offset += 500) {
    const result = await supabase.rpc("my_practice_review_queue", { p_from: from.toISOString().slice(0, 10), p_to: today }).range(offset, offset + 499);
    if (result.error) throw new Error("Týdny ke kontrole se nepodařilo načíst.");
    rows.push(...(result.data ?? []).filter(row => allowed.has(row.class_id)));
    if ((result.data?.length ?? 0) < 500) return rows;
  }
}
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