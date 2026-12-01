import { describe, it, expect } from "vitest";
import {
  normalizeTopicTitle,
  suggestTopicsForSubject,
  otherPlacementSubjects,
  groupLinkedTopics,
  type LinkedCurriculumTopic,
} from "@/lib/curriculum-suggestions";

const linked: LinkedCurriculumTopic[] = [
  { id: "t1", title: "Úprava masa", planId: "p1", planTitle: "ŠVP Technologie", planSubject: "Technologie", teacherId: "me" },
];

describe("návrhy témat ŠVP", () => {
  it("shoda názvu bez ohledu na velikost písmen a diakritiku", () => {
    expect(normalizeTopicTitle("  Úprava   MASA ")).toBe("uprava masa");
  });

  it("navrhne jen vlastní ŠVP, nikdy cizí", () => {
    const res = suggestTopicsForSubject({
      subject: "Výživa", teacherId: "me", linked,
      candidates: [
        { id: "own", title: "uprava masa", planId: "p2", planTitle: "Výživa", teacherId: "me" },
        { id: "foreign", title: "Úprava masa", planId: "p3", planTitle: "Cizí", teacherId: "other" },
        { id: "nomatch", title: "Pečení", planId: "p2", planTitle: "Výživa", teacherId: "me" },
      ],
    });
    expect(res.map((r) => r.topic.id)).toEqual(["own"]);
  });

  it("již propojené téma znovu nenavrhne (žádné duplicity)", () => {
    const res = suggestTopicsForSubject({
      subject: "Výživa", teacherId: "me",
      linked: [...linked, { ...linked[0], id: "own", planId: "p2", planSubject: "Výživa" }],
      candidates: [{ id: "own", title: "Úprava masa", planId: "p2", planTitle: "Výživa", teacherId: "me" }],
    });
    expect(res).toHaveLength(0);
  });

  it("ignorovaný předmět nic nenavrhuje", () => {
    const res = suggestTopicsForSubject({
      subject: "Výživa", teacherId: "me", linked, dismissed: new Set(["vyziva"]),
      candidates: [{ id: "own", title: "Úprava masa", planId: "p2", planTitle: "Výživa", teacherId: "me" }],
    });
    expect(res).toHaveLength(0);
  });

  it("jiné předměty umístění bez předmětu učebnice", () => {
    expect(otherPlacementSubjects(["Technologie", "Výživa", "výživa"], "technologie")).toEqual(["Výživa"]);
  });

  it("seskupí propojená témata podle ŠVP", () => {
    const g = groupLinkedTopics([...linked, { ...linked[0], id: "t9", planId: "p9", planSubject: "Matematika", planTitle: "" }]);
    expect(g.map((x) => x.label)).toEqual(["Matematika", "Technologie · ŠVP Technologie"]);
  });
});
