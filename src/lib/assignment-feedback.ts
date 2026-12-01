import { readGrading } from "@/lib/grading-review";

export interface FeedbackAttempt {
  id: string;
  attempt_number: number;
  teacher_feedback_text?: string | null;
  teacher_feedback_emoji?: string | null;
  teacher_feedback_at?: string | null;
  score?: number | null;
  max_score?: number | null;
  progress?: unknown;
}

/** Internal reviewed markers alone are not feedback; zero teacher points are valid. */
export function hasAssignmentFeedback(attempt: FeedbackAttempt): boolean {
  if (attempt.teacher_feedback_text?.trim() || attempt.teacher_feedback_emoji?.trim()) return true;
  const grading = readGrading(attempt.progress);
  return !!grading?.graded_at || (attempt.score != null && !!attempt.teacher_feedback_at && grading?.reviewed !== true);
}

/** A new empty draft never hides feedback on an earlier attempt. No status restriction. */
export function latestFeedbackAttempt<T extends FeedbackAttempt>(attempts: readonly T[], current?: T | null): T | null {
  const rows = new Map(attempts.map((a) => [a.id, a]));
  if (current) rows.set(current.id, current);
  return [...rows.values()].filter(hasAssignmentFeedback)
    .sort((a, b) => b.attempt_number - a.attempt_number || String(b.teacher_feedback_at ?? "").localeCompare(String(a.teacher_feedback_at ?? "")))[0] ?? null;
}