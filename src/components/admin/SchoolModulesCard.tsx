import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save } from "lucide-react";
import { MODULE_STATUS_LABELS, moduleStatus, pragueDateTime, pragueInputToIso } from "@/lib/practice-permissions";
import { practiceError, type PracticeModuleRow } from "@/lib/practice-data";

export default function SchoolModulesCard({ schoolId }: { schoolId: string }) {
  const { user } = useAuth();
  const [row, setRow] = useState<PracticeModuleRow | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [ready, setReady] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError(null); setReady(false);
    try {
      const result = await supabase.from("school_modules").select("*").eq("school_id", schoolId).eq("module", "practice_diary").maybeSingle();
      if (result.error) throw new Error("Moduly školy se nepodařilo načíst. Zkuste to znovu.");
      setRow(result.data); setEnabled(result.data?.enabled ?? false);
      setFrom(result.data?.active_from ? pragueDateTime(result.data.active_from) : "");
      setTo(result.data?.active_to ? pragueDateTime(result.data.active_to) : "");
      setReady(true);
    } catch (e) { setError(practiceError(e)); }
    finally { setLoading(false); }
  }, [schoolId]);
  useEffect(() => { void load(); }, [load]);
  const save = async () => {
    if (!user || !ready) return;
    setSaving(true); setError(null); setSaved(false);
    try {
      const active_from = pragueInputToIso(from), active_to = pragueInputToIso(to);
      if (active_from && active_to && active_to <= active_from) throw new Error("Konec platnosti musí být později než začátek.");
      const result = await supabase.from("school_modules").upsert({ school_id: schoolId, module: "practice_diary", enabled, active_from, active_to, updated_by: user.id, updated_at: new Date().toISOString() }, { onConflict: "school_id,module" }).select("*").single();
      if (result.error) throw new Error("Modul se nepodařilo uložit. Ověřte oprávnění a zkuste to znovu.");
      setRow(result.data); setSaved(true);
    } catch (e) { setError(practiceError(e)); }
    finally { setSaving(false); }
  };
  if (loading) return <p role="status" className="py-6 text-sm text-muted-foreground">Načítám moduly…</p>;
  return <section aria-labelledby="practice-module-title" className="space-y-5 py-2">
    <div className="flex items-center justify-between gap-3"><h3 id="practice-module-title" className="font-heading text-lg">Digitální deník</h3><Badge variant={moduleStatus(row) === "active" ? "default" : "secondary"}>{MODULE_STATUS_LABELS[moduleStatus(row)]}</Badge></div>
    <div className="flex items-center justify-between gap-3"><Label htmlFor="practice-module-enabled">Zapnout modul</Label><Switch id="practice-module-enabled" checked={enabled} disabled={saving} onCheckedChange={v => { setEnabled(v); setSaved(false); }} /></div>
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="min-w-0 space-y-1"><Label htmlFor="practice-module-from">Od (Praha, nepovinné)</Label><Input id="practice-module-from" type="datetime-local" value={from} disabled={saving} onChange={e => { setFrom(e.target.value); setSaved(false); }} /></div>
      <div className="min-w-0 space-y-1"><Label htmlFor="practice-module-to">Do (Praha, nepovinné)</Label><Input id="practice-module-to" type="datetime-local" value={to} disabled={saving} onChange={e => { setTo(e.target.value); setSaved(false); }} /></div>
    </div>
    {error && <div role="alert" className="space-y-2 text-sm text-destructive"><p>{error}</p>{!row && <Button variant="outline" onClick={() => void load()}>Zkusit znovu</Button>}</div>}
    {saved && <p role="status" className="text-sm text-muted-foreground">Nastavení modulu bylo uloženo.</p>}
    <Button onClick={() => void save()} disabled={saving || !user || !ready}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Uložit modul</Button>
  </section>;
}