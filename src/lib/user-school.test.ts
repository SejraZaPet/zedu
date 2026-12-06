import { describe, expect, it } from "vitest";
import { filterSchoolOptions, userSchoolName } from "./user-school";

const schools = [
  { id: "zatec", name: "SOU a SOŠ, SČMSD, Žatec, s. r. o." },
  { id: "demo", name: "Demo škola Bezli" },
  { id: "praha", name: "ZŠ Testovací, Praha" },
];

describe("Výběr školy uživatele", () => {
  it("hledá podle názvu bez diakritiky a ohledu na velikost písmen", () => {
    expect(filterSchoolOptions(schools, "ZATEC").map((school) => school.id)).toEqual(["zatec"]);
    expect(filterSchoolOptions(schools, "testovaci praha").map((school) => school.id)).toEqual(["praha"]);
  });

  it("nefiltruje demo školu ze základní nabídky", () => {
    expect(filterSchoolOptions(schools, "").map((school) => school.id)).toEqual(["demo", "zatec", "praha"]);
  });

  it("víceslovné hledání musí odpovídat všem slovům v názvu", () => {
    expect(filterSchoolOptions(schools, "demo praha")).toEqual([]);
    expect(filterSchoolOptions(schools, "sou scmsd").map((school) => school.id)).toEqual(["zatec"]);
  });

  it("zobrazí přiřazenou školu i při prázdném registračním textu", () => {
    expect(userSchoolName({ school: "", school_id: "zatec" }, schools)).toBe("SOU a SOŠ, SČMSD, Žatec, s. r. o.");
    expect(userSchoolName({ school: "Jiná škola", school_id: null }, schools)).toBe("Jiná škola");
  });
});
