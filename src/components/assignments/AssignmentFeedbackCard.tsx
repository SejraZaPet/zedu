import { MessageSquare } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { latestFeedbackAttempt, type FeedbackAttempt } from "@/lib/assignment-feedback";

export default function AssignmentFeedbackCard({ attempts, current }: { attempts: readonly FeedbackAttempt[]; current?: FeedbackAttempt | null }) {
  const feedback = latestFeedbackAttempt(attempts, current);
  if (!feedback) return null;
  return (
    <Card className="mb-4 border-primary/30 bg-primary/5">
      <CardContent className="p-4 space-y-2">
        <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <MessageSquare aria-hidden="true" className="w-4 h-4 text-primary" />
          Zpětná vazba od učitele · Pokus {feedback.attempt_number}
          {feedback.teacher_feedback_emoji && <span className="text-xl" aria-label="Reakce učitele">{feedback.teacher_feedback_emoji}</span>}
        </h2>
        {feedback.teacher_feedback_text && <p className="whitespace-pre-wrap break-words text-sm">{feedback.teacher_feedback_text}</p>}
        {feedback.score != null && feedback.max_score != null && <p className="text-sm font-medium">Body: {feedback.score} / {feedback.max_score}</p>}
        {feedback.teacher_feedback_at && <p className="text-xs text-muted-foreground">{new Date(feedback.teacher_feedback_at).toLocaleString("cs-CZ")}</p>}
      </CardContent>
    </Card>
  );
}