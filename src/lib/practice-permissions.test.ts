import { describe, it, expect } from "vitest";
import { practiceAssignmentFields, PRACTICE_FIELDS, emptyPracticeAccess, parsePracticeAccess, practiceRights, activePracticeClasses, showPracticeDiary, moduleStatus, dateRangeValid, periodActive, pragueDateTime, pragueInputToIso } from "./practice-permissions";

describe("Digitální deník – pravidla první fáze", () => {
  it("povoluje přesně šest schválených oborů", () => {
    expect(PRACTICE_FIELDS.map(f => f.value)).toEqual(["hotelnictvi", "kombinovane_lyceum", "vyrobce_potravin", "kuchar_cisnik", "podnikani", "ekonomika"]);
  });
  it("třídní má pouze docházku, ne zaměstnavatelské hodnocení", () => {
    const a = { ...emptyPracticeAccess(), attendance_class_ids: ["A"] };
    expect(practiceRights(a, "A")).toEqual({ manage: false, attendance: true, employerEvaluation: false });
  });
  it("práva vedoucího a třídního se sčítají", () => {
    const a = { ...emptyPracticeAccess(), attendance_class_ids: ["A"], managed_class_ids: ["B", "A"] };
    expect(practiceRights(a, "A")).toEqual({ manage: true, attendance: true, employerEvaluation: true });
    expect(practiceRights(a, "B").attendance).toBe(true);
  });
  it("cizí třída nezíská práva ani z vedoucího oboru", () => {
    const a = parsePracticeAccess({ ...emptyPracticeAccess(), managed_class_ids: ["A"], lead_field_keys: [{ school_id: "school-A", field_key: "hotelnictvi" }] });
    expect(practiceRights(a, "B")).toEqual({ manage: false, attendance: false, employerEvaluation: false });
  });
  it("neplatná odpověď serveru se odmítne", () => {
    expect(() => parsePracticeAccess({ managed_class_ids: ["A"] })).toThrow();
    expect(() => parsePracticeAccess({ ...emptyPracticeAccess(), lead_field_keys: [{ school_id: "S", field_key: "sladek" }] })).toThrow();
  });
  it("demo s prázdným RPC nemá dlaždici ani při existujícím období", () => {
    expect(showPracticeDiary("teacher", emptyPracticeAccess(), [{ class_id: "A", valid_from: "2026-12-01", valid_to: null }], "2026-12-04")).toBe(false);
  });
  it.each(["user", "rodic"])("role %s nemá dlaždici ani s oprávněními", role => {
    const a = { ...emptyPracticeAccess(), managed_class_ids: ["A"] };
    expect(showPracticeDiary(role, a, [{ class_id: "A", valid_from: "2026-12-01", valid_to: null }], "2026-12-04")).toBe(false);
  });
  it("učitel s aktivním obdobím má dlaždici; bez období ne", () => {
    const a = { ...emptyPracticeAccess(), attendance_class_ids: ["A"] };
    expect(showPracticeDiary("teacher", a, [], "2026-12-04")).toBe(false);
    expect(showPracticeDiary("teacher", a, [{ class_id: "A", valid_from: "2026-12-04", valid_to: "2026-12-04" }], "2026-12-04")).toBe(true);
  });
  it("Vedoucí OV má vstup i před nastavením období", () => {
    const a = parsePracticeAccess({ ...emptyPracticeAccess(), lead_field_keys: [{ school_id: "S", field_key: "kuchar_cisnik" }] });
    expect(showPracticeDiary("teacher", a, [], "2026-12-06")).toBe(true);
  });
  it("OV a třídní se sloučí do jediného oprávnění ke vstupu", () => {
    const a = parsePracticeAccess({ ...emptyPracticeAccess(), attendance_class_ids: ["A"], lead_field_keys: [{ school_id: "S", field_key: "kuchar_cisnik" }] });
    expect(showPracticeDiary("teacher", a, [], "2026-12-06")).toBe(true);
    expect(practiceRights(a, "A").employerEvaluation).toBe(false);
  });
  it.each(["teacher", "school_admin", "admin"])("%s s právy vedení má vstup bez období", role => {
    expect(showPracticeDiary(role, { ...emptyPracticeAccess(), leadership_school_ids: ["S"] }, [], "2026-12-06")).toBe(true);
  });
  it("učitel bez práv nemá vstup ani při aktivní praxi cizí třídy", () => {
    expect(showPracticeDiary("teacher", emptyPracticeAccess(), [{ class_id: "A", valid_from: "2026-11-30", valid_to: "2027-08-31" }], "2026-12-06")).toBe(false);
  });
  it("cizí a budoucí období neaktivují dlaždici", () => {
    const a = { ...emptyPracticeAccess(), managed_class_ids: ["A"] };
    expect(activePracticeClasses(a, [{ class_id: "B", valid_from: "2026-12-01", valid_to: null }, { class_id: "A", valid_from: "2026-12-05", valid_to: null }], "2026-12-04")).toEqual([]);
  });
  it("rozsah období zahrnuje oba krajní dny", () => {
    const p = { class_id: "A", valid_from: "2026-12-01", valid_to: "2026-12-04" };
    expect(periodActive(p, "2026-12-01")).toBe(true);
    expect(periodActive(p, "2026-12-04")).toBe(true);
    expect(periodActive(p, "2026-12-05")).toBe(false);
  });
  it("odmítá obrácená i neexistující data", () => {
    expect(dateRangeValid("2026-12-04", "2026-12-03")).toBe(false);
    expect(dateRangeValid("2026-02-30", null)).toBe(false);
    expect(dateRangeValid("2028-02-29", null)).toBe(true);
  });
  const m = { enabled: true, active_from: "2026-12-04T09:00:00Z", active_to: "2026-12-04T10:00:00Z" };
  it("vypnutý modul není aktivní", () => expect(moduleStatus({ ...m, enabled: false }, Date.parse("2026-12-04T09:30:00Z"))).toBe("disabled"));
  it("před začátkem je naplánován", () => expect(moduleStatus(m, Date.parse("2026-12-04T08:59:59Z"))).toBe("scheduled"));
  it("začátek je včetně, konec výlučně", () => {
    expect(moduleStatus(m, Date.parse(m.active_from))).toBe("active");
    expect(moduleStatus(m, Date.parse(m.active_to))).toBe("expired");
  });
  it("modul bez časovače je aktivní", () => expect(moduleStatus({ enabled: true, active_from: null, active_to: null })).toBe("active"));
  it("zimní pražský čas nezávisí na zařízení", () => {
    expect(pragueInputToIso("2026-12-04T10:00")).toBe("2026-12-04T09:00:00.000Z");
    expect(pragueDateTime("2026-12-03T23:30:00Z")).toBe("2026-12-04T00:30");
  });
  it("letní pražský čas má posun dvě hodiny", () => expect(pragueInputToIso("2026-07-01T10:00")).toBe("2026-07-01T08:00:00.000Z"));
  it("neexistující čas při přechodu na letní čas se odmítne", () => expect(() => pragueInputToIso("2026-03-29T02:30")).toThrow());
  it("hranice letního času odpovídají konkrétním okamžikům", () => { expect(pragueInputToIso("2026-03-29T01:59")).toBe("2026-03-29T00:59:00.000Z"); expect(pragueInputToIso("2026-03-29T03:00")).toBe("2026-03-29T01:00:00.000Z"); });
  it("opakovaná podzimní hodina se převádí deterministicky", () => { const instant=pragueInputToIso("2026-10-25T02:30");expect(instant).toBe("2026-10-25T01:30:00.000Z");expect(pragueDateTime("2026-10-25T00:30:00Z")).toBe("2026-10-25T02:30"); });
});
describe("práva přiřazování oboru a pracoviště", () => {
  it("třídní nepřiřazuje ani při přítomnosti managed_class_ids", () => {
    expect(practiceAssignmentFields({ ...emptyPracticeAccess(), attendance_class_ids: ["C"], managed_class_ids: ["C"] }, "S", ["hotelnictvi"])).toEqual([]);
  });
  it("OV přiřazuje pouze vlastní obor ve vlastní škole", () => {
    const access = parsePracticeAccess({ ...emptyPracticeAccess(), lead_field_keys: [{ school_id: "S", field_key: "hotelnictvi" }] });
    expect(practiceAssignmentFields(access, "S", ["ekonomika", "hotelnictvi"])).toEqual(["hotelnictvi"]);
    expect(practiceAssignmentFields(access, "B", ["hotelnictvi"])).toEqual([]);
  });
  it("vedení a admin školy přiřazují všechny obory jen ve své škole", () => {
    const access = { ...emptyPracticeAccess(), leadership_school_ids: ["S"] };
    expect(practiceAssignmentFields(access, "S", ["hotelnictvi", "ekonomika"])).toEqual(["hotelnictvi", "ekonomika"]);
    expect(practiceAssignmentFields(access, "B", ["hotelnictvi"])).toEqual([]);
  });
  it("demo a neověřená práva nenabízejí přiřazování", () => {
    expect(practiceAssignmentFields(emptyPracticeAccess(), "S", ["hotelnictvi"])).toEqual([]);
    expect(practiceAssignmentFields(emptyPracticeAccess(), "", ["hotelnictvi"], true)).toEqual([]);
  });
});
