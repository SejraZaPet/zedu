// Effective field of a student inside a class: explicit assignment, else the class's only field.
// Mirrors SQL practice_student_field(); keep both in sync.
export function effectiveStudentField(classFields: string[], assigned: string | undefined | null): string | null {
  if (assigned && classFields.includes(assigned)) return assigned;
  return classFields.length === 1 ? classFields[0] : null;
}
export type FieldFilter = "all" | "unassigned" | string;
export function filterStudents<T extends { id: string; name: string }>(rows: T[], classFields: string[], assigned: Record<string, string>, filter: FieldFilter, search: string): T[] {
  const q = search.trim().toLocaleLowerCase("cs").normalize("NFD").replace(/\p{Diacritic}/gu, "");
  return rows.filter(r => {
    const f = effectiveStudentField(classFields, assigned[r.id]);
    if (filter === "unassigned" && f) return false;
    if (filter !== "all" && filter !== "unassigned" && f !== filter) return false;
    return !q || r.name.toLocaleLowerCase("cs").normalize("NFD").replace(/\p{Diacritic}/gu, "").includes(q);
  });
}
/** Select-all state over visible rows: true, false or "indeterminate". */
export function selectAllState(visibleIds: string[], selected: Set<string>): boolean | "indeterminate" {
  const n = visibleIds.filter(id => selected.has(id)).length;
  return n === 0 ? false : n === visibleIds.length ? true : "indeterminate";
}
export function toggleAll(visibleIds: string[], selected: Set<string>): Set<string> {
  const next = new Set(selected);
  if (selectAllState(visibleIds, selected) === true) visibleIds.forEach(id => next.delete(id)); else visibleIds.forEach(id => next.add(id));
  return next;
}
/** Students whose current explicit field would be overwritten by the bulk assignment. */
export function overwrittenCount(ids: string[], assigned: Record<string, string>, field: string): number {
  return ids.filter(id => assigned[id] && assigned[id] !== field).length;
}
