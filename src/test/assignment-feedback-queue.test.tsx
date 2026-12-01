import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({ insert: vi.fn(), update: vi.fn(), toast: vi.fn(), notificationError: null as { message: string } | null }));
vi.mock("@/hooks/use-toast", () => ({ toast: mocks.toast }));
vi.mock("@/components/SiteHeader", () => ({ default: () => null }));
vi.mock("@/components/SiteFooter", () => ({ default: () => null }));
vi.mock("@/components/assignments/GradingFeedbackSuggestionButton", () => ({ default: () => null }));
vi.mock("@/components/admin/WorksheetAttemptGrading", () => ({ default: ({ onSave }: any) => <button onClick={() => onSave({ total: 0, max: 10, items: {} })}>Test body</button> }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: "teacher" } } }) },
  from: (table: string) => {
    let operation = "select";
    const data: Record<string, unknown[]> = {
      assignments: [{ id: "a1", title: "Test úkol", class_id: "c1", worksheet_id: "w1", settings: {} }],
      classes: [{ id: "c1", name: "Třída" }], class_members: [],
      profiles: [{ id: "s1", first_name: "Test", last_name: "Žák" }, { id: "s2", first_name: "Test", last_name: "Druhý" }],
      assignment_attempts: ["s1", "s2"].map((student_id, i) => ({ id: `t${i}`, assignment_id: "a1", student_id, status: "submitted", score: null, max_score: null, submitted_at: "2026-12-01T08:00:00Z", attempt_number: 1, answers: {} })),
      worksheets: [{ id: "w1", spec: { version: 1, variants: [] } }],
    };
    const result = () => ({ data: operation === "select" ? data[table] ?? [] : null, error: table === "notifications" ? mocks.notificationError : null });
    const chain: any = {
      select: () => chain, eq: () => chain, neq: () => chain, in: () => chain, order: () => chain,
      maybeSingle: async () => ({ data: { progress: {} }, error: null }),
      update: (patch: unknown) => { operation = "update"; mocks.update(table, patch); return chain; },
      insert: (row: unknown) => { operation = "insert"; mocks.insert(table, row); return chain; },
      then: (resolve: any, reject: any) => Promise.resolve(result()).then(resolve, reject),
    };
    return chain;
  },
} }));
import TeacherReviewQueue from "@/pages/TeacherReviewQueue";

beforeEach(() => { vi.clearAllMocks(); mocks.notificationError = null; localStorage.clear(); });
afterEach(cleanup);
async function openBulk(kind = "Stejný komentář") {
  render(<MemoryRouter><TeacherReviewQueue /></MemoryRouter>);
  await screen.findByText("Žák Test");
  fireEvent.click(screen.getByLabelText("Vybrat všechny zobrazené"));
  fireEvent.click(screen.getByRole("button", { name: kind }));
}
it("hromadný komentář ve výchozím nastavení upozorní každého vybraného žáka novým odkazem", async () => {
  await openBulk();
  fireEvent.change(screen.getByPlaceholderText("Komentář pro vybrané žáky…"), { target: { value: "Nový komentář" } });
  fireEvent.click(screen.getByRole("button", { name: "Potvrdit" }));
  await waitFor(() => expect(mocks.insert).toHaveBeenCalledTimes(2));
  expect(mocks.insert.mock.calls.map(([, row]) => row.recipient_id).sort()).toEqual(["s1", "s2"]);
  expect(mocks.insert.mock.calls[0][1]).toMatchObject({ type: "assignment_feedback", link: "/student/ulohy/a1", body: "Nový komentář" });
  expect(mocks.update.mock.calls[0][1].teacher_feedback_text).toBe("Nový komentář");
});
it("učitel může upozornění hromadného komentáře vypnout", async () => {
  await openBulk();
  fireEvent.click(screen.getByRole("checkbox", { name: "Upozornit žáky" }));
  fireEvent.change(screen.getByPlaceholderText("Komentář pro vybrané žáky…"), { target: { value: "Bez upozornění" } });
  fireEvent.click(screen.getByRole("button", { name: "Potvrdit" }));
  await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2));
  expect(mocks.insert).not.toHaveBeenCalled();
});
it("interní označení kontroly neposílá upozornění", async () => {
  await openBulk("Označit jako zkontrolované");
  fireEvent.click(screen.getByRole("button", { name: "Potvrdit" }));
  await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2));
  expect(mocks.insert).not.toHaveBeenCalled();
});
it("chybu upozornění hromadného komentáře hlásí a pokračuje u ostatních žáků", async () => {
  mocks.notificationError = { message: "Test odmítnutí" };
  await openBulk();
  fireEvent.change(screen.getByPlaceholderText("Komentář pro vybrané žáky…"), { target: { value: "Komentář" } });
  fireEvent.click(screen.getByRole("button", { name: "Potvrdit" }));
  await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive", description: "Nepodařilo se odeslat 2 upozornění." })));
  expect(mocks.toast).toHaveBeenLastCalledWith(expect.objectContaining({ variant: "destructive" }));
  expect(mocks.update).toHaveBeenCalledTimes(2);
});
it("chybu upozornění po uložení bodů hlásí viditelně", async () => {
  mocks.notificationError = { message: "Test odmítnutí" };
  render(<MemoryRouter><TeacherReviewQueue /></MemoryRouter>);
  fireEvent.click(await screen.findByText("Žák Test"));
  fireEvent.click(await screen.findByRole("button", { name: "Test body" }));
  await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive", description: "Test odmítnutí" })));
  expect(mocks.toast).toHaveBeenLastCalledWith(expect.objectContaining({ variant: "destructive" }));
  expect(mocks.insert.mock.calls[0][1].link).toBe("/student/ulohy/a1");
});