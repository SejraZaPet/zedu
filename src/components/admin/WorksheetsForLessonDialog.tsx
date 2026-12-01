import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import LessonLinkedItemCard from "@/components/lesson/LessonLinkedItemCard";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Plus, FileText } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export interface WorksheetForLessonItem {
  id: string;
  title: string;
  status: "draft" | "published" | "scheduled" | string;
  updated_at: string;
  item_count?: number;
  teacher_id?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lessonId: string;
  lessonType: "global" | "teacher";
  lessonTitle: string;
  worksheets: WorksheetForLessonItem[];
  onCreateNew: () => void;
}

function statusLabel(status: string) {
  if (status === "published") return { label: "Publikováno", variant: "default" as const };
  if (status === "scheduled") return { label: "Naplánováno", variant: "outline" as const };
  return { label: "Koncept", variant: "secondary" as const };
}

export default function WorksheetsForLessonDialog({
  open,
  onOpenChange,
  lessonTitle,
  worksheets,
  onCreateNew,
}: Props) {
  const navigate = useNavigate();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Pracovní listy k lekci: {lessonTitle}</DialogTitle>
          <DialogDescription>
            Vyber existující pracovní list nebo vytvoř nový.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 overflow-y-auto" style={{ maxHeight: "60vh" }}>
          {worksheets.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="w-10 h-10 mx-auto mb-2 opacity-50" />
              Žádné pracovní listy zatím nejsou napojeny na tuto lekci.
            </div>
          ) : (
            worksheets.map((w) => {
              const s = statusLabel(w.status);
              return (
                <LessonLinkedItemCard
                  key={w.id}
                  title={w.title}
                  badge={s}
                  updatedAt={w.updated_at}
                  countLabel={typeof w.item_count === "number" ? `${w.item_count} otázek` : undefined}
                  onOpen={() => {
                    onOpenChange(false);
                    navigate(`/ucitel/pracovni-listy/${w.id}`);
                  }}
                  actions={
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="outline" aria-label="Další akce">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => toast({ title: "Brzy bude k dispozici" })}>Duplikovat</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={() => toast({ title: "Brzy bude k dispozici" })}>Smazat</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  }
                />
              );
            })
          )}
        </div>

        <DialogFooter>
          <Button onClick={onCreateNew} className="w-full sm:w-auto">
            <Plus className="w-4 h-4 mr-2" />
            Vytvořit nový pracovní list
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
