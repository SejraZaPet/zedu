import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import LegacyAssignmentRedirect from "@/components/assignments/LegacyAssignmentRedirect";
import AssignmentFeedbackCard from "@/components/assignments/AssignmentFeedbackCard";
import { hasAssignmentFeedback, latestFeedbackAttempt } from "@/lib/assignment-feedback";
import { assignmentStatus } from "@/lib/assignment-status";

afterEach(cleanup);
const old = { id: "old", attempt_number: 1, status: "submitted", teacher_feedback_text: "Doplň zdůvodnění.", teacher_feedback_emoji: "👍", score: 0, max_score: 10 };
const draft = { id: "new", attempt_number: 2, status: "in_progress", score: null, max_score: null };

describe("zpětná vazba bez závislosti na zobrazeném pokusu", () => {
  it("nový rozpracovaný pokus neskrývá nejnovější hodnocený pokus", () => {
    expect(latestFeedbackAttempt([old, draft], draft)?.id).toBe("old");
    render(<AssignmentFeedbackCard attempts={[old, draft]} current={draft} />);
    expect(screen.getByText(old.teacher_feedback_text)).toBeVisible();
    expect(screen.getByLabelText("Reakce učitele")).toHaveTextContent("👍");
    expect(screen.getByText("Body: 0 / 10")).toBeVisible();
  });
  it.each([{ teacher_feedback_text: "Zkus jiný postup." }, { teacher_feedback_emoji: "💡" }])("zobrazí zpětnou vazbu přímo na rozpracovaném pokusu %j", (patch) => {
    const current = { ...draft, ...patch };
    expect(latestFeedbackAttempt([old, current])?.id).toBe("new");
    render(<AssignmentFeedbackCard attempts={[old, current]} current={current} />);
    expect(screen.queryByText(old.teacher_feedback_text)).not.toBeInTheDocument();
    if (patch.teacher_feedback_text) expect(screen.getByText(patch.teacher_feedback_text)).toBeVisible();
    else expect(screen.getByLabelText("Reakce učitele")).toHaveTextContent("💡");
  });
  it("samotné učitelské body včetně nuly jsou zpětná vazba", () => {
    expect(hasAssignmentFeedback({ ...draft, score: 0, max_score: 10, progress: { _teacher_grading: { graded_at: "2026-12-01T08:00:00Z" } } })).toBe(true);
  });
  it("samotné interní zkontrolováno nevyvolá zpětnou vazbu ani žákovský hodnocený stav", () => {
    const reviewed = { ...draft, status: "submitted", teacher_feedback_at: "2026-12-01T08:00:00Z", progress: { _teacher_grading: { reviewed: true } } };
    expect(hasAssignmentFeedback(reviewed)).toBe(false);
    expect(assignmentStatus({}, [reviewed]).state).toBe("submitted");
  });
  it("vybírá nejnovější hodnocený pokus, ne nejlepší body ani pořadí odpovědi", () => {
    expect(latestFeedbackAttempt([{ ...old, score: 10 }, { ...old, id: "later", attempt_number: 3, score: 0 }, draft])?.id).toBe("later");
  });
  it("prázdný pokus bez zpětné vazby nemá kartu", () => {
    const { container } = render(<AssignmentFeedbackCard attempts={[draft]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

function Destination() { return <output>{useLocation().pathname}</output>; }
it("starý odkaz /n/:id přesměruje na existující žákovský detail", async () => {
  render(<MemoryRouter initialEntries={["/n/a1"]}><Routes>
    <Route path="/n/:assignmentId" element={<LegacyAssignmentRedirect />} />
    <Route path="/student/ulohy/:assignmentId" element={<Destination />} />
  </Routes></MemoryRouter>);
  expect(await screen.findByText("/student/ulohy/a1")).toBeVisible();
});