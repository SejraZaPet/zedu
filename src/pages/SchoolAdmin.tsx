import DashboardBanners from "@/components/dashboard/DashboardBanners";
import BannersNewsButton from "@/components/dashboard/BannersNewsButton";
import BannerManager from "@/components/banners/BannerManager";
import { useEffect, useState } from "react";
import { SchoolLeagueCard } from "@/components/school/SchoolLeagueCard";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectLabel, SelectGroup, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { Home, LogOut, School as SchoolIcon, Users, GraduationCap, Plus, ShieldCheck, ShieldOff, Copy, RefreshCw, KeyRound, Palette, Upload, UserMinus, Loader2, LayoutDashboard, FolderOpen } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import SchoolBrandingSection from "@/components/school/SchoolBrandingSection";
import SchoolBulkImportCard from "@/components/school/SchoolBulkImportCard";
import SchoolCreatorSalesCard from "@/components/school/SchoolCreatorSalesCard";
import SchoolLeadershipCard from "@/components/school/SchoolLeadershipCard";
import SchoolLicenseCard from "@/components/school/SchoolLicenseCard";
import SchoolResourcesManager from "@/components/school/SchoolResourcesManager";
import SchoolCurriculumManager from "@/components/school/SchoolCurriculumManager";
import SchoolOverviewTab from "@/components/school/SchoolOverviewTab";
import SchoolEngagementTab from "@/components/school/SchoolEngagementTab";
import SchoolViewSwitcher from "@/components/school/SchoolViewSwitcher";
import PracticePeopleManager from "@/components/school/PracticePeopleManager";
import PracticeEmployersManager from "@/components/school/PracticeEmployersManager";
import SchoolSetupChecklist from "@/components/school/SchoolSetupChecklist";
import { schoolMenu, schoolSection } from "@/lib/school-admin-navigation";
import { moduleStatus } from "@/lib/practice-permissions";

interface SchoolRow { id: string; name: string; registration_code: string | null; }
interface MemberRow {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  status: string;
  roles: string[];
}

