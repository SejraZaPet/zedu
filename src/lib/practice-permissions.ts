/** Presentation mirror only. The RPC and database policies remain authoritative. */
export const PRACTICE_FIELDS = [
  { value: "hotelnictvi", label: "Hotelnictví" },
  { value: "kombinovane_lyceum", label: "Kombinované lyceum" },
  { value: "vyrobce_potravin", label: "Výrobce potravin" },
  { value: "kuchar_cisnik", label: "Kuchař - číšník" },
  { value: "podnikani", label: "Podnikání" },
  { value: "ekonomika", label: "Ekonomika" },
] as const;
export type PracticeField = typeof PRACTICE_FIELDS[number]["value"];
export interface PracticeAccess {
  managed_class_ids: string[];
  attendance_class_ids: string[];
  leadership_school_ids: string[];
  lead_field_keys: { school_id: string; field_key: PracticeField }[];
  student_class_ids: string[];
}
export interface PracticePeriod { class_id: string; valid_from: string; valid_to: string | null }
export const emptyPracticeAccess = (): PracticeAccess => ({ managed_class_ids: [], attendance_class_ids: [], leadership_school_ids: [], lead_field_keys: [], student_class_ids: [] });
/** Assignment controls never derive write access from attendance or class management. */
export function practiceAssignmentFields(access: PracticeAccess, schoolId: string, fields: string[], systemAdmin = false): string[] {
  if (!schoolId) return [];
  if (systemAdmin || access.leadership_school_ids.includes(schoolId)) return fields;
  return fields.filter(field => access.lead_field_keys.some(lead => lead.school_id === schoolId && lead.field_key === field));
}
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
export const isPracticeField = (v: unknown): v is PracticeField => PRACTICE_FIELDS.some(f => f.value === v);
export const practiceFieldLabel = (value: string) => PRACTICE_FIELDS.find(f => f.value === value)?.label ?? "Neznámý obor";

export function parsePracticeAccess(value: unknown): PracticeAccess {
  if (!record(value)) throw new Error("Nepodařilo se ověřit oprávnění k Digitálnímu deníku.");
  const ids = (key: string) => {
    const items = value[key];
    if (!Array.isArray(items) || !items.every(x => typeof x === "string" && x.length > 0)) throw new Error("Nepodařilo se ověřit oprávnění k Digitálnímu deníku.");
    return [...new Set(items as string[])];
  };
  const leads = value.lead_field_keys;
  if (!Array.isArray(leads) || !leads.every(x => record(x) && typeof x.school_id === "string" && x.school_id.length > 0 && isPracticeField(x.field_key))) throw new Error("Nepodařilo se ověřit oprávnění k Digitálnímu deníku.");
  return { managed_class_ids: ids("managed_class_ids"), attendance_class_ids: ids("attendance_class_ids"), leadership_school_ids: ids("leadership_school_ids"), student_class_ids: ids("student_class_ids"), lead_field_keys: leads as PracticeAccess["lead_field_keys"] };
}
export function practiceRights(access: PracticeAccess, classId: string) {
  const manage = access.managed_class_ids.includes(classId);
  return { manage, attendance: manage || access.attendance_class_ids.includes(classId), employerEvaluation: manage };
}
export function dateRangeValid(from: string, to: string | null) {
  const valid = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
  return valid(from) && (!to || (valid(to) && to >= from));
}
export function periodActive(period: PracticePeriod, day: string) {
  return dateRangeValid(period.valid_from, period.valid_to) && period.valid_from <= day && (!period.valid_to || day <= period.valid_to);
}
export function activePracticeClasses(access: PracticeAccess, periods: readonly PracticePeriod[], day: string) {
  return [...new Set(periods.filter(p => periodActive(p, day) && practiceRights(access, p.class_id).attendance).map(p => p.class_id))];
}
export function showPracticeDiary(role: string | null, access: PracticeAccess, periods: readonly PracticePeriod[], day: string) {
  if (role === "user" || role === "rodic") return false;
  return access.leadership_school_ids.length > 0 || access.lead_field_keys.length > 0 || activePracticeClasses(access, periods, day).length > 0;
}
export function moduleStatus(module: { enabled: boolean; active_from: string | null; active_to: string | null } | null, now = Date.now()): "disabled" | "scheduled" | "active" | "expired" {
  if (!module?.enabled) return "disabled";
  if (module.active_to && now >= Date.parse(module.active_to)) return "expired";
  if (module.active_from && now < Date.parse(module.active_from)) return "scheduled";
  return "active";
}
export const MODULE_STATUS_LABELS = { disabled: "Vypnuto", scheduled: "Naplánováno", active: "Aktivní", expired: "Vypršelo" };
export function pragueDateTime(instant: string | number = Date.now()) {
  const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(instant));
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
export const practiceToday = () => pragueDateTime().slice(0, 10);
/** Convert a Prague wall-clock input, independently of the device timezone. */
export function pragueInputToIso(input: string): string | null {
  if (!input) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input)) throw new Error("Zadejte platné datum a čas.");
  const target = Date.parse(`${input}:00Z`);
  if (!Number.isFinite(target)) throw new Error("Zadejte platné datum a čas.");
  let candidate = target;
  for (let i = 0; i < 3; i++) candidate += target - Date.parse(`${pragueDateTime(candidate)}:00Z`);
  if (pragueDateTime(candidate) !== input) throw new Error("Tento čas v Praze neexistuje kvůli změně času. Vyberte jiný čas.");
  return new Date(candidate).toISOString();
}