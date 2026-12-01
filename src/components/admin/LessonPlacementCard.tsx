import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { AlertTriangle, Check, ChevronsUpDown, MapPin, Plus, Trash2 } from "lucide-react";

/**
 * Sdílený vzhled umístění lekce (pouze prezentace). Data, ukládání a validaci
 * řeší volající editor (LessonAssignments / LessonPlacementEditor).
 */
export type PlacementAudience = "grade" | "class" | "group";
export type PlacementTerm = "full_year" | "first_half" | "second_half";
export interface PlacementOption { value: string; label: string }
export interface PlacementTargetOption { id: string; name: string; hint?: string | null }

const menuClass = "min-w-[18rem] max-w-[calc(100vw-2rem)]";
const fieldLabel = "text-[10px] text-muted-foreground";
const trigger = "h-8 text-xs mt-0.5";

export const toLocalInput = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fromLocalInput = (v: string): string | null => {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d.toISOString();
};

interface SectionProps {
  onAdd: () => void;
  isEmpty: boolean;
  children?: ReactNode;
  footer?: ReactNode;
}

export const LessonPlacementsSection = ({ onAdd, isEmpty, children, footer }: SectionProps) => (
  <section className="border-t border-border pt-4" aria-label="Umístění lekce">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <Label className="flex items-center gap-2 text-sm font-semibold">
        <MapPin className="h-4 w-4 text-primary" />
        Umístění lekce
      </Label>
      <Button type="button" size="sm" variant="outline" onClick={onAdd}>
        <Plus className="mr-1 h-4 w-4" />Přidat umístění
      </Button>
    </div>
    {isEmpty ? (
      <p className="rounded-md border border-dashed border-border py-3 text-center text-xs text-muted-foreground">
        Zatím žádné umístění. Přidejte, kam tato lekce patří.
      </p>
    ) : (
      <div className="space-y-3">{children}</div>
    )}
    {footer}
  </section>
);