const SchoolAdmin = () => {
  const navigate = useNavigate();
  const { user, role, realRole, viewAsRole, status, loading: authLoading, signOut } = useAuth();
  const isSystemAdmin = (realRole === "admin" || role === "admin") && viewAsRole !== "school_admin";
  const [searchParams, setSearchParams] = useSearchParams();
  const [practiceActive, setPracticeActive] = useState(false);
  const [moduleError, setModuleError] = useState(false);
  const practiceVisible = isSystemAdmin || practiceActive;
  const activeSection = schoolSection(searchParams.get("view"), practiceVisible);
  const selectSection = (value: string) => { const next = new URLSearchParams(searchParams); next.set("view", value); setSearchParams(next); };

  const { toast } = useToast();

  const [school, setSchool] = useState<SchoolRow | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!school?.id) return;
    let stale = false;
    const check = async () => {
      const result = await supabase.from("school_modules").select("enabled,active_from,active_to").eq("school_id", school.id).eq("module", "practice_diary").maybeSingle();
      if (stale) return;
      setModuleError(!!result.error);
      setPracticeActive(!result.error && moduleStatus(result.data) === "active");
    };
    void check(); const timer = window.setInterval(() => void check(), 60000);
    return () => { stale = true; window.clearInterval(timer); };
  }, [school?.id]);

  // invite dialog
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invFirst, setInvFirst] = useState("");
  const [invLast, setInvLast] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState<"teacher" | "user">("teacher");
  const [submitting, setSubmitting] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<MemberRow | null>(null);
  const [removing, setRemoving] = useState(false);

  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    email?: string;
    password?: string;
    username?: string;
    studentCode?: string;
    pin?: string;
  } | null>(null);


  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    if (role !== "school_admin" && role !== "admin") {
      // not for this user
      if (role === "teacher" || role === "lektor") navigate("/ucitel");
      else if (role === "rodic") navigate("/rodic");
      else navigate("/student");
      return;
    }
    if (status && status !== "approved") return;
    void load();
    // Depend on user id only: token refresh on window focus replaces the user object and must not reload/unmount the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user?.id, role, status]);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    // school via profile.school_id
    const { data: prof } = await supabase
      .from("profiles")
      .select("school_id")
      .eq("id", user.id)
      .single();
    const schoolId = prof?.school_id;
    if (!schoolId) {
      setSchool(null);
      setMembers([]);
      setLoading(false);
      return;
    }
    const { data: schoolRow } = await supabase
      .from("schools")
      .select("id, name, registration_code")
      .eq("id", schoolId)
      .single();
    setSchool((schoolRow as any) ?? null);

    const { data: profs } = await supabase
      .from("profiles")
      .select("id, email, first_name, last_name, status")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });

    const ids = (profs ?? []).map((p) => p.id);
    let rolesByUser = new Map<string, string[]>();
    if (ids.length) {
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", ids);
      roles?.forEach((r: any) => {
        const arr = rolesByUser.get(r.user_id) ?? [];
        arr.push(r.role);
        rolesByUser.set(r.user_id, arr);
      });
    }
    setMembers(
      (profs ?? []).map((p: any) => ({
        ...p,
        roles: rolesByUser.get(p.id) ?? [],
      }))
    );
    setLoading(false);
  };

  const copyCode = async () => {
    if (!school?.registration_code) return;
    try {
      await navigator.clipboard.writeText(school.registration_code);
      toast({ title: "Zkopírováno", description: `Kód ${school.registration_code} je ve schránce.` });
    } catch {
      toast({ title: "Chyba", description: "Nepodařilo se zkopírovat kód.", variant: "destructive" });
    }
  };

  const copyInviteLink = async () => {
    if (!school?.registration_code) return;
    const url = `${window.location.origin}/auth?role=teacher&skola=${encodeURIComponent(school.registration_code)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Odkaz zkopírován", description: "Pozvánkový odkaz je ve schránce." });
    } catch {
      toast({ title: "Chyba", description: "Nepodařilo se zkopírovat odkaz.", variant: "destructive" });
    }
  };

  const regenerateCode = async () => {
    if (!school) return;
    if (!confirm("Vygenerovat nový registrační kód? Stávající kód přestane fungovat.")) return;
    const { data, error } = await supabase.rpc("regenerate_school_registration_code", { _school_id: school.id });
    if (error) {
      toast({ title: "Chyba", description: error.message, variant: "destructive" });
      return;
    }
    setSchool({ ...school, registration_code: data as string });
    toast({ title: "Nový kód", description: `Registrační kód školy je nyní ${data}.` });
  };

  const inviteUser = async () => {
    if (!school) return;
    if (!invFirst.trim() || !invLast.trim()) {
      toast({ title: "Vyplňte jméno a příjmení", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    // Účet zakládá edge funkce create-school-user pod service-role klíčem.
    // Nepoužíváme veřejný signUp — ten by přepsal session přihlášeného správce školy.
    // Server si sám ověří roli school_admin a použije jeho vlastní school_id.
    const { data, error } = await supabase.functions.invoke("create-school-user", {
      body: {
        first_name: invFirst.trim(),
        last_name: invLast.trim(),
        email: invEmail.trim() || undefined,
        role: invRole,
      },
    });
    setSubmitting(false);

    const result = (data as any)?.results?.[0];
    if (error || (data as any)?.error || !result?.ok) {
      toast({
        title: "Uživatele nelze vytvořit",
        description: result?.error ?? (data as any)?.error ?? error?.message ?? "Neznámá chyba",
        variant: "destructive",
      });
      return;
    }

    setCreatedCredentials({
      name: result.name,
      email: result.email,
      password: result.password,
      username: result.username,
      studentCode: result.student_code,
      pin: result.pin,
    });
    toast({
      title: "Účet vytvořen",
      description: invEmail.trim()
        ? `Přihlašovací údaje jsme poslali na ${result.email}.`
        : "Uživatel nemá e-mail — opište mu údaje ze zobrazené karty.",
    });
    setInvFirst(""); setInvLast(""); setInvEmail(""); setInvRole("teacher");
    setInviteOpen(false);
    load();
  };


  const toggleRole = async (memberId: string, currentRoles: string[], target: "teacher" | "user") => {
    const has = currentRoles.includes(target);
    if (has) {
      const { error } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", memberId)
        .eq("role", target);
      if (error) {
        toast({ title: "Chyba", description: error.message, variant: "destructive" });
        return;
      }
    } else {
      const { error } = await supabase
        .from("user_roles")
        .insert({ user_id: memberId, role: target });
      if (error) {
        toast({ title: "Chyba", description: error.message, variant: "destructive" });
        return;
      }
    }
    load();
  };

  const confirmRemoveFromSchool = async () => {
    if (!pendingRemove) return;
    setRemoving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ school_id: null })
      .eq("id", pendingRemove.id);
    setRemoving(false);
    if (error) {
      toast({ title: "Odebrání se nezdařilo", description: error.message, variant: "destructive" });
      return;
    }
    toast({
      title: "Uživatel odebrán ze školy",
      description: `${pendingRemove.first_name} ${pendingRemove.last_name} už není napojen na školu. Účet zůstává zachován.`,
    });
    setPendingRemove(null);
    load();
  };


  if ((authLoading || loading) && !school) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Načítání…
      </div>
    );
  }

  if (!school) {
    return (
      <div className="min-h-screen bg-background">
        <Header onLogout={async () => { await signOut(); navigate("/"); }} />
        <main className="container mx-auto max-w-2xl px-4 py-12">
          <div className="text-center mb-6">
            <SchoolIcon className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <h2 className="font-heading text-xl mb-2">Nemáte přiřazenou školu</h2>
            <p className="text-muted-foreground text-sm">
              Zadejte registrační kód školy{isSystemAdmin ? " nebo si školu vyberte ze seznamu" : ""} a panel se
              ihned otevře.
            </p>
          </div>
          {user && <NoSchoolPanel isSystemAdmin={isSystemAdmin} userId={user.id} onAssigned={load} />}
        </main>
      </div>
    );
  }


  const teachers = members.filter((m) => m.roles.includes("teacher"));
  const students = members.filter((m) => m.roles.includes("user") && !m.roles.includes("teacher"));

  return (
    <div className="min-h-screen bg-background">
      <Header onLogout={async () => { await signOut(); navigate("/"); }} schoolName={school.name} />
      <main className="container mx-auto max-w-7xl px-4 py-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-heading text-2xl">{school.name}</h1>
            <p className="text-sm text-muted-foreground">Správa školy ({members.length} uživatelů)</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" asChild>
              <Link to="/ucitel/tridy">
                <FolderOpen className="w-4 h-4 mr-1" /> Třídy
              </Link>
            </Button>
            <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="w-4 h-4 mr-1" /> Pozvat uživatele</Button>
              </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Pozvat učitele nebo studenta</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div><Label>Jméno</Label><Input value={invFirst} onChange={(e) => setInvFirst(e.target.value)} /></div>
                  <div><Label>Příjmení</Label><Input value={invLast} onChange={(e) => setInvLast(e.target.value)} /></div>
                </div>
                <div><Label>E-mail *</Label><Input type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} /></div>
                <div>
                  <Label>Role</Label>
                  <div className="flex gap-2 mt-1">
                    <Button type="button" variant={invRole === "teacher" ? "default" : "outline"} size="sm" onClick={() => setInvRole("teacher")}>Učitel</Button>
                    <Button type="button" variant={invRole === "user" ? "default" : "outline"} size="sm" onClick={() => setInvRole("user")}>Student</Button>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setInviteOpen(false)}>Zrušit</Button>
                <Button onClick={inviteUser} disabled={submitting}>Pozvat</Button>
              </DialogFooter>
            </DialogContent>
           </Dialog>
          </div>
        </div>

        {/* Registration code card */}
        <div className="lg:hidden mb-5"><Label htmlFor="school-section">Sekce správy školy</Label><Select value={activeSection} onValueChange={selectSection}><SelectTrigger id="school-section" className="w-full"><SelectValue /></SelectTrigger><SelectContent>{schoolMenu(practiceVisible).map(group => <SelectGroup key={group.label}><SelectLabel>{group.label}</SelectLabel>{group.items.map(item => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectGroup>)}</SelectContent></Select></div>
        {activeSection === "overview" && <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-primary" /> Registrační kód školy
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1">
              <div className="font-mono text-2xl tracking-[0.4em] font-bold bg-muted/50 border border-border rounded-lg px-4 py-3 inline-block">
                {school.registration_code ?? "—"}
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Učitelé tento kód zadají při registraci a budou automaticky přiřazeni k vaší škole.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={copyCode} disabled={!school.registration_code}>
                <Copy className="w-4 h-4 mr-1" /> Kopírovat kód
              </Button>
              <Button variant="outline" size="sm" onClick={copyInviteLink} disabled={!school.registration_code}>
                <Copy className="w-4 h-4 mr-1" /> Kopírovat pozvánkový odkaz
              </Button>
              <Button variant="outline" size="sm" onClick={regenerateCode}>
                <RefreshCw className="w-4 h-4 mr-1" /> Regenerovat
              </Button>
            </div>
          </CardContent>
        </Card>}

        {createdCredentials && (
          <Card className="mb-6 border-primary/40">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Přihlašovací údaje: {createdCredentials.name}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              {createdCredentials.email && <p><strong>E-mail:</strong> {createdCredentials.email}</p>}
              {createdCredentials.username && <p><strong>Uživatelské jméno:</strong> {createdCredentials.username}</p>}
              {createdCredentials.password && (
                <p><strong>Heslo:</strong> <span className="font-mono">{createdCredentials.password}</span></p>
              )}
              {createdCredentials.studentCode && <p><strong>Kód žáka:</strong> {createdCredentials.studentCode}</p>}
              {createdCredentials.pin && <p><strong>PIN:</strong> {createdCredentials.pin}</p>}
              <p className="text-xs text-muted-foreground pt-2">
                Údaje si opište — po zavření karty je znovu nezobrazíme.
              </p>
              <Button variant="outline" size="sm" className="mt-2" onClick={() => setCreatedCredentials(null)}>
                Zavřít
              </Button>
            </CardContent>
          </Card>
        )}

        <DashboardBanners />

        {moduleError && <p role="alert" className="mb-4 text-sm text-destructive">Stav modulu deníku se nepodařilo načíst. Zkuste obnovit stránku.</p>}
        <Tabs value={activeSection} onValueChange={selectSection}>
          <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
            <nav aria-label="Sekce správy školy" className="hidden lg:block space-y-5 border-r border-border pr-4">
              {schoolMenu(practiceVisible).map(group => <div key={group.label}><h2 className="text-xs font-semibold text-muted-foreground mb-2">{group.label}</h2><div className="space-y-1">{group.items.map(item => <Button key={item.id} variant={activeSection === item.id ? "secondary" : "ghost"} className="w-full justify-start text-left whitespace-normal h-auto min-h-10" asChild><Link aria-current={activeSection === item.id ? "page" : undefined} to={`?view=${item.id}`}>{item.label}{item.id === "teachers" ? ` (${teachers.length})` : item.id === "students" ? ` (${students.length})` : ""}</Link></Button>)}</div></div>)}
            </nav>
            <div className="min-w-0">

          <TabsContent value="banners">
            <BannerManager scope="school" schoolId={school.id} />
          </TabsContent>

          <TabsContent value="overview">
            <SchoolSetupChecklist schoolId={school.id} practiceVisible={practiceVisible} />
            <SchoolOverviewTab schoolId={school.id} />
          </TabsContent>

          <TabsContent value="engagement">
            <SchoolEngagementTab schoolId={school.id} />
          </TabsContent>

          <TabsContent value="teachers">
            <MembersTable rows={teachers} onToggleRole={toggleRole} onRemove={setPendingRemove} kind="teacher" />
            <SchoolLeadershipCard schoolId={school.id} />
          </TabsContent>
          <TabsContent value="practice-classes">
            <PracticePeopleManager schoolId={school.id} view="classes" />
          </TabsContent>
          <TabsContent value="practice-leads">
            <PracticePeopleManager schoolId={school.id} view="leads" />
          </TabsContent>
          <TabsContent value="practice-periods">
            <PracticePeopleManager schoolId={school.id} view="periods" />
          </TabsContent>
          <TabsContent value="employers">
            <PracticeEmployersManager schoolId={school.id} />
          </TabsContent>
          <TabsContent value="students">
            <MembersTable rows={students} onToggleRole={toggleRole} onRemove={setPendingRemove} kind="user" />
            <SchoolLeagueCard schoolId={school.id} />
          </TabsContent>

          <TabsContent value="import">
            <SchoolBulkImportCard onImported={load} />
          </TabsContent>

          <TabsContent value="resources">
            <SchoolResourcesManager schoolId={school.id} />
          </TabsContent>

          <TabsContent value="curriculum">
            <SchoolCurriculumManager schoolId={school.id} />
          </TabsContent>

          <TabsContent value="license">
            <SchoolLicenseCard schoolId={school.id} />
          </TabsContent>
          <TabsContent value="sales">
            <SchoolCreatorSalesCard schoolId={school.id} />
          </TabsContent>
          <TabsContent value="branding">
            <SchoolBrandingSection schoolId={school.id} schoolName={school.name} />
          </TabsContent>
          <TabsContent value="school-days"><h2 className="font-heading text-xl">Školní rok a volna</h2><p className="mt-3 text-muted-foreground">Připravuje se.</p></TabsContent>
            </div>
          </div>
        </Tabs>

        <AlertDialog open={!!pendingRemove} onOpenChange={(o) => { if (!o) setPendingRemove(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Odebrat uživatele ze školy?</AlertDialogTitle>
              <AlertDialogDescription>
                {pendingRemove ? `${pendingRemove.first_name} ${pendingRemove.last_name} ztratí napojení na školu ${school.name}. ` : ""}
                Účet i data zůstanou zachovány, ale uživatel přijde o přístup k obsahu školy.
                Zpět to lze vrátit jen ručním opětovným přiřazením.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Zrušit</AlertDialogCancel>
              <AlertDialogAction onClick={(e) => { e.preventDefault(); void confirmRemoveFromSchool(); }} disabled={removing}>
                {removing && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
                Odebrat ze školy
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>

    </div>
  );
};

const Header = ({ onLogout, schoolName }: { onLogout: () => void; schoolName?: string }) => (
  <header className="border-b border-border bg-card">
    <div className="container mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-3 min-h-14 py-3 px-4">
      <h1 className="font-heading text-lg flex items-center gap-2 min-w-0">
        <SchoolIcon className="w-5 h-5" /> Administrace školy {schoolName ? `· ${schoolName}` : ""}
      </h1>
      <div className="flex items-center gap-2">
        <BannersNewsButton />
        <SchoolViewSwitcher />
        <Button size="sm" variant="ghost" asChild><a href="/"><Home className="w-4 h-4 mr-1" /> Web</a></Button>
        <Button size="sm" variant="ghost" onClick={onLogout}><LogOut className="w-4 h-4 mr-1" /> Odhlásit</Button>
      </div>
    </div>
  </header>
);

const MembersTable = ({
  rows, onToggleRole, onRemove, kind,
}: {
  rows: MemberRow[];
  onToggleRole: (id: string, roles: string[], target: "teacher" | "user") => void;
  onRemove: (member: MemberRow) => void;
  kind: "teacher" | "user";
}) => {
  if (rows.length === 0) {
    return <Card><CardContent className="py-8 text-center text-muted-foreground text-sm">Zatím nikdo.</CardContent></Card>;
  }
  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Jméno</TableHead>
              <TableHead>E-mail</TableHead>
              <TableHead>Stav</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="text-right">Akce</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="font-medium">{m.first_name} {m.last_name}</TableCell>
                <TableCell className="text-muted-foreground text-sm">{m.email}</TableCell>
                <TableCell>
                  <Badge variant={m.status === "approved" ? "default" : "secondary"}>{m.status}</Badge>
                </TableCell>
                <TableCell className="space-x-1">
                  {m.roles.map((r) => <Badge key={r} variant="outline">{r}</Badge>)}
                </TableCell>
                <TableCell className="text-right space-x-1">
                  {kind === "user" ? (
                    <Button size="sm" variant="outline" onClick={() => onToggleRole(m.id, m.roles, "teacher")}>
                      {m.roles.includes("teacher") ? <ShieldOff className="w-4 h-4 mr-1" /> : <ShieldCheck className="w-4 h-4 mr-1" />}
                      {m.roles.includes("teacher") ? "Odebrat učitele" : "Povýšit na učitele"}
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => onToggleRole(m.id, m.roles, "teacher")}>
                      <ShieldOff className="w-4 h-4 mr-1" /> Odebrat učitele
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => onRemove(m)}>
                    <UserMinus className="w-4 h-4 mr-1 text-destructive" /> Odebrat ze školy
                  </Button>

                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};

/**
 * Panel pro uživatele s rolí school_admin/admin, který zatím nemá profiles.school_id.
 * Umožní se napojit registračním kódem; systémový admin si školu vybere ze seznamu.
 */
const NoSchoolPanel = ({
  isSystemAdmin,
  userId,
  onAssigned,
}: {
  isSystemAdmin: boolean;
  userId: string;
  onAssigned: () => void;
}) => {
  const { toast } = useToast();
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [schools, setSchools] = useState<{ id: string; name: string }[]>([]);
  const [selected, setSelected] = useState("");
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    if (!isSystemAdmin) return;
    void (async () => {
      const { data } = await supabase.from("schools").select("id, name").order("name");
      setSchools((data as any[])?.map((s) => ({ id: s.id, name: s.name })) ?? []);
    })();
  }, [isSystemAdmin]);

  const joinByCode = async () => {
    if (!code.trim()) return;
    setJoining(true);
    const { data, error } = await supabase.rpc("join_school_by_code", {
      _code: code.trim(),
      _user_id: userId,
    });
    setJoining(false);
    if (error) {
      toast({ title: "Napojení selhalo", description: error.message, variant: "destructive" });
      return;
    }
    if (!data) {
      toast({
        title: "Kód nenalezen",
        description: "Zkontrolujte registrační kód školy a zkuste to znovu.",
        variant: "destructive",
      });
      return;
    }
    toast({ title: "Napojeno", description: "Škola byla přiřazena k vašemu účtu." });
    onAssigned();
  };

  const assignSelected = async () => {
    if (!selected) return;
    setAssigning(true);
    const { error } = await supabase.from("profiles").update({ school_id: selected }).eq("id", userId);
    setAssigning(false);
    if (error) {
      toast({ title: "Přiřazení selhalo", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Škola přiřazena" });
    onAssigned();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-primary" /> Registrační kód školy
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <Label htmlFor="school-join-code">Kód od vaší školy</Label>
            <Input
              id="school-join-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="např. ABC12345"
              className="font-mono tracking-widest mt-1"
            />
          </div>
          <Button onClick={joinByCode} disabled={joining || !code.trim()}>
            {joining && <Loader2 className="w-4 h-4 mr-1 animate-spin" />} Napojit se
          </Button>
        </CardContent>
      </Card>

      {isSystemAdmin && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <SchoolIcon className="w-4 h-4 text-primary" /> Vybrat existující školu
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <Label htmlFor="school-select">Škola</Label>
              <select
                id="school-select"
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
                className="mt-1 w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">— vyberte školu —</option>
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <Button onClick={assignSelected} disabled={assigning || !selected}>
              {assigning && <Loader2 className="w-4 h-4 mr-1 animate-spin" />} Přiřadit
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default SchoolAdmin;

