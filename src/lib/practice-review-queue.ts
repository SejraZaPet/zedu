export type PracticeQueueFilter = "all" | "pending" | "reviewed" | "checked" | "returned";
export type PracticeQueueState = "waiting" | "rated" | "checked" | "returned";
export function practiceQueueState(row: { returned?: boolean; checked?: boolean; reviewed: boolean }): PracticeQueueState {
  if (row.returned) return "returned";
  if (row.checked) return "checked";
  if (row.reviewed) return "rated";
  return "waiting";
}
export function filterPracticeQueue<T extends { returned?: boolean; checked?: boolean; reviewed: boolean }>(rows: readonly T[], filter: PracticeQueueFilter) {
  return rows.filter(row => filter === "all" || (filter === "pending" ? practiceQueueState(row) === "waiting" : filter === "reviewed" ? practiceQueueState(row) === "rated" : filter === "checked" ? practiceQueueState(row) === "checked" : practiceQueueState(row) === "returned"));
}
export const PRACTICE_QUEUE_STATE_LABELS: Record<PracticeQueueState, string> = { waiting: "Čeká na pracoviště", rated: "Hodnoceno, nezkontrolováno", checked: "Zkontrolováno školou", returned: "Vráceno k doplnění" };
export function practiceCheckCandidates<T extends { returned?: boolean; checked?: boolean; reviewed: boolean }>(rows: readonly T[]) {
  return rows.filter(row => practiceQueueState(row) === "rated");
}
export function validatePracticeCheckSelection(ids: readonly string[]) {
  if (!ids.length) throw new Error("Vyberte alespoň jeden týden.");
  if (ids.length > 200) throw new Error("Najednou lze označit nejvýše 200 týdnů.");
  if (new Set(ids).size !== ids.length) throw new Error("Výběr obsahuje duplicitní týdny.");
}
