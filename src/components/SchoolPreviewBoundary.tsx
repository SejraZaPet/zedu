import { Fragment, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { installSchoolPreviewGuard, type SchoolPreviewScope } from "@/lib/school-preview-scope";

/** Mount school screens only after the presentation scope is established. */
export default function SchoolPreviewBoundary({ enabled, userId, children }: { enabled: boolean; userId: string | null; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!enabled || !userId) return;
    let cancelled = false;
    let restore: (() => void) | undefined;
    setReady(false); setError(false);
    const rawFrom = supabase.from.bind(supabase);
    // Paginate the allowlists: a school with >1,000 students must not be truncated.
    const rows = async (table: "classes" | "profiles" | "practice_diary_weeks", schoolId: string) => {
      const ids: string[] = [];
      for (let offset = 0; ; offset += 500) {
        const result = await rawFrom(table).select("id").eq("school_id", schoolId).order("id").range(offset, offset + 499);
        if (result.error) throw result.error;
        ids.push(...(result.data ?? []).map(row => row.id));
        if ((result.data?.length ?? 0) < 500) return ids;
      }
    };
    void (async () => {
      try {
        const profile = await rawFrom("profiles").select("school_id").eq("id", userId).single();
        if (profile.error) throw profile.error;
        const schoolId = profile.data.school_id;
        const scope: SchoolPreviewScope = { schoolId, classIds: [], profileIds: [], weekIds: [], entryIds: [] };
        if (schoolId) {
          [scope.classIds, scope.profileIds, scope.weekIds] = await Promise.all([rows("classes", schoolId), rows("profiles", schoolId), rows("practice_diary_weeks", schoolId)]);
          for (let start = 0; start < scope.weekIds.length; start += 100) {
            for (let offset = 0; ; offset += 500) {
              const result = await rawFrom("practice_diary_entries").select("id").in("week_id", scope.weekIds.slice(start, start + 100)).order("id").range(offset, offset + 499);
              if (result.error) throw result.error;
              scope.entryIds.push(...(result.data ?? []).map(row => row.id));
              if ((result.data?.length ?? 0) < 500) break;
            }
          }
        }
        if (cancelled) return;
        restore = installSchoolPreviewGuard(supabase, scope);
        setReady(true);
      } catch { if (!cancelled) setError(true); }
    })();
    return () => { cancelled = true; restore?.(); };
  }, [enabled, userId]);
  if (!enabled) return <Fragment key="normal">{children}</Fragment>;
  if (!ready) return <p className="p-6 text-muted-foreground" role={error ? "alert" : "status"}>{error ? "Náhled školy se nepodařilo načíst. Obnovte stránku." : "Načítám náhled Vaší školy…"}</p>;
  return <Fragment key={`school-${userId}`}>{children}</Fragment>;
}