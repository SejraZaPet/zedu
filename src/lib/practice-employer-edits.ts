/** One workplace correction of a diary day (time or absence) made before the week was confirmed. */
export type EmployerEdit = { entry_id?: string; old_time_from: string; old_time_to: string; old_absent: boolean; new_time_from: string; new_time_to: string; new_absent: boolean; responsible_name: string; note: string | null; created_at: string };

const hm = (t: string) => t.slice(0, 5);
export const employerEditValue = (absent: boolean, from: string, to: string) => absent ? "nepřítomen" : `${hm(from)}–${hm(to)}`;
/** Plain text for screens and PDF: "Upraveno pracovištěm: původně 7:00–14:30 → 7:00–14:00 (Jana Nová, 3. 12. 2026; poznámka)". */
export function employerEditText(e: EmployerEdit): string {
  const when = new Date(e.created_at).toLocaleDateString("cs-CZ", { timeZone: "Europe/Prague" });
  const extra = [e.responsible_name, when, e.note?.trim()].filter(Boolean).join(", ");
  return `Upraveno pracovištěm: původně ${employerEditValue(e.old_absent, e.old_time_from, e.old_time_to)} → ${employerEditValue(e.new_absent, e.new_time_from, e.new_time_to)} (${extra})`;
}

