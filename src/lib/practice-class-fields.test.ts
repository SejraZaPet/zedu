import { describe, it, expect } from "vitest";
import { classFieldDiff, fieldRemovalBlocker, groupClassFields } from "./practice-class-fields";
import { workplaceAssignable } from "./practice-employers";

describe("více oborů u třídy", () => {
  it("diff přidá i odebere jen změněné obory", () => {
    expect(classFieldDiff(["hotelnictvi"], ["hotelnictvi", "ekonomika"])).toEqual({ add: ["ekonomika"], remove: [] });
    expect(classFieldDiff(["hotelnictvi", "ekonomika"], ["ekonomika"])).toEqual({ add: [], remove: ["hotelnictvi"] });
    expect(classFieldDiff(["hotelnictvi"], ["hotelnictvi", "hotelnictvi", "sladek"])).toEqual({ add: [], remove: [] });
  });
  it("seskupení vrací všechny obory třídy bez duplicit", () => {
    expect(groupClassFields([{ class_id: "A", field_key: "hotelnictvi" }, { class_id: "A", field_key: "ekonomika" }, { class_id: "A", field_key: "ekonomika" }])).toEqual({ A: ["hotelnictvi", "ekonomika"] });
  });
  it("obor s přiřazeným pracovištěm nelze odebrat", () => {
    expect(fieldRemovalBlocker("ekonomika", ["hotelnictvi"], { classDataCount: 1, placementWorkplaceFields: [["ekonomika"]] })).toMatch(/přiřazení/);
  });
  it("poslední obor nelze odebrat, má-li třída navázaná data", () => {
    expect(fieldRemovalBlocker("ekonomika", [], { classDataCount: 2, placementWorkplaceFields: [] })).toMatch(/aspoň jeden/);
    expect(fieldRemovalBlocker("ekonomika", [], { classDataCount: 0, placementWorkplaceFields: [] })).toBeNull();
    expect(fieldRemovalBlocker("ekonomika", ["hotelnictvi"], { classDataCount: 5, placementWorkplaceFields: [["hotelnictvi"]] })).toBeNull();
  });
  it("pracoviště lze přiřadit, sdílí-li kterýkoli obor třídy", () => {
    const site = { company_id: "c", field_keys: ["ekonomika"], archived_at: null };
    const cs = [{ id: "c", archived_at: null }];
    expect(workplaceAssignable(site, cs, ["hotelnictvi", "ekonomika"])).toBe(true);
    expect(workplaceAssignable(site, cs, ["hotelnictvi"])).toBe(false);
  });
});
