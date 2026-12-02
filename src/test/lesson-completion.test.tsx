import { useState } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const insert = vi.fn();
const read = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: vi.fn(async () => ({ data: { session: { user: { id: "u1" } } } })) },
    from: vi.fn((table) => {
      const filters: Record<string, unknown> = {};
      const query = {
        insert: (row: unknown) => insert(row),
        select: () => query,
        eq: (key: string, value: unknown) => { filters[key] = value; return query; },
        in: (key: string, value: unknown) => { filters[key] = value; return query; },
        maybeSingle: () => read(table, filters),
        then: (resolve: (value: unknown) => unknown) => Promise.resolve(read(table, filters)).then(resolve),
      };
      return query;
    }),
  },
}));

import { LessonCompletionControl } from "@/components/lesson/LessonSuccessSummary";
import { classifyCompletionError, loadCompletedLessonIds, readLessonCompletions, missingRequiredActivities, saveLessonCompletion } from "@/lib/lesson-completion";
import { supabase } from "@/integrations/supabase/client";

beforeEach(() => {
  insert.mockReset();
  read.mockReset();
  vi.mocked(supabase.from).mockClear();
});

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

  it("chybějící vazba lekce je chyba s opakováním, nikoli úspěch", () => {
    const fk = classifyCompletionError({ code: "23503" });
    expect(fk.status === "error" && fk.retryable).toBe(true);
    expect(classifyCompletionError({ code: "23505" }).status).toBe("error");
  });

  it("učitelskou lekci ukládá do existující teacher_lesson_completions", async () => {
    insert.mockResolvedValue({ error: null });
    expect(await saveLessonCompletion("teacher-lesson", "teacher_textbook_lessons")).toEqual({ status: "saved" });
    expect(supabase.from).toHaveBeenCalledWith("teacher_lesson_completions");
    expect(supabase.from).not.toHaveBeenCalledWith("student_lesson_completions");
    expect(insert).toHaveBeenCalledWith({ lesson_id: "teacher-lesson", user_id: "u1" });
  });

  it("po obnovení načte dokončení obou druhů lekcí z odpovídajících tabulek", async () => {
    read.mockImplementation(async (table) => ({ data: [{ lesson_id: table === "teacher_lesson_completions" ? "t1" : "g1" }], error: null }));
    expect(await loadCompletedLessonIds("u1", [{ id: "t1", source: "teacher_textbook_lessons" }, { id: "g1", source: "textbook_lessons" }])).toEqual(new Set(["g1", "t1"]));
    expect(read).toHaveBeenCalledWith("teacher_lesson_completions", { user_id: "u1", lesson_id: ["t1"] });
    expect(read).toHaveBeenCalledWith("student_lesson_completions", { user_id: "u1", lesson_id: ["g1"] });
  });

  it("přehledy čtou oba zdroje se stejným omezením na žáky a lekce", async () => {
    read.mockResolvedValue({ data: [], error: null });
    await readLessonCompletions(["u1"], ["t1", "g1"]);
    for (const table of ["student_lesson_completions", "teacher_lesson_completions"]) {
      expect(read).toHaveBeenCalledWith(table, { user_id: ["u1"], lesson_id: ["t1", "g1"] });
    }
  });

  it("chyba čtení není považována za prázdný nebo částečně dokončený přehled", async () => {
    read.mockImplementation(async (table) => table === "teacher_lesson_completions"
      ? { data: null, error: { code: "42501" } }
      : { data: [{ user_id: "u1", lesson_id: "g1" }], error: null });
    expect(await readLessonCompletions(["u1"])).toEqual({ data: null, error: { code: "42501" } });
  });

  it("duplicita je úspěch jen po ověření dokončení stejného žáka a lekce", async () => {
    insert.mockResolvedValue({ error: { code: "23505" } });
    read.mockResolvedValueOnce({ data: { lesson_id: "t1" }, error: null }).mockResolvedValueOnce({ data: null, error: null });
    expect(await saveLessonCompletion("t1", "teacher_textbook_lessons")).toEqual({ status: "already" });
    expect(read).toHaveBeenCalledWith("teacher_lesson_completions", { user_id: "u1", lesson_id: "t1" });
    expect((await saveLessonCompletion("t1", "teacher_textbook_lessons")).status).toBe("error");
  });

  it("uložený výsledek není dokončením: selhání zachová otevřenou lekci, opakování ji uzavře", async () => {
    const results = [{ activity_index: 1, score: 0, max_score: 10 }];
    insert.mockResolvedValueOnce({ error: { code: "23503" } }).mockResolvedValueOnce({ error: null });
    function Flow() {
      const [completed, setCompleted] = useState(false);
      return <LessonCompletionControl teacher={false} allRequiredDone={results.length === 1} completedCount={1} requiredCount={1} completed={completed} onComplete={async () => {
        const result = await saveLessonCompletion("t1", "teacher_textbook_lessons");
        if (result.status !== "error") setCompleted(true);
        return result;
      }} />;
    }
    render(<Flow />);
    fireEvent.click(screen.getByRole("button", { name: /Označit lekci/ }));
    await screen.findByRole("alert");
    expect(screen.queryByText("Lekce dokončena")).toBeNull();
    expect(results).toEqual([{ activity_index: 1, score: 0, max_score: 10 }]);
    fireEvent.click(screen.getByRole("button", { name: "Zkusit znovu" }));
    expect(await screen.findByText("Lekce dokončena")).toBeInTheDocument();
    expect(insert).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
