import { AlertCircle } from "lucide-react";
import type { UnreadableFeedbackAttachment } from "@/lib/grading-feedback";

export default function AiUnreadableAttachmentsWarning({ items }: { items: UnreadableFeedbackAttachment[] }) {
  if (!items.length) return null;
  return (
    <div role="alert" className="rounded-md border border-border bg-muted/40 p-3 text-sm">
      <p className="flex items-start gap-2 font-medium">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        AI nepřečetla tyto přílohy; posuďte je ručně:
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-9 text-muted-foreground">
        {items.map((item, index) => (
          <li key={`${item.name}-${index}`} className="break-words"><span className="text-foreground">{item.name}</span> — {item.reason}</li>
        ))}
      </ul>
    </div>
  );
}
