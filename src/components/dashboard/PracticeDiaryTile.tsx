import { BookOpen } from "lucide-react";
import TeacherDashboardTile from "./TeacherDashboardTile";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { usePracticeAccess } from "@/hooks/usePracticeAccess";
import { practiceFieldLabel, practiceToday, showPracticeDiary } from "@/lib/practice-permissions";

export default function PracticeDiaryTile() {
  const { role } = useAuth();
  const { access, periods, loading, error, reload } = usePracticeAccess();
  if (error) return <div role="alert" className="col-span-full flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><span>{error}</span><Button variant="outline" size="sm" onClick={() => void reload()}>Zkusit znovu</Button></div>;
  if (loading || !showPracticeDiary(role, access, periods, practiceToday())) return null;
  return <TeacherDashboardTile id="practice-diary" icon={BookOpen} title={access.managed_class_ids.length ? "Deník a kontrola" : "Digitální deník"} description={access.lead_field_keys.length ? [...new Set(access.lead_field_keys.map(f => practiceFieldLabel(f.field_key)))].join(" · ") : "Praxe a odborný výcvik"} to="/ucitel/digitalni-denik" tone="classes" />;
}