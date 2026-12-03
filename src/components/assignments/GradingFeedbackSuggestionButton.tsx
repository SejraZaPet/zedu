import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import AiUnreadableAttachmentsWarning from "@/components/assignments/AiUnreadableAttachmentsWarning";
import type { AssignmentFeedbackSuggestion, UnreadableFeedbackAttachment } from "@/lib/grading-feedback";

interface Props {
  onRequest: () => Promise<AssignmentFeedbackSuggestion>;
  onSuggestion: (text: string) => void;
  disabled?: boolean;
}

/** Společné tlačítko návrhu; nic neukládá, pouze předá text do formuláře učitelky. */
export default function GradingFeedbackSuggestionButton({ onRequest, onSuggestion, disabled }: Props) {
  const [busy, setBusy] = useState(false);
  const [unreadable, setUnreadable] = useState<UnreadableFeedbackAttachment[]>([]);

  const suggest = async () => {
    setBusy(true);
    setUnreadable([]);
    try {
      const result = await onRequest();
      onSuggestion(result.feedback);
      setUnreadable(result.unreadable);
      toast({
        title: result.unreadable.length ? "Návrh vložen s upozorněním" : "Návrh vložen",
        description: result.unreadable.length
          ? "Nepřečtené přílohy posuďte ručně; před uložením můžete návrh upravit."
          : "Před uložením ho můžete upravit.",
      });
    } catch (error: any) {
      toast({
        title: "Návrh se nepodařilo vytvořit",
        description: error?.message || "Zkuste to prosím znovu.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-2">
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={suggest}
          disabled={disabled || busy}
          className="min-h-11 gap-1.5"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          Navrhnout pomocí AI
        </Button>
      </div>
      <AiUnreadableAttachmentsWarning items={unreadable} />
    </div>
  );
}
