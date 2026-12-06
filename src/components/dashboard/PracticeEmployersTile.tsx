import { Building2 } from "lucide-react";
import TeacherDashboardTile from "./TeacherDashboardTile";
import { useAuth } from "@/contexts/AuthContext";
import { usePracticeAccess } from "@/hooks/usePracticeAccess";
import { canManagePracticeEmployers } from "@/lib/practice-teacher";
export default function PracticeEmployersTile() {
  const { role } = useAuth();
  const { access, loading, error } = usePracticeAccess();
  if (loading || error || !canManagePracticeEmployers(role, access)) return null;
  return <TeacherDashboardTile id="practice-employers" icon={Building2} title="Zaměstnavatelé" description="Správa pracovišť odborné praxe" to="/ucitel/zamestnavatele" tone="employers" />;
}
