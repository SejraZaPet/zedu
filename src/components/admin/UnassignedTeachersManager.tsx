import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { useStaffPermissions } from "@/hooks/useStaffPermissions";
import SchoolCombobox from "./SchoolCombobox";
import type { SchoolOption } from "@/lib/user-school";

interface TeacherRow {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  /** Volný text školy zadaný při registraci */
  school: string | null;
}

const UnassignedTeachersManager = () => {
  const { isAdmin: isRealAdmin } = useStaffPermissions();
  const [teachers, setTeachers] = useState<TeacherRow[]>([]);
  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [schoolLoadError, setSchoolLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    const [profRes, schoolRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, first_name, last_name, email, school")
        .is("school_id", null)
        .order("last_name"),
      supabase.from("schools").select("id, name").order("name"),
    ]);
    const profileRows = (profRes.data as TeacherRow[] | null) ?? [];
    const ids = profileRows.map((profile) => profile.id);
    let teacherIds = new Set<string>();
    if (ids.length) {
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", ids)
        .in("role", ["teacher", "lektor"]);
      teacherIds = new Set((roles ?? []).map((role: { user_id: string }) => role.user_id));
    }
    setTeachers(profileRows.filter((profile) => teacherIds.has(profile.id)));
    setSchools((schoolRes.data as SchoolOption[]) ?? []);
    setSchoolLoadError(schoolRes.error?.message ?? profRes.error?.message ?? null);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter((t) =>
      [t.first_name, t.last_name, t.email, t.school].some((v) => (v ?? "").toLowerCase().includes(q)),
    );
  }, [teachers, search]);

  const assign = async (teacherId: string, school: SchoolOption) => {
    if (!isRealAdmin) return;
    setSavingId(teacherId);
    const { data, error } = await supabase
      .from("profiles")
      .update({ school_id: school.id })
      .eq("id", teacherId)
      .select("id");
    setSavingId(null);

    if (error) {
      toast({ title: "Přiřazení selhalo", description: error.message, variant: "destructive" });
      return;
    }
    if (!data || data.length === 0) {
      toast({
        title: "Učitel nebyl přiřazen",
        description: "Stávající oprávnění změnu tohoto profilu nepovolila.",
        variant: "destructive",
      });
      return;
    }

    toast({ title: "Učitel přiřazen ke škole", description: school.name });
    await load();
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-heading text-xl">Nepřiřazení učitelé</h2>
        <p className="text-sm text-muted-foreground">
          Učitelé a lektoři, kteří ještě nejsou navázaní na žádnou školu v systému.
        </p>
      </div>

      <Card className="p-4">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Hledat podle jména, e-mailu nebo zadané školy…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </Card>

      {schoolLoadError && (
        <Card className="p-4 text-sm text-destructive" role="alert">
          Školy nebo uživatele se nepodařilo načíst: {schoolLoadError}
        </Card>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Načítání…</p>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          Žádní nepřiřazení učitelé.
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((teacher) => (
            <Card key={teacher.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {`${teacher.first_name ?? ""} ${teacher.last_name ?? ""}`.trim() || "Bez jména"}
                </p>
                <p className="break-all text-xs text-muted-foreground">
                  {teacher.email ?? "—"}
                  {teacher.school ? ` · uvedená škola: ${teacher.school}` : ""}
                </p>
              </div>
              {isRealAdmin ? (
                <div className="w-full sm:w-80">
                  <SchoolCombobox
                    schools={schools}
                    value={null}
                    onValueChange={(schoolId, school) => {
                      if (schoolId && school) void assign(teacher.id, school);
                    }}
                    disabled={savingId === teacher.id || Boolean(schoolLoadError)}
                    loading={savingId === teacher.id}
                    allowNoSchool={false}
                    triggerLabel={savingId === teacher.id ? "Přiřazování…" : "Přiřadit ke škole"}
                    ariaLabel={`Přiřadit uživatele ${teacher.first_name ?? ""} ${teacher.last_name ?? ""} ke škole`}
                  />
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Přiřadit školu může pouze globální administrátor.</p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default UnassignedTeachersManager;
