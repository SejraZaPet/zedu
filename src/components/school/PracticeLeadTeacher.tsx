import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  PRACTICE_FIELDS,
  practiceToday,
  practiceFieldLabel,
} from "@/lib/practice-permissions";
import { leadDiff, leadFields } from "@/lib/practice-lead-diff";
import type { PracticeRoleRow } from "@/lib/practice-data";
import { czDate } from "@/lib/practice-date-format";
export default function PracticeLeadTeacher({
  teacher,
  name,
  schoolId,
  actor,
  rows,
  onChanged,
}: {
  teacher: string;
  name: string;
  schoolId: string;
  actor: string;
  rows: PracticeRoleRow[];
  onChanged: () => Promise<unknown>;
}) {
  const today = practiceToday();
  const [selected, setSelected] = useState<string[]>(() =>
    rows
      .filter(
        (r) =>
          r.user_id === teacher &&
          r.role_kind === "practice_lead" &&
          (!r.valid_to || r.valid_to >= today),
      )
      .flatMap((r) => (r.field_key ? [r.field_key] : [])),
  );
  const [from, setFrom] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState(false);
  const save = async (approved = false) => {
    setError("");
    setNotice("");
    try {
      const diff = leadDiff(rows, teacher, selected, today, from);
      if (diff.end.length && !approved) {
        setConfirm(true);
        return;
      }
      setBusy(true);
      for (const end of diff.end) {
        const r = await supabase
          .from("school_staff_roles")
          .update({ valid_to: end.valid_to })
          .eq("id", end.id)
          .eq("school_id", schoolId)
          .eq("user_id", teacher)
          .is("valid_to", null)
          .select("id");
        if (r.error || r.data?.length !== 1)
          throw new Error(
            "Ukončení se nezdařilo nebo se přiřazení změnilo. Obnovte přehled před dalším uložením.",
          );
      }
      if (diff.add.length) {
        const r = await supabase
          .from("school_staff_roles")
          .insert(
            diff.add.map((field_key) => ({
              school_id: schoolId,
              user_id: teacher,
              role_kind: "practice_lead",
              field_key,
              valid_from: from,
              granted_by: actor,
            })),
          );
        if (r.error)
          throw new Error(
            "Nové obory se nepodařilo přiřadit. Část změn již mohla být uložena; obnovte přehled.",
          );
      }
      setConfirm(false);
      await onChanged();
      setNotice("Obory byly uloženy.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Uložení selhalo.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="border-b border-border py-5 space-y-4 min-w-0">
      <h4 className="font-semibold break-words">{name}</h4>
      <div className="flex flex-wrap gap-2">
        {leadFields(rows, teacher, today).map((f) => (
          <Badge key={f} variant="outline">
            {practiceFieldLabel(f)}
          </Badge>
        ))}
      </div>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Obory Vedoucího OV · {name}</legend>
        {PRACTICE_FIELDS.map((f) => (
          <Label
            key={f.value}
            htmlFor={`${teacher}-${f.value}`}
            className="flex gap-2 items-center"
          >
            <Checkbox
              id={`${teacher}-${f.value}`}
              checked={selected.includes(f.value)}
              onCheckedChange={(v) =>
                setSelected((prev) =>
                  v === true
                    ? [...new Set([...prev, f.value])]
                    : prev.filter((x) => x !== f.value),
                )
              }
            />
            {f.label}
          </Label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <Label htmlFor={`lead-from-${teacher}`}>Nové obory platí od</Label>
          <Input
            id={`lead-from-${teacher}`}
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            disabled={busy}
          />
        </div>
        <Button disabled={busy} onClick={() => void save()}>
          Uložit
        </Button>
      </div>
      {rows
        .filter((r) => r.user_id === teacher && r.role_kind === "practice_lead")
        .map((r) => (
          <p key={r.id} className="text-sm text-muted-foreground">
            {practiceFieldLabel(r.field_key ?? "")} · {czDate(r.valid_from)} –{" "}
            {czDate(r.valid_to) ?? "bez konce"}
          </p>
        ))}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ukončit odebrané obory?</AlertDialogTitle>
            <AlertDialogDescription>
              Starší přiřazení skončí včera; dnešní skončí dnes a práva platí do
              konce dne. Historie zůstane zachována.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Zrušit</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                void save(true);
              }}
            >
              Potvrdit odebrání
            </AlertDialogAction>
          </AlertDialogFooter>
          {error && <p role="alert">{error}</p>}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
