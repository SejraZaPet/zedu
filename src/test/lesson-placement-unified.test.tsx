import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import LessonAssignments, { type Assignment } from "@/components/admin/LessonAssignments";
import LessonPlacementEditor, { type Placement } from "@/components/admin/LessonPlacementEditor";

vi.mock("@/integrations/supabase/client", () => {
  const builder: any = {
    select: () => builder, eq: () => builder, order: () => builder, maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: (res: any) => Promise.resolve({ data: [], error: null }).then(res),
  };
  return { supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: null } })) }, from: () => builder } };
});
vi.mock("@/hooks/useTopicSubjectOptions", () => ({
  useTopicSubjectOptions: () => ({ options: [{ slug: "technologie", label: "Technologie", grades: [2] }] }),
}));
vi.mock("@/hooks/useSubjects", () => ({
  useSubjects: () => ({ data: [{ slug: "technologie", label: "Technologie", grades: [{ grade_number: 2, label: "2. ročník" }] }] }),
}));
vi.mock("@/hooks/useTeacherClasses", () => ({ useTeacherClasses: () => ({ myClasses: [], classes: [] }) }));
vi.mock("@/hooks/useSubjectGroups", () => ({
  useSubjectGroups: () => ({ groups: [{ id: "g1", name: "Skupina A", field_of_study: "Kuchař" }] }),
}));
(Element.prototype as any).scrollIntoView = () => {};

const wrap = (ui: ReactNode) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
};

const FIELDS = ["Předmět", "Ročník", "Téma", "Komu zobrazit", "Skupina", "Období", "Rozsah platnosti", "Stav publikování"];

const assignment: Assignment = {
  topic_id: "", subject: "technologie", grade: 2, topic_title: "", sort_order: 0,
  status: "published", target_type: "group", subject_group_id: "g1",
};
const placement: Placement = {
  subject_slug: "technologie", grade_number: 2, topic_id: null, class_id: null, subject_group_id: "g1",
  school_term: "full_year", scope_all_grades: false, target_type: "group", status: "published",
};

const expectUnified = () => {
  expect(screen.getByText("Umístění lekce")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Přidat umístění/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Odebrat umístění" })).toBeInTheDocument();
  for (const f of FIELDS) expect(screen.getByRole("combobox", { name: f })).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Skupina" })).toHaveTextContent("Skupina A");
};

describe("sjednocené umístění lekce", () => {
  it("LessonAssignments má stejné popisky a pořadí", () => {
    wrap(<LessonAssignments lessonId={null} assignments={[assignment]} onChange={() => {}} />);
    expectUnified();
  });

  it("LessonPlacementEditor má stejné popisky a pořadí", () => {
    wrap(<LessonPlacementEditor lessonId={null} placements={[placement]} onChange={() => {}} />);
    expectUnified();
  });

  it("přidání a odebrání umístění (LessonAssignments)", async () => {
    const onChange = vi.fn();
    wrap(<LessonAssignments lessonId={null} assignments={[assignment]} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /Přidat umístění/ }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.calls[0][0]).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Odebrat umístění" }));
    expect(onChange.mock.calls[1][0]).toHaveLength(0);
  });

  it("přidání a odebrání umístění (LessonPlacementEditor), dvě pro stejné téma zůstanou", () => {
    const onChange = vi.fn();
    wrap(<LessonPlacementEditor lessonId={null} placements={[placement, { ...placement }]} onChange={onChange} />);
    expect(screen.getAllByTestId("lesson-placement-card")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /Přidat umístění/ }));
    expect(onChange.mock.calls[0][0]).toHaveLength(3);
    fireEvent.click(screen.getAllByRole("button", { name: "Odebrat umístění" })[1]);
    expect(onChange.mock.calls[1][0]).toHaveLength(1);
  });
});
