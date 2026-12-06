import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import PracticeEmployersManager from "@/components/school/PracticeEmployersManager";
import { useAuth } from "@/contexts/AuthContext";
import { usePracticeAccess } from "@/hooks/usePracticeAccess";
import { canManagePracticeEmployers } from "@/lib/practice-teacher";
export default function TeacherPracticeEmployers() {
  const { role } = useAuth();
  const { access, loading, error } = usePracticeAccess();
  return <div className="flex min-h-screen flex-col bg-background"><SiteHeader /><main className="container mx-auto w-full max-w-5xl flex-1 px-4 pb-12 pt-28"><Button variant="ghost" asChild><Link to="/ucitel/digitalni-denik"><ArrowLeft className="mr-2 h-4 w-4" />Digitální deník</Link></Button><h1 className="mt-5 font-heading text-3xl font-bold">Zaměstnavatelé</h1>{loading ? <p role="status">Načítám oprávnění…</p> : error ? <p role="alert" className="text-destructive">{error}</p> : canManagePracticeEmployers(role, access) ? <PracticeEmployersManager /> : <p className="mt-5 text-muted-foreground">Ke správě zaměstnavatelů nemáte oprávnění.</p>}</main><SiteFooter /></div>;
}
