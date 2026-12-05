// @vitest-environment node
import { describe, it, expect } from "vitest";
import { effectiveStudentField, filterStudents, selectAllState, toggleAll, overwrittenCount } from "./student-practice-fields";
const rows = [{ id: "a", name: "Šárka Nová" }, { id: "b", name: "Petr Malý" }];
describe("obor žáka ve třídě", () => {
  it("třída s jedním oborem přiřazuje automaticky", () => expect(effectiveStudentField(["kuchar_cisnik"], undefined)).toBe("kuchar_cisnik"));
  it("víceoborová třída bez přiřazení = nepřiřazený", () => expect(effectiveStudentField(["a", "b"], undefined)).toBeNull());
  it("explicitní přiřazení má přednost", () => expect(effectiveStudentField(["a", "b"], "b")).toBe("b"));
  it("filtr nepřiřazení a podle oboru", () => {
    expect(filterStudents(rows, ["x", "y"], { a: "x" }, "unassigned", "").map(r => r.id)).toEqual(["b"]);
    expect(filterStudents(rows, ["x", "y"], { a: "x" }, "x", "").map(r => r.id)).toEqual(["a"]);
    expect(filterStudents(rows, ["x", "y"], {}, "all", "sarka").map(r => r.id)).toEqual(["a"]);
  });
  it("vybrat vše a mezistav", () => {
    expect(selectAllState(["a", "b"], new Set(["a"]))).toBe("indeterminate");
    expect([...toggleAll(["a", "b"], new Set(["a"]))].sort()).toEqual(["a", "b"]);
    expect(toggleAll(["a", "b"], new Set(["a", "b"])).size).toBe(0);
  });
  it("počet přepsaných oborů", () => expect(overwrittenCount(["a", "b"], { a: "x" }, "y")).toBe(1));
});
