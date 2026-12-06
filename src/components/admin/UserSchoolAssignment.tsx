import { useEffect, useState } from "react";
import { Pencil, School } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import SchoolCombobox from "./SchoolCombobox";
import type { SchoolOption } from "@/lib/user-school";

interface UserSchoolAssignmentProps {
  userId: string;
  userName: string;
  schoolId: string | null;
  schools: SchoolOption[];
  schoolsLoading?: boolean;
  schoolLoadError?: string | null;
  onUpdated: (schoolId: string | null) => void;
}

/** Jednotlivá, potvrzená změna pouze profiles.school_id pro globálního admina. */
const UserSchoolAssignment = ({
  userId,
  userName,
  schoolId,
  schools,
  schoolsLoading = false,
  schoolLoadError = null,
  onUpdated,
}: UserSchoolAssignmentProps) => {
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(schoolId);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelectedSchoolId(schoolId);
    setEditing(false);
    setConfirmOpen(false);
  }, [userId, schoolId]);

  const currentSchool = schools.find((school) => school.id === schoolId) ?? null;
  const selectedSchool = schools.find((school) => school.id === selectedSchoolId) ?? null;
  const unchanged = selectedSchoolId === schoolId;

  const save = async () => {
    setSaving(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .update({ school_id: selectedSchoolId })
        .eq("id", userId)
        .select("id, school_id");

      if (error) {
        toast({
          title: "Školu se nepodařilo změnit",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      if (!data || data.length === 0) {
        toast({
          title: "Škola nebyla změněna",
          description: "Databáze nevrátila změněný profil. Nejpravděpodobněji změnu nepovolila stávající oprávnění nebo účet nemá roli globálního administrátora.",
          variant: "destructive",
        });
        return;
      }

      if (data[0].school_id !== selectedSchoolId) {
        toast({
          title: "Škola nebyla uložena",
          description: "Databáze po uložení vrátila jinou školu, než byla vybrána. Změnu proto nepotvrzuji; zkuste to znovu nebo kontaktujte administrátora.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: selectedSchool ? "Škola byla přiřazena" : "Škola byla odebrána",
        description: selectedSchool
          ? `${userName} je nyní přiřazen ke škole ${selectedSchool.name}.`
          : `${userName} nyní nemá přiřazenou školu.`,
      });
      setConfirmOpen(false);
      setEditing(false);
      onUpdated(selectedSchoolId);
    } catch (error) {
      toast({
        title: "Školu se nepodařilo změnit",
        description: (error as { message?: string })?.message || "Neočekávaná chyba při ukládání.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-3 rounded-lg border border-border p-3" aria-labelledby="assigned-school-heading">
      <div className="flex items-center gap-2">
        <School className="h-4 w-4 text-muted-foreground" />
        <h3 id="assigned-school-heading" className="text-sm font-medium">Přiřazená škola</h3>
      </div>

      {schoolLoadError && (
        <p role="alert" className="text-sm text-destructive">
          Školy se nepodařilo načíst: {schoolLoadError}
        </p>
      )}

      {editing ? (
        <div className="space-y-3">
          <SchoolCombobox
            schools={schools}
            value={selectedSchoolId}
            onValueChange={(nextSchoolId) => setSelectedSchoolId(nextSchoolId)}
            loading={schoolsLoading}
            disabled={saving || Boolean(schoolLoadError)}
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => {
                setSelectedSchoolId(schoolId);
                setEditing(false);
              }}
            >
              Zrušit
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving || unchanged || Boolean(schoolLoadError)}
              onClick={() => setConfirmOpen(true)}
            >
              Uložit školu
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 break-words text-sm text-muted-foreground">
            {schoolsLoading ? "Načítání školy…" : currentSchool?.name ?? "Bez školy"}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="mr-2 h-3.5 w-3.5" />
            Změnit/přiřadit školu
          </Button>
        </div>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={(open) => !saving && setConfirmOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Potvrdit změnu školy?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedSchool
                ? `Uživatel ${userName} bude přiřazen ke škole ${selectedSchool.name}. Změní se pouze tento jediný profil.`
                : `Uživateli ${userName} bude odebrána přiřazená škola. Změní se pouze tento jediný profil.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Zrušit</AlertDialogCancel>
            <AlertDialogAction disabled={saving} onClick={() => void save()}>
              {saving ? "Ukládání…" : "Potvrdit a uložit"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};

export default UserSchoolAssignment;
