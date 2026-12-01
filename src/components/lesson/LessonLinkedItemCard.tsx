import type { ReactNode } from "react";
import { formatDistanceToNow } from "date-fns";
import { cs } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Props {
  title: string;
  badge: { label: string; variant: "default" | "secondary" | "outline" };
  updatedAt: string | null;
  countLabel?: string;
  onOpen: () => void;
  actions?: ReactNode;
}

/** Karta materiálu propojeného s lekcí – stejný vzhled pro pracovní listy i prezentace. */
export default function LessonLinkedItemCard({ title, badge, updatedAt, countLabel, onOpen, actions }: Props) {
  return (
    <div className="border border-border rounded-lg p-4 bg-card hover:bg-accent/30 transition-colors" data-testid="lesson-linked-item">
      <div className="flex items-start justify-between gap-3 mb-2">
        <h4 className="font-semibold leading-tight flex-1 min-w-0 break-words">{title}</h4>
        <Badge variant={badge.variant}>{badge.label}</Badge>
      </div>
      <div className="text-xs text-muted-foreground mb-3">
        {updatedAt ? <>Upraveno {formatDistanceToNow(new Date(updatedAt), { addSuffix: true, locale: cs })}</> : "Bez data úpravy"}
        {countLabel && <> · {countLabel}</>}
      </div>
      <div className="flex gap-2">
        <Button size="sm" className="min-h-11 sm:min-h-9" onClick={onOpen}>Otevřít</Button>
        {actions}
      </div>
    </div>
  );
}
