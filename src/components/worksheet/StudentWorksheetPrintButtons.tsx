import { useState } from "react";
import { Download, Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { printStudentWorksheet } from "@/lib/worksheet-pdf-export";
import type { WorksheetSpec } from "@/lib/worksheet-spec";
import { toast } from "sonner";

interface Props {
  worksheetId: string;
  /** Pokud spec už máme, nenačítá se znovu. */
  spec?: WorksheetSpec | null;
  size?: "sm" | "default";
  compact?: boolean;
  /** Klíč autosave v localStorage — napsaný text z linek se vytiskne. */
  answersStorageKey?: string;
  /** QR odkaz v PDF (např. na úkol). */
  qrPath?: string;
  /** Název listu pro přístupné popisky. */
  title?: string;
}

/** „Stáhnout PDF" a „Vytisknout" — vždy žákovská verze bez klíče a poznámek. */
export default function StudentWorksheetPrintButtons({ worksheetId, spec, size = "sm", compact, answersStorageKey, qrPath, title }: Props) {
  const [busy, setBusy] = useState<"pdf" | "print" | null>(null);

  const run = async (kind: "pdf" | "print") => {
    setBusy(kind);
    try {
      let s = spec ?? null;
      if (!s) {
        const { data, error } = await supabase
          .from("worksheets" as any)
          .select("spec")
          .eq("id", worksheetId)
          .maybeSingle();
        if (error || !data) throw new Error("Pracovní list není dostupný.");
        s = (data as any).spec as WorksheetSpec;
      }
      toast.info(kind === "pdf"
        ? "V okně tisku zvol „Uložit jako PDF“ a vypni „Záhlaví a zápatí“."
        : "Tip: v okně tisku vypni „Záhlaví a zápatí“.");
      let answers: Record<string, unknown> | null = null;
      if (answersStorageKey) {
        try { answers = JSON.parse(localStorage.getItem(answersStorageKey) ?? "null")?.answers ?? null; } catch { answers = null; }
      }
      await printStudentWorksheet(s, worksheetId, answers, qrPath);
    } catch (e: any) {
      toast.error(e?.message || "Tisk se nepodařilo připravit.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Button size={size} variant="ghost" onClick={() => run("pdf")} disabled={!!busy} title="Stáhnout PDF" className="min-h-11" aria-label={title ? `Stáhnout PDF k tisku: ${title}` : undefined}>
        {busy === "pdf" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
        {!compact && <span className="ml-1">Stáhnout PDF</span>}
      </Button>
      <Button size={size} variant="ghost" onClick={() => run("print")} disabled={!!busy} title="Vytisknout" className="min-h-11" aria-label={title ? `Vytisknout: ${title}` : undefined}>
        {busy === "print" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
        {!compact && <span className="ml-1">Vytisknout</span>}
      </Button>
    </>
  );
}
