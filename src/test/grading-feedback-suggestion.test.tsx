import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import GradingFeedbackSuggestionButton from "@/components/assignments/GradingFeedbackSuggestionButton";
import { normalizeAssignmentFeedbackSuggestion } from "@/lib/grading-feedback";

describe("AI návrh zpětné vazby – nepřečtené přílohy", () => {
  it("shows a persistent readable warning and still inserts the feedback", async () => {
    const onSuggestion = vi.fn();
    const onRequest = vi.fn().mockResolvedValue({
      feedback: "Návrh zpětné vazby",
      unreadable: [{ name: "rozpoctet.xlsx", reason: "Soubor je poškozený nebo má neplatnou strukturu." }],
    });
    render(<GradingFeedbackSuggestionButton onRequest={onRequest} onSuggestion={onSuggestion} />);
    fireEvent.click(screen.getByRole("button", { name: "Navrhnout pomocí AI" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("AI nepřečetla tyto přílohy; posuďte je ručně");
    expect(alert.textContent).toContain("rozpoctet.xlsx");
    expect(alert.textContent).toContain("Soubor je poškozený");
    expect(onSuggestion).toHaveBeenCalledWith("Návrh zpětné vazby");
  });

  it("normalizes only structured unreadable entries", () => {
    expect(normalizeAssignmentFeedbackSuggestion({
      feedback: " Text ",
      unreadable: [{ name: "a.xls", reason: "Důvod" }, { name: "chybi" }, null],
    })).toEqual({ feedback: "Text", unreadable: [{ name: "a.xls", reason: "Důvod" }] });
  });
});
