// @vitest-environment node
import { describe, expect, it } from "vitest";
import { compareStudents, formatStudentName, normalizeStudentName, studentSortKey } from "./student-name";

const sorted = (students: Parameters<typeof compareStudents>[0][]) => [...students].sort(compareStudents).map(formatStudentName);

describe("české jméno žáka", () => {
  it("řadí Č za C, Ch za H a Š za S", () => {
    expect(sorted([
      { first_name: "Jan", last_name: "Šimek" },
      { first_name: "Jan", last_name: "Chalupa" },
      { first_name: "Adam", last_name: "Dvořák" },
      { first_name: "Jan", last_name: "Sokol" },
      { first_name: "Petr", last_name: "Hrubý" },
      { first_name: "Jan", last_name: "Čapek" },
    ])).toEqual(["Čapek Jan", "Dvořák Adam", "Hrubý Petr", "Chalupa Jan", "Sokol Jan", "Šimek Jan"]);
  });

  it("řadí shodná příjmení podle jména", () => {
    expect(sorted([
      { first_name: "Zuzana", last_name: "Nováková" },
      { first_name: "Anna", last_name: "Nováková" },
      { first_name: "Bedřich", last_name: "Novák" },
      { first_name: "Adam", last_name: "Novák" },
    ])).toEqual(["Novák Adam", "Novák Bedřich", "Nováková Anna", "Nováková Zuzana"]);
  });

  it("nereaguje na velikost písmen v pořadí", () => {
    expect(sorted([
      { first_name: "ADAM", last_name: "DVOŘÁK" },
      { first_name: "jan", last_name: "čapek" },
    ])).toEqual(["čapek jan", "DVOŘÁK ADAM"]);
  });

  it("dává prázdná příjmení na konec a používá e-mail nebo Žák", () => {
    const missingEmail = { id: "b", first_name: "", last_name: "", email: "jen@example.cz" };
    const missingAll = { id: "c", first_name: "", last_name: null };
    expect(formatStudentName(missingEmail)).toBe("jen@example.cz");
    expect(formatStudentName(missingAll)).toBe("Žák");
    expect(sorted([missingAll, { id: "a", first_name: "Jan", last_name: "Žák" }, missingEmail])).toEqual(["Žák Jan", "jen@example.cz", "Žák"]);
    expect(compareStudents(missingEmail, missingAll)).toBeLessThan(0);
  });

  it("zachová víceslovné strukturované příjmení a podporuje staré RPC výstupy", () => {
    const structured = { first_name: "Jan", last_name: "Novák Svoboda" };
    expect(formatStudentName(structured)).toBe("Novák Svoboda Jan");
    expect(studentSortKey(structured)).toBe("Novák Svoboda\u0000Jan\u0000");
    const legacy = normalizeStudentName({ student_id: "s1", display_name: "Jan Čapek" });
    expect(legacy).toMatchObject({ first_name: "Jan", last_name: "Čapek", name: "Čapek Jan" });
  });

  it("podporuje administrativní studentId a camelCase jména bez dalšího adapteru", () => {
    expect(formatStudentName({ studentId: "s1", firstName: "Jan", lastName: "Čapek" })).toBe("Čapek Jan");
    expect(compareStudents(
      { studentId: "b", firstName: "Jan", lastName: "Žák" },
      { studentId: "a", firstName: "Jan", lastName: "Čapek" },
    )).toBeGreaterThan(0);
  });
});
