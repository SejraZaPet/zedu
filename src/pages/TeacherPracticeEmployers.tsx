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
  return <div className="practice-visual flex min-h-screen flex-col bg-background"><SiteHeader />
    <main className="container mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-28">
      <Button variant="ghost" asChild><Link to="/ucitel/digitalni-denik"><ArrowLeft />Deník praxe</Link></Button>
      <header className="practice-hero mb-6 mt-5"><p className="practice-eyebrow">Digitální deník</p><h1 className="practice-title">Zaměstnavatelé</h1><p className="mt-2 text-muted-foreground">Pracoviště, kontakty a spolupráce pro vaše obory.</p></header>
      {loading ? <p role="status">Načítám oprávnění…</p> : error ? <p role="alert" className="text-destructive">{error}</p> : canManagePracticeEmployers(role, access) ? <PracticeEmployersManager /> : <p className="practice-card mt-5 text-muted-foreground">Ke správě zaměstnavatelů nemáte oprávnění.</p>}
    </main><SiteFooter /></div>;
}
