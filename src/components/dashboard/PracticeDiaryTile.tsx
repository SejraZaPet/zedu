import { useEffect, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import TeacherDashboardTile from "./TeacherDashboardTile";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { usePracticeAccess } from "@/hooks/usePracticeAccess";
import { practiceFieldLabel, practiceToday, showPracticeDiary } from "@/lib/practice-permissions";
import { loadPracticeReviewQueue } from "@/lib/practice-data";

export default function PracticeDiaryTile() {
  const { role } = useAuth();
  const { access, periods, loading, error, reload } = usePracticeAccess();
  const [count, setCount] = useState<number | null>(null);
  const ids = access.managed_class_ids.join(",");
  const visible = !loading && !error && showPracticeDiary(role, access, periods, practiceToday());
  useEffect(() => {
    setCount(null);
    if (!visible || !ids) return;
    let cancelled = false;
    const refresh = () => void loadPracticeReviewQueue(ids.split(",")).then(rows => { if (!cancelled) setCount(rows.filter(row => !row.reviewed).length); }).catch(() => { if (!cancelled) setCount(null); });
    refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [visible, ids]);
  if (error) return <div role="alert" className="col-span-full flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><span>{error}</span><Button variant="outline" size="sm" onClick={() => void reload()}>Zkusit znovu</Button></div>;
  if (!visible) return null;
  return <TeacherDashboardTile id="practice-diary" icon={ClipboardCheck} title="Kontrola deníku praxe" count={count} countLabel="počet čekajících týdnů za posledních 90 dnů" description={access.lead_field_keys.length ? [...new Set(access.lead_field_keys.map(f => practiceFieldLabel(f.field_key)))].join(" · ") : "Praxe a odborný výcvik"} to="/ucitel/digitalni-denik" tone="practice" />;
}