import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";

type Row = Record<string, any>;
const db: Record<string, Row[]> = {};
const writes: { table: string; op: string; payload: any }[] = [];

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    let op: "select" | "delete" = "select";
    const result = () => {
      const data = (db[table] ?? []).filter((r) => filters.every((f) => f(r)));
      if (op === "delete") {
        db[table] = (db[table] ?? []).filter((r) => !data.includes(r));
        writes.push({ table, op: "delete", payload: data });
      }
      return { data, error: null };
    };
    const b: any = {
      select: () => b,
      delete: () => { op = "delete"; return b; },
      eq: (c: string, v: any) => { filters.push((r) => r[c] === v); return b; },
      ilike: (c: string, v: string) => { filters.push((r) => String(r[c]).toLowerCase() === v.toLowerCase()); return b; },
      in: (c: string, v: any[]) => { filters.push((r) => v.includes(r[c])); return b; },
      order: () => b,
      maybeSingle: () => Promise.resolve({ data: result().data[0] ?? null, error: null }),
      upsert: (rows: Row | Row[]) => {
        const arr = Array.isArray(rows) ? rows : [rows];
        writes.push({ table, op: "upsert", payload: arr });
        for (const r of arr) {
          const dup = (db[table] ?? []).some((x) => x.lesson_id === r.lesson_id && x.curriculum_topic_id === r.curriculum_topic_id);
          if (!dup) (db[table] ??= []).push(r);
        }
        return Promise.resolve({ data: null, error: null });
      },
      then: (res: any, rej: any) => Promise.resolve(result()).then(res, rej),
    };
    return b;
  };
  return { supabase: { from } };
});
const authValue = { user: { id: "me" } };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => authValue }));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));

import LessonCurriculumTopicsPicker from "@/components/teacher/LessonCurriculumTopicsPicker";

beforeEach(() => {
  writes.length = 0;
  db.teacher_textbook_lessons = [{ id: "L", textbook_id: "TB" }];
  db.teacher_textbooks = [{ id: "TB", subject: "Technologie" }];
  db.teacher_curriculum_plans = [
    { id: "p1", title: "ŠVP Technologie", subject: "Technologie", teacher_id: "me" },
    { id: "p2", title: "ŠVP Výživa", subject: "Výživa", teacher_id: "me" },
    { id: "p3", title: "Cizí Výživa", subject: "Výživa", teacher_id: "other" },
    { id: "p4", title: "ŠVP Matematika", subject: "Matematika", teacher_id: "me" },
  ];
  db.curriculum_topics = [
    { id: "t1", title: "Úprava masa", curriculum_plan_id: "p1" },
    { id: "t2", title: "uprava MASA", curriculum_plan_id: "p2" },
    { id: "t3", title: "Úprava masa", curriculum_plan_id: "p3" },
    { id: "t4", title: "Zlomky", curriculum_plan_id: "p4" },
  ];
  db.lesson_curriculum_coverage = [
    { lesson_id: "L", curriculum_topic_id: "t1" },
    { lesson_id: "L", curriculum_topic_id: "t4" },
  ];
});

const renderPicker = () =>
  render(<LessonCurriculumTopicsPicker lessonId="L" placementSubjects={["Technologie", "Výživa"]} />);

describe("Témata ŠVP učitelské lekce", () => {
  it("ukáže propojené téma z jiného předmětu", async () => {
    renderPicker();
    expect(await screen.findByText("Zlomky")).toBeInTheDocument();
    expect(screen.getByText(/ŠVP: Matematika/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("combobox"));
    const other = await screen.findByTestId("other-subject-linked");
    expect(within(other).getByText("Zlomky")).toBeInTheDocument();
  });

  it("návrh se uloží až po potvrzení a nikdy z cizího ŠVP; převzato jde odebrat", async () => {
    renderPicker();
    const box = await screen.findByTestId("curriculum-suggestion");
    expect(box).toHaveTextContent("uprava MASA");
    expect(writes).toHaveLength(0);
    fireEvent.click(within(box).getByRole("button", { name: "Použít navržená témata ŠVP" }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].payload).toEqual([{ lesson_id: "L", curriculum_topic_id: "t2" }]);
    expect(screen.queryByTestId("curriculum-suggestion")).not.toBeInTheDocument();
    expect(await screen.findByText("převzato")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Odebrat téma uprava MASA" }));
    await waitFor(() => expect(writes[1]?.op).toBe("delete"));
    expect(db.lesson_curriculum_coverage.some((r) => r.curriculum_topic_id === "t2")).toBe(false);
    expect(db.lesson_curriculum_coverage.some((r) => r.curriculum_topic_id === "t3")).toBe(false);
  });

  it("Ignorovat návrh skryje bez zápisu", async () => {
    renderPicker();
    const box = await screen.findByTestId("curriculum-suggestion");
    fireEvent.click(within(box).getByRole("button", { name: "Ignorovat" }));
    expect(screen.queryByTestId("curriculum-suggestion")).not.toBeInTheDocument();
    expect(writes).toHaveLength(0);
  });

  it("bez jiného předmětu umístění nic nenavrhne", async () => {
    render(<LessonCurriculumTopicsPicker lessonId="L" placementSubjects={["Technologie"]} />);
    await screen.findByText("Zlomky");
    expect(screen.queryByTestId("curriculum-suggestion")).not.toBeInTheDocument();
  });
});
