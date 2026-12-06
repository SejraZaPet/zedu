// @vitest-environment node
import { describe, expect, it } from "vitest";
import { sortAndFilterClassStudents } from "./class-member-students";
import { fetchAllPages } from "./teacher-source-lessons";

const students = [
  { id: "1", first_name: "Testovací", last_name: "žák", email: "test@example.cz" },
  { id: "2", first_name: "Jan", last_name: "Novák", email: "jan@example.cz" },
  { id: "3", first_name: "Anna", last_name: "Čapková", email: "anna@example.cz" },
  { id: "4", first_name: "Petr", last_name: "Chalupa", email: "petr@example.cz" },
];

describe("žáci v dialogu třídy", () => {
  it("řadí česky podle příjmení bez rozdílu velikosti písmen", () => {
    expect(sortAndFilterClassStudents(students, "").map((student) => student.id)).toEqual(["3", "4", "2", "1"]);
  });

  it("najde příjmení bez diakritiky i v zobrazeném pořadí Příjmení Jméno", () => {
    expect(sortAndFilterClassStudents(students, "zak testovaci").map((student) => student.id)).toEqual(["1"]);
    expect(sortAndFilterClassStudents(students, "capkova").map((student) => student.id)).toEqual(["3"]);
  });

  it("načte všechny stránky kandidátů, ne jen prvních 1000", async () => {
    const ranges: Array<[number, number]> = [];
    const rows = await fetchAllPages<{ id: number }>(async (from, to) => {
      ranges.push([from, to]);
      const size = from === 0 ? 1000 : 1;
      return { data: Array.from({ length: size }, (_, index) => ({ id: from + index })), error: null };
    });
    expect(ranges).toEqual([[0, 999], [1000, 1999]]);
    expect(rows).toHaveLength(1001);
    expect(rows.at(-1)?.id).toBe(1000);
  });
});
