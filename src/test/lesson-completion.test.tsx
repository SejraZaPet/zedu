import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const insert = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: vi.fn(async () => ({ data: { session: { user: { id: "u1" } } } })) },
    from: vi.fn(() => ({ insert })),
  },
}));

import { LessonCompletionControl } from "@/components/lesson/LessonSuccessSummary";
import { classifyCompletionError, missingRequiredActivities, saveLessonCompletion } from "@/lib/lesson-completion";

beforeEach(() => insert.mockReset());

describe("dokončení lekce", () => {
  it("po splnění povinných aktivit je tlačítko aktivní a klik zapíše dokončení", async () => {
    insert.mockResolvedValue({ error: null });
    const onComplete = vi.fn(() => saveLessonCompletion("l1"));
    render(<LessonCompletionControl teacher={false} allRequiredDone completedCount={2} requiredCount={2} onComplete={onComplete} />);
    const btn = screen.getByRole("button", { name: /Označit lekci jako dokončenou/ });
    expect(btn).not.toBeDisabled();
    fireEvent.click(btn);
    fireEvent.click(btn); // dvojklik se nezapíše dvakrát
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    expect(insert).toHaveBeenCalledWith({ lesson_id: "l1", user_id: "u1" });
  });

  it("při nesplněných úkolech ukáže, co chybí", () => {
    const missing = missingRequiredActivities([1, 3, 5], new Set([3]), new Map([[1, "Kvíz"], [5, "Doplňovačka"]]));
    expect(missing).toEqual(["Kvíz", "Doplňovačka"]);
    render(<LessonCompletionControl teacher={false} allRequiredDone={false} completedCount={1} requiredCount={3} missing={missing} onComplete={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Označit lekci/ })).toBeDisabled();
    expect(screen.getByText(/Chybí ještě 2 povinné úkoly/)).toBeInTheDocument();
    expect(screen.getByText("Kvíz")).toBeInTheDocument();
    expect(screen.getByText("Doplňovačka")).toBeInTheDocument();
  });

  it("při chybě zápisu ukáže hlášku a umožní zkusit znovu", async () => {
    insert.mockResolvedValueOnce({ error: { code: "08006", message: "network" } }).mockResolvedValueOnce({ error: null });
    render(<LessonCompletionControl teacher={false} allRequiredDone completedCount={0} requiredCount={0} onComplete={() => saveLessonCompletion("l1")} />);
    fireEvent.click(screen.getByRole("button", { name: /Označit lekci/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("nepodařilo uložit");
    fireEvent.click(screen.getByRole("button", { name: "Zkusit znovu" }));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("stav se obnoví po splnění úkolu bez nového načtení", () => {
    const { rerender } = render(<LessonCompletionControl teacher={false} allRequiredDone={false} completedCount={0} requiredCount={1} missing={["Kvíz"]} onComplete={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Označit lekci/ })).toBeDisabled();
    rerender(<LessonCompletionControl teacher={false} allRequiredDone completedCount={1} requiredCount={1} missing={[]} onComplete={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Označit lekci/ })).not.toBeDisabled();
    expect(screen.queryByText(/Chybí ještě/)).toBeNull();
  });

  it("už dokončená lekce je úspěch, chybějící vazba lekce má jasnou hlášku bez opakování", () => {
    expect(classifyCompletionError({ code: "23505" }).status).toBe("already");
    const fk = classifyCompletionError({ code: "23503" });
    expect(fk.status === "error" && !fk.retryable).toBe(true);
  });
});
