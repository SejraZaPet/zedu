import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/integrations/supabase/client", () => {
  const b: any = { select: () => b, eq: () => b, order: () => b, then: (r: any) => Promise.resolve({ data: [], error: null }).then(r) };
  return { supabase: { from: () => b, storage: { from: () => ({}) } } };
});
vi.mock("@/components/admin/BlockEditor", () => ({ default: () => null }));
vi.mock("@/components/admin/LessonPreviewDialog", () => ({ default: () => null }));
vi.mock("@/components/presentation/LessonPresentationPreviewDialog", () => ({ default: () => null }));
vi.mock("@/components/admin/LessonPlacementEditor", () => ({ default: () => <div>placement-editor</div>, savePlacements: vi.fn() }));
vi.mock("@/components/admin/LessonAssignments", () => ({ default: () => <div>lesson-assignments</div> }));
vi.mock("@/components/teacher/LessonCurriculumTopicsPicker", () => ({ default: () => <div>svp-picker</div> }));
vi.mock("@/components/teacher/LessonMethodsPicker", () => ({ default: () => null }));
vi.mock("@/components/teacher/LessonActivitiesPanel", () => ({ default: () => null }));
vi.mock("@/hooks/useSubjects", () => ({ useSubjects: () => ({ data: [] }) }));

import Sheet from "@/components/teacher/TeacherTextbookLessonEditorSheet";

const lesson = (source: "textbook_lessons" | "teacher_textbook_lessons") => ({
  id: "L", title: "Vepřové maso", sort_order: 0, status: "published", blocks: [], source,
});

describe("Témata ŠVP podle zdroje lekce", () => {
  it("lekce textbook_lessons nemá výběr ŠVP", () => {
    render(<Sheet lesson={lesson("textbook_lessons")} open onOpenChange={() => {}} onSaved={() => {}} />);
    expect(screen.getByText("lesson-assignments")).toBeInTheDocument();
    expect(screen.queryByText("svp-picker")).not.toBeInTheDocument();
  });
  it("učitelská lekce výběr ŠVP má", () => {
    render(<Sheet lesson={lesson("teacher_textbook_lessons")} open onOpenChange={() => {}} onSaved={() => {}} />);
    expect(screen.getByText("svp-picker")).toBeInTheDocument();
  });
});
