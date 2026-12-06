import { describe, expect, it } from "vitest";
import { emptyPracticeAccess } from "./practice-permissions";
import { canManagePracticeEmployers, pendingPracticeCounts, practiceTeacherDefaultTab, practiceTeacherTabs, summarizeLimitedPractice } from "./practice-teacher";

describe("učitelský deník podle práv", () => {
  it("jen OV má kontrolu a nastavení, nikoli docházkovou záložku", () => expect(practiceTeacherTabs({ ...emptyPracticeAccess(), managed_class_ids: ["A"], attendance_class_ids: ["A"] }, "A", [])).toEqual({ diary: true, attendance: false, settings: true }));
  it("třídní má omezený deník a docházku, ale ne nastavení ani správu zaměstnavatelů", () => {
    const access = { ...emptyPracticeAccess(), attendance_class_ids: ["A"] };
    expect(practiceTeacherTabs(access, "A", ["A"])).toEqual({ diary: true, attendance: true, settings: false });
    expect(practiceTeacherDefaultTab(access, "A", ["A"])).toBe("attendance");
    expect(canManagePracticeEmployers("teacher", access)).toBe(false);
  });
  it("OV+třídní má kontrolu, docházku i nastavení a začíná kontrolou", () => {
    const access = { ...emptyPracticeAccess(), managed_class_ids: ["A"] };
    expect(practiceTeacherTabs(access, "A", ["A"])).toEqual({ diary: true, attendance: true, settings: true });
    expect(practiceTeacherDefaultTab(access, "A", ["A"])).toBe("diary");
  });
  it("jen OV začíná kontrolou", () => expect(practiceTeacherDefaultTab({ ...emptyPracticeAccess(), managed_class_ids: ["A"] }, "A", [])).toBe("diary"));
  it("bez práv není žádná záložka", () => expect(practiceTeacherTabs(emptyPracticeAccess(), "A", [])).toEqual({ diary: false, attendance: false, settings: false }));
  it("rodič ani žák nemá zaměstnavatelskou dlaždici", () => { const access = { ...emptyPracticeAccess(), leadership_school_ids: ["S"] }; expect(canManagePracticeEmployers("rodic", access)).toBe(false); expect(canManagePracticeEmployers("user", access)).toBe(false); });
  it("OV a vedení mohou do zaměstnavatelů", () => { expect(canManagePracticeEmployers("teacher", { ...emptyPracticeAccess(), lead_field_keys: [{ school_id: "S", field_key: "ekonomika" }] })).toBe(true); expect(canManagePracticeEmployers("school_admin", { ...emptyPracticeAccess(), leadership_school_ids: ["S"] })).toBe(true); });
  it("počítadlo zahrnuje jen čekající týdny dané třídy", () => expect(pendingPracticeCounts([{ class_id: "A", reviewed: false }, { class_id: "A", reviewed: true }, { class_id: "B", reviewed: false }])).toEqual({ A: 1, B: 1 }));
  it("omezený deník sčítá jen potvrzené hodiny a zachová stav týdne", () => { const rows = summarizeLimitedPractice([{ student_id: "S", work_date: "2026-12-01", hours: 6, status: "submitted", confirmation_state: "confirmed" }, { student_id: "S", work_date: "2026-12-02", hours: 7, status: "submitted", confirmation_state: "confirmed" }, { student_id: "S", work_date: "2026-12-03", hours: 9, status: "submitted", confirmation_state: "pending" }]); expect(rows[0].hours).toBe(13); expect([...rows[0].weeks]).toEqual([["2026-11-30", "submitted"]]); expect(Object.keys(rows[0])).toEqual(["student_id", "hours", "absences", "weeks"]); });
  it("omezený deník oddělí potvrzenou nepřítomnost od hodin a čekající dny nepočítá", () => { const rows = summarizeLimitedPractice([{ student_id: "S", work_date: "2026-12-01", hours: 6, status: "submitted", confirmation_state: "confirmed" }, { student_id: "S", work_date: "2026-12-02", hours: 0, status: "submitted", absent: true, confirmation_state: "confirmed" }, { student_id: "S", work_date: "2026-12-03", hours: 0, status: "submitted", absent: true, confirmation_state: "pending" }]); expect(rows[0]).toMatchObject({ hours: 6, absences: 1 }); });
});
