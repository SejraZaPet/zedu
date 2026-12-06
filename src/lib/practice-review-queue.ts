export type PracticeQueueFilter = "all" | "pending" | "reviewed" | "checked";
export type PracticeQueueState = "waiting" | "rated" | "checked" | "returned";
export function practiceQueueState(row: { returned?: boolean; checked?: boolean; reviewed: boolean }): PracticeQueueState {
  if (row.returned) return "returned";
  if (row.checked) return "checked";
  if (row.reviewed) return "rated";
  return "waiting";
}
export function filterPracticeQueue<T extends { returned?: boolean; checked?: boolean; reviewed: boolean }>(rows: readonly T[], filter: PracticeQueueFilter) {
  return rows.filter(row => filter === "all" || (filter === "pending" ? practiceQueueState(row) === "waiting" : filter === "reviewed" ? practiceQueueState(row) === "rated" : practiceQueueState(row) === "checked"));
}
export const PRACTICE_QUEUE_STATE_LABELS: Record<PracticeQueueState, string> = { waiting: "Čeká na pracoviště", rated: "Hodnoceno, nezkontrolováno", checked: "Zkontrolováno školou", returned: "Vráceno k doplnění" };
