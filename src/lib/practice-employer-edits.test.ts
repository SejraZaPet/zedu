// @vitest-environment node
import { describe, it, expect } from "vitest";
import { employerEditText } from "./practice-employer-edits";
describe("úprava dne pracovištěm", () => {
  it("zachová původní hodnotu, osobu a poznámku", () => expect(employerEditText({ old_time_from: "07:00:00", old_time_to: "14:30:00", old_absent: false, new_time_from: "07:00:00", new_time_to: "14:00:00", new_absent: false, responsible_name: "Jana Nová", note: "odešel dřív", created_at: "2026-12-03T10:00:00Z" })).toBe("Upraveno pracovištěm: původně 07:00–14:30 → 07:00–14:00 (Jana Nová, 3. 12. 2026, odešel dřív)"));
  it("nepřítomnost bez poznámky", () => expect(employerEditText({ old_time_from: "07:00", old_time_to: "14:00", old_absent: false, new_time_from: "07:00", new_time_to: "07:00", new_absent: true, responsible_name: "Jana Nová", note: null, created_at: "2026-12-03T10:00:00Z" })).toContain("→ nepřítomen (Jana Nová, 3. 12. 2026)"));
});
