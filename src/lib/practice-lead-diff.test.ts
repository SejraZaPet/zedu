import { expect, it } from "vitest";
import { leadDiff, leadFields } from "./practice-lead-diff";
const row = {
  id: "r",
  user_id: "u",
  role_kind: "practice_lead",
  field_key: "hotelnictvi",
  valid_from: "2026-12-01",
  valid_to: null,
};
it("přidá druhý obor a nevytváří duplicity", () =>
  expect(
    leadDiff(
      [row],
      "u",
      ["hotelnictvi", "ekonomika", "ekonomika"],
      "2026-12-05",
      "2026-12-05",
    ),
  ).toEqual({ add: ["ekonomika"], end: [] }));
it("odškrtnutí staršího přiřazení ukončí včera, nemaže", () =>
  expect(leadDiff([row], "u", [], "2026-12-05", "2026-12-05")).toEqual({
    add: [],
    end: [{ id: "r", field_key: "hotelnictvi", valid_to: "2026-12-04" }],
  }));
it("dnešní přiřazení končí dnes kvůli DB rozsahu", () =>
  expect(
    leadDiff(
      [{ ...row, valid_from: "2026-12-05" }],
      "u",
      [],
      "2026-12-05",
      "2026-12-05",
    ).end[0].valid_to,
  ).toBe("2026-12-05"));
it("nedotkne se jiného učitele ani historie", () =>
  expect(
    leadDiff(
      [
        { ...row, user_id: "other" },
        { ...row, valid_to: "2026-12-03" },
      ],
      "u",
      ["hotelnictvi"],
      "2026-12-05",
      "2026-12-05",
    ),
  ).toEqual({ add: ["hotelnictvi"], end: [] }));
it("konečné platné přiřazení nezduplikuje", () =>
  expect(
    leadDiff(
      [{ ...row, valid_to: "2026-12-30" }],
      "u",
      ["hotelnictvi"],
      "2026-12-05",
      "2026-12-05",
    ).add,
  ).toEqual([]));
it("odškrtnutí již ukončovaného řádku neohlásí falešný úspěch", () =>
  expect(() =>
    leadDiff(
      [{ ...row, valid_to: "2026-12-30" }],
      "u",
      [],
      "2026-12-05",
      "2026-12-05",
    ),
  ).toThrow("Obor již má stanovený konec"));
it("budoucí odebrání nelze antidatovat", () =>
  expect(() =>
    leadDiff(
      [{ ...row, valid_from: "2026-12-10" }],
      "u",
      [],
      "2026-12-05",
      "2026-12-05",
    ),
  ).toThrow());
it("přehled ukáže všechny aktuální obory bez duplicit", () =>
  expect(
    leadFields(
      [row, row, { ...row, id: "b", field_key: "ekonomika" }],
      "u",
      "2026-12-05",
    ),
  ).toEqual(["hotelnictvi", "ekonomika"]));
