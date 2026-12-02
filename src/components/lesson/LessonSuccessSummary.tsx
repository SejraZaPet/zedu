import { useRef, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { missingLabel, type LessonCompletionResult } from "@/lib/lesson-completion";
import { Button } from "@/components/ui/button";
import type { LessonActivityProgress } from "@/lib/lesson-activity-progress";
import { formatActivityPercent, formatActivityScore } from "@/lib/lesson-activity-progress";

export function LessonSuccessSummary({ progress }: { progress: LessonActivityProgress }) {
  if (progress.total === 0) return null;
  return (
    <section className="rounded-lg border border-border bg-card p-4" aria-labelledby="lesson-success-title">
      <h2 id="lesson-success-title" className="font-heading text-lg font-semibold text-foreground">Úspěšnost lekce</h2>
      <p className="mt-1 text-sm text-foreground">
        Povinné aktivity: {progress.done} z {progress.total} hotovo
        {progress.successPct !== null && <> · úspěšnost {progress.successPct} %</>}
      </p>
      {progress.done === 0 && <p className="mt-2 text-sm text-muted-foreground">Zatím nic hotovo</p>}
      <ul className="mt-3 space-y-1.5">
        {progress.required.map(({ activity, best }) => {
          const percent = best ? formatActivityPercent(best) : null;
          return (
            <li key={activity.index} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-foreground">{activity.title}</span>
              <span className={best ? "font-medium text-foreground" : "text-muted-foreground"}>
                {best ? `${formatActivityScore(best)}${percent ? ` · ${percent}` : ""}` : "Chybí"}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function LessonCompletionControl({
  teacher,
  allRequiredDone,
  completedCount,
  requiredCount,
  missing = [],
  completed = false,
  onComplete,
}: {
  teacher: boolean;
  allRequiredDone: boolean;
  completedCount: number;
  requiredCount: number;
  /** Názvy nesplněných povinných aktivit. */
  missing?: string[];
  /** Lekce už je dokončená. */
  completed?: boolean;
  onComplete: () => Promise<LessonCompletionResult> | LessonCompletionResult | void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const busyRef = useRef(false);

  if (completed) {
    return (
      <div className="flex items-center justify-center gap-2 font-medium text-green-600" role="status">
        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        Lekce dokončena
      </div>
    );
  }

  const run = async () => {
    if (teacher || !allRequiredDone || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await onComplete();
      if (result && result.status === "error") setError({ message: result.message, retryable: result.retryable });
    } catch {
      setError({ message: "Dokončení lekce se nepodařilo uložit. Zkontroluj připojení a zkus to znovu.", retryable: true });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <Button
        type="button"
        onClick={run}
        disabled={teacher || !allRequiredDone || busy}
        aria-busy={busy}
        variant="hero"
        className="min-h-11 gap-2"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
        {busy ? "Ukládám…" : "Označit lekci jako dokončenou"}
      </Button>
      {teacher ? (
        <p className="text-sm text-muted-foreground">Tlačítko je jen pro žáky</p>
      ) : !allRequiredDone ? (
        <div className="text-center text-sm text-muted-foreground" role="status">
          <p className="font-medium text-foreground">
            {missingLabel(Math.max(missing.length, requiredCount - completedCount))} ({completedCount}/{requiredCount} hotovo)
          </p>
          {missing.length > 0 && (
            <ul className="mt-1 list-inside list-disc" aria-label="Nesplněné povinné úkoly">
              {missing.map((title, i) => <li key={`${i}-${title}`}>{title}</li>)}
            </ul>
          )}
          <p className="mt-1">Povinné aktivity jsou v lekci označené fialovým rámečkem.</p>
        </div>
      ) : null}
      {error && (
        <div role="alert" className="flex flex-col items-center gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-center text-sm text-destructive">
          <p>{error.message}</p>
          {error.retryable && (
            <Button type="button" size="sm" variant="outline" onClick={run} disabled={teacher || !allRequiredDone || busy} className="min-h-11">
              Zkusit znovu
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
