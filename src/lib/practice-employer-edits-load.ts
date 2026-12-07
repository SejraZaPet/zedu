import { supabase } from "@/integrations/supabase/client";
import type { EmployerEdit } from "./practice-employer-edits";

/** Reads edits for visible entries; RLS returns rows only to the student, OV, school leadership and admin (never homeroom-only or demo). */
export async function loadEmployerEdits(entryIds: string[]): Promise<Map<string, EmployerEdit[]>> {
  const map = new Map<string, EmployerEdit[]>();
  if (!entryIds.length) return map;
  const { data, error } = await supabase.from("practice_diary_entry_employer_edits")
    .select("entry_id,old_time_from,old_time_to,old_absent,new_time_from,new_time_to,new_absent,responsible_name,note,created_at")
    .in("entry_id", entryIds.slice(0, 500)).order("created_at");
  if (error) return map;
  for (const row of data ?? []) { const list = map.get(row.entry_id) ?? []; list.push(row); map.set(row.entry_id, list); }
  return map;
}