interface SelectFieldProps {
  value: string;
  options: PlacementOption[];
  onChange: (v: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export interface LessonPlacementCardProps {
  subject: SelectFieldProps;
  grade: SelectFieldProps;
  topic: SelectFieldProps;
  audience: PlacementAudience;
  onAudienceChange: (a: PlacementAudience) => void;
  targetOptions: PlacementTargetOption[];
  targetId: string | null | undefined;
  onTargetSelect: (id: string) => void;
  targetPickerOpen: boolean;
  onTargetPickerOpenChange: (open: boolean) => void;
  term: PlacementTerm;
  onTermChange: (t: PlacementTerm) => void;
  scopeAllGrades: boolean;
  onScopeChange: (all: boolean) => void;
  status: string;
  onStatusChange: (s: string) => void;
  scheduledAt: string | null | undefined;
  onScheduledAtChange: (iso: string | null) => void;
  onRemove: () => void;
  conflictHint?: string | null;
}

const labelOf = (f: SelectFieldProps) => f.options.find((o) => o.value === f.value)?.label;

const Field = ({ label, f }: { label: string; f: SelectFieldProps }) => (
  <div className="min-w-0">
    <Label className={fieldLabel}>{label}</Label>
    <Select value={f.value} onValueChange={f.onChange} disabled={f.disabled}>
      <SelectTrigger className={trigger} aria-label={label}><SelectValue placeholder={f.placeholder} /></SelectTrigger>
      <SelectContent className={menuClass}>
        {f.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  </div>
);

export const LessonPlacementCard = (p: LessonPlacementCardProps) => {
  const subjectLabel = labelOf(p.subject) ?? p.subject.value;
  const gradeLabel = labelOf(p.grade);
  const topicLabel = labelOf(p.topic);
  const kind = p.audience === "class" ? "Třída" : "Skupina";
  const selectedTarget = p.targetOptions.find((o) => o.id === p.targetId);
  const conflict = !!p.conflictHint;

  return (
    <div
      data-testid="lesson-placement-card"
      className={`space-y-2 rounded-lg border p-3 ${conflict ? "border-destructive bg-destructive/5" : "border-border bg-muted/20"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {subjectLabel && <Badge variant="outline" className="text-[10px]">{subjectLabel}</Badge>}
          {gradeLabel && (<><span className="text-[10px] text-muted-foreground">→</span><Badge variant="outline" className="text-[10px]">{gradeLabel}</Badge></>)}
          {topicLabel && (<><span className="text-[10px] text-muted-foreground">→</span><Badge variant="secondary" className="max-w-full truncate text-[10px]">{topicLabel}</Badge></>)}
          {conflict && (
            <span title={p.conflictHint!} aria-label={p.conflictHint!} role="img" className="ml-1">
              <AlertTriangle className="h-4 w-4 text-destructive" />
            </span>
          )}
        </div>
        <Button type="button" size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={p.onRemove} aria-label="Odebrat umístění">
          <Trash2 className="h-3.5 w-3.5 text-destructive" />
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,0.8fr)_minmax(0,1.5fr)]">
        <Field label="Předmět" f={p.subject} />
        <Field label="Ročník" f={p.grade} />
        <Field label="Téma" f={p.topic} />
      </div>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
        <div className="min-w-0">
          <Label className={fieldLabel}>Komu zobrazit</Label>
          <Select value={p.audience} onValueChange={(v: PlacementAudience) => p.onAudienceChange(v)}>
            <SelectTrigger className={trigger} aria-label="Komu zobrazit"><SelectValue /></SelectTrigger>
            <SelectContent className={menuClass}>
              <SelectItem value="grade">Celému ročníku</SelectItem>
              <SelectItem value="class">Konkrétní třídě</SelectItem>
              <SelectItem value="group">Skupině</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {p.audience !== "grade" && (
          <div className="min-w-0">
            <Label className={fieldLabel}>{kind}</Label>
            <Popover modal open={p.targetPickerOpen} onOpenChange={p.onTargetPickerOpenChange}>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" role="combobox" aria-label={kind} className="mt-0.5 h-8 w-full justify-between px-3 text-xs font-normal">
                  <span className="truncate">{selectedTarget?.name ?? `Vybrat ${p.audience === "class" ? "třídu" : "skupinu"}…`}</span>
                  <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[min(32rem,calc(100vw-2rem))] p-0" align="start">
                <Command>
                  <CommandInput placeholder={p.audience === "class" ? "Hledat třídu…" : "Hledat skupinu…"} />
                  <CommandList>
                    <CommandEmpty>{p.audience === "class" ? "Žádná vlastní třída nenalezena." : "Žádná vlastní skupina nenalezena."}</CommandEmpty>
                    <CommandGroup>
                      {p.targetOptions.map((o) => (
                        <CommandItem key={o.id} value={`${o.name} ${o.id}`} onSelect={() => { p.onTargetSelect(o.id); p.onTargetPickerOpenChange(false); }}>
                          <Check className={`mr-2 h-4 w-4 ${p.targetId === o.id ? "opacity-100" : "opacity-0"}`} />
                          <span className="truncate">{o.name}</span>
                          {o.hint && <span className="ml-auto pl-2 text-xs text-muted-foreground">{o.hint}</span>}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
        )}

        <div className="min-w-0">
          <Label className={fieldLabel}>Období</Label>
          <Select value={p.term} onValueChange={(v: PlacementTerm) => p.onTermChange(v)}>
            <SelectTrigger className={trigger} aria-label="Období"><SelectValue /></SelectTrigger>
            <SelectContent className={menuClass}>
              <SelectItem value="full_year">Celý školní rok</SelectItem>
              <SelectItem value="first_half">1. pololetí</SelectItem>
              <SelectItem value="second_half">2. pololetí</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0">
          <Label className={fieldLabel}>Rozsah platnosti</Label>
          <Select value={p.scopeAllGrades ? "all" : "single"} onValueChange={(v) => p.onScopeChange(v === "all")}>
            <SelectTrigger className={trigger} aria-label="Rozsah platnosti"><SelectValue /></SelectTrigger>
            <SelectContent className={menuClass}>
              <SelectItem value="single">Jeden ročník</SelectItem>
              <SelectItem value="all">Celé studium oboru</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 border-t border-border/50 pt-1 sm:grid-cols-2">
        <div className="min-w-0">
          <Label className={fieldLabel}>Stav publikování</Label>
          <Select value={p.status} onValueChange={p.onStatusChange}>
            <SelectTrigger className={trigger} aria-label="Stav publikování"><SelectValue /></SelectTrigger>
            <SelectContent className={menuClass}>
              <SelectItem value="draft">Koncept</SelectItem>
              <SelectItem value="scheduled">Naplánováno</SelectItem>
              <SelectItem value="published">Publikováno</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {p.status === "scheduled" && (
          <div className="min-w-0">
            <Label className={fieldLabel}>Publikovat v</Label>
            <Input type="datetime-local" aria-label="Publikovat v" value={toLocalInput(p.scheduledAt)}
              onChange={(e) => p.onScheduledAtChange(fromLocalInput(e.target.value))} className={trigger} />
          </div>
        )}
      </div>
    </div>
  );
};
