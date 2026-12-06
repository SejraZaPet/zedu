// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { filterSchoolPreviewRows, filterSchoolPreviewRpc, installSchoolPreviewGuard, schoolPreviewFilter, type SchoolPreviewScope } from "./school-preview-scope";

const zatec = "17840203-9bd6-47fc-97c3-726c4da82667";
const scope: SchoolPreviewScope = { schoolId: zatec, classIds: ["zatec-class"], profileIds: ["zatec-student"], weekIds: ["zatec-week"], entryIds: ["zatec-entry"] };
const classes = [
  { id: "zatec-class", name: "Č1.A", school_id: zatec },
  { id: "6d02aebd-73ba-4c3b-8b4d-f5f8ff5b7531", name: "C3A/OV2", school: "SŠ Brno, Charbulova", school_id: null },
  { id: "foreign", name: "Cizí třída", school_id: "other-school" },
];

describe("centrální izolace náhledu admina školy Žatec", () => {
  it("nikdy nepustí Charbulova s NULL školou ani třídu jiné školy", () => {
    const filter = schoolPreviewFilter("classes", scope);
    expect(filter).toEqual({ column: "school_id", ids: [zatec] });
    expect(filterSchoolPreviewRows(classes, { column: "school_id", ids: [zatec] })).toEqual([classes[0]]);
  });
  it("bez přiřazené školy nepustí žádný školní řádek, ani NULL", () => {
    const empty = { ...scope, schoolId: null };
    expect(schoolPreviewFilter("classes", empty)?.ids).toEqual([]);
    expect(filterSchoolPreviewRows(classes, { column: "school_id", ids: [] })).toEqual([]);
  });
  it("chrání i detail cizí třídy a odmítne řádek bez diskriminátoru", () => {
    expect(filterSchoolPreviewRows(classes[1], { column: "school_id", ids: [zatec] })).toBeNull();
    expect(filterSchoolPreviewRows({ name: "Charbulova" }, { column: "school_id", ids: [zatec] })).toBeNull();
  });
  it.each(["practice_attendance", "profiles", "school_staff_roles", "practice_workplaces", "practice_diary_weeks", "practice_workplace_invitations", "practice_employer_contacts"])("omezuje %s na Žatec", table => {
    expect(schoolPreviewFilter(table, scope)).toEqual({ column: "school_id", ids: [zatec] });
  });
  it("nepřímé seznamy omezuje přes školní třídy, profily, týdny a dny", () => {
    expect(schoolPreviewFilter("class_members", scope)).toEqual({ column: "class_id", ids: ["zatec-class"] });
    expect(schoolPreviewFilter("user_roles", scope)).toEqual({ column: "user_id", ids: ["zatec-student"] });
    expect(schoolPreviewFilter("practice_week_reviews", scope)).toEqual({ column: "week_id", ids: ["zatec-week"] });
    expect(schoolPreviewFilter("practice_diary_attachments", scope)).toEqual({ column: "entry_id", ids: ["zatec-entry"] });
  });
  it("RPC oprávnění admina ořízne na třídy a obory Žatce", () => {
    expect(filterSchoolPreviewRpc("my_practice_access", {
      managed_class_ids: ["zatec-class", "foreign"], attendance_class_ids: ["foreign"], student_class_ids: [],
      leadership_school_ids: [zatec, "other-school"], lead_field_keys: [{ school_id: zatec, field_key: "kuchar_cisnik" }, { school_id: "other-school", field_key: "ekonomika" }],
    }, scope)).toEqual({ managed_class_ids: ["zatec-class"], attendance_class_ids: [], student_class_ids: [], leadership_school_ids: [zatec], lead_field_keys: [{ school_id: zatec, field_key: "kuchar_cisnik" }] });
  });
  it("zaměstnavatele a školní adresář omezí na stejnou školu", () => {
    expect(filterSchoolPreviewRpc("my_practice_employer_schools", [{ school_id: zatec }, { school_id: null }, { school_id: "other-school" }], scope)).toEqual([{ school_id: zatec }]);
    expect(filterSchoolPreviewRpc("school_directory", [{ id: "zatec-student" }, { id: "foreign" }], scope)).toEqual([{ id: "zatec-student" }]);
  });
  it("docházka a jména žáků v RPC nepustí profily jiné školy", () => {
    expect(filterSchoolPreviewRpc("practice_rotation_roster", [{ student_id: "zatec-student" }, { student_id: "foreign" }], scope)).toEqual([{ student_id: "zatec-student" }]);
  });
  it("hromadné přiřazování v náhledu nepustí ani vnořené cizí seznamy", () => {
    expect(filterSchoolPreviewRpc("practice_workplace_student_data", {
      students: [{ class_id: "zatec-class", student_id: "zatec-student" }, { class_id: "foreign", student_id: "foreign" }],
      placements: [{ school_id: zatec, class_id: "zatec-class", student_id: "zatec-student" }, { school_id: "foreign", class_id: "foreign", student_id: "foreign" }],
      workplaces: [{ school_id: zatec }, { school_id: null }, { school_id: "foreign" }],
    }, scope)).toEqual({ students: [{ class_id: "zatec-class", student_id: "zatec-student" }], placements: [{ school_id: zatec, class_id: "zatec-class", student_id: "zatec-student" }], workplaces: [{ school_id: zatec }] });
  });
  it("adaptér přidá filtr do dotazu a znovu odstraní cizí odpověď; návrat obnoví běžného admina", async () => {
    const inFilter = vi.fn();
    const select = vi.fn();
    const originalFrom = vi.fn((_table: string) => {
      const query = { select: (columns: string) => { select(columns); return query; }, in: (column: string, ids: string[]) => { inFilter(column, ids); return query; }, then: (resolve: (v: unknown) => unknown, reject?: (v: unknown) => unknown) => Promise.resolve({ data: classes, error: null }).then(resolve, reject) };
      return query;
    });
    const client = { from: originalFrom, rpc: vi.fn() };
    const restore = installSchoolPreviewGuard(client, scope);
    const result = await client.from("classes").select("id,name");
    expect(inFilter).toHaveBeenCalledWith("school_id", [zatec]);
    expect(select).toHaveBeenCalledWith("id,name,school_id");
    expect(result).toEqual({ data: [classes[0]], error: null });
    restore();
    expect(client.from).toBe(originalFrom);
  });
  it("školní náhled zachová dostupnost ukončení a přesunu, ale ne cizí data ani neznámá metadata", () => {
    const result = filterSchoolPreviewRpc("practice_workplace_student_data", {
      capabilities: { end: true, move: true, foreign_students: ["foreign"] },
      students: [{ class_id: "zatec-class", student_id: "zatec-student" }, { class_id: "foreign", student_id: "foreign" }],
      placements: [{ school_id: zatec, class_id: "zatec-class", student_id: "zatec-student" }, { school_id: "other-school", class_id: "foreign", student_id: "foreign" }],
      workplaces: [{ school_id: zatec }, { school_id: "other-school" }],
      foreign_students: ["foreign"],
    }, scope);
    expect(result).toEqual({
      capabilities: { end: true, move: true },
      students: [{ class_id: "zatec-class", student_id: "zatec-student" }],
      placements: [{ school_id: zatec, class_id: "zatec-class", student_id: "zatec-student" }],
      workplaces: [{ school_id: zatec }],
    });
  });
  it("zachovává vypnuté akce a nezamění neplatné příznaky za true", () => {
    expect(filterSchoolPreviewRpc("practice_workplace_student_data", {
      capabilities: { end: false, move: "true" }, students: [], placements: [], workplaces: [],
    }, scope)).toMatchObject({ capabilities: { end: false, move: false } });
  });
  it("cizí školní nebo třídní RPC se ani neodešle", async () => {
    const rpc = vi.fn();
    const client = { from: vi.fn(), rpc };
    const restore = installSchoolPreviewGuard(client, scope);
    expect(await client.rpc("school_overview_stats", { _school_id: "other-school" })).toMatchObject({ error: { code: "SCHOOL_PREVIEW_SCOPE" } });
    expect(await client.rpc("practice_rotation_roster", { p_class: "foreign" })).toMatchObject({ error: { code: "SCHOOL_PREVIEW_SCOPE" } });
    expect(rpc).not.toHaveBeenCalled();
    restore();
  });
});