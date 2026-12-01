import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSubjects } from "@/hooks/useSubjects";
import { LessonPlacementCard, LessonPlacementsSection } from "./LessonPlacementCard";
import { useTeacherClasses } from "@/hooks/useTeacherClasses";
import { useSubjectGroups } from "@/hooks/useSubjectGroups";

export interface Placement {
  id?: string;
  subject_slug: string;
  grade_number: number;
  topic_id: string | null;
  class_id: string | null;
  subject_group_id: string | null;
  school_term: "full_year" | "first_half" | "second_half";
  scope_all_grades: boolean;
  target_type?: Audience;
  status?: string;
  scheduled_publish_at?: string | null;
}

interface TopicOption {
  id: string;
  title: string;
  grade: number;
  subject: string;
}

type Audience = "grade" | "class" | "group";

interface Props {
  lessonId: string | null; // null for new lessons
  placements: Placement[];
  onChange: (placements: Placement[]) => void;
}

const LessonPlacementEditor = ({ lessonId, placements, onChange }: Props) => {
  const { data: subjects = [] } = useSubjects(true);
  const { myClasses } = useTeacherClasses();
  const { groups } = useSubjectGroups();
  const [allTopics, setAllTopics] = useState<TopicOption[]>([]);
  const [targetPicker, setTargetPicker] = useState<number | null>(null);

  useEffect(() => {
    const fetchTopics = async () => {
      const topicsRes = await supabase.from("textbook_topics").select("id, title, grade, subject").order("sort_order");
      if (topicsRes.data) setAllTopics(topicsRes.data as TopicOption[]);
    };
    fetchTopics();
  }, []);

  // Load existing placements when editing. An empty result must clear stale
  // editor state when the sheet switches between lessons.
  useEffect(() => {
    if (!lessonId) return;
    const loadPlacements = async () => {
      const { data } = await supabase
        .from("lesson_placements")
        .select("*")
        .eq("lesson_id", lessonId);
      if (data) {
        onChange(data.map((p: any) => ({
          id: p.id,
          subject_slug: p.subject_slug,
          grade_number: p.grade_number,
          topic_id: p.topic_id,
          class_id: p.class_id,
          subject_group_id: p.subject_group_id ?? null,
          school_term: p.school_term ?? "full_year",
          scope_all_grades: p.scope_all_grades ?? false,
          target_type: p.class_id ? "class" : p.subject_group_id ? "group" : "grade",
          status: p.status ?? "published",
          scheduled_publish_at: p.scheduled_publish_at ?? null,
        })));
      }
    };
    loadPlacements();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  const addPlacement = () => {
    const firstSubject = subjects[0];
    const firstGrade = firstSubject?.grades[0];
    onChange([...placements, {
      subject_slug: firstSubject?.slug ?? "",
      grade_number: firstGrade?.grade_number ?? 1,
      topic_id: null,
      class_id: null,
      subject_group_id: null,
      school_term: "full_year",
      scope_all_grades: false,
      target_type: "grade",
      status: "published",
      scheduled_publish_at: null,
    }]);
  };

  const removePlacement = (index: number) => {
    onChange(placements.filter((_, i) => i !== index));
  };

  const updatePlacement = (index: number, updates: Partial<Placement>) => {
    const updated = [...placements];
    updated[index] = { ...updated[index], ...updates };
    // Reset topic if subject or grade changed
    if (updates.subject_slug !== undefined || updates.grade_number !== undefined) {
      updated[index].topic_id = null;
    }
    onChange(updated);
  };

  const getGradesForSubject = (slug: string) => {
    return subjects.find(s => s.slug === slug)?.grades ?? [];
  };

  const getTopicsForSubjectGrade = (slug: string, grade: number) => {
    return allTopics.filter(t => t.subject === slug && t.grade === grade);
  };

  const getAudience = (placement: Placement): Audience => {
    if (placement.target_type) return placement.target_type;
    if (placement.class_id) return "class";
    if (placement.subject_group_id) return "group";
    return "grade";
  };

  const setAudience = (index: number, audience: Audience) => {
    updatePlacement(index, {
      target_type: audience,
      class_id: audience === "class" ? placements[index].class_id : null,
      subject_group_id: audience === "group" ? placements[index].subject_group_id : null,
    });
  };

  return (
    <LessonPlacementsSection onAdd={addPlacement} isEmpty={placements.length === 0}>
      {placements.map((p, i) => {
        const availableGrades = getGradesForSubject(p.subject_slug);
        const availableTopics = getTopicsForSubjectGrade(p.subject_slug, p.grade_number);
        const audience = getAudience(p);
        const targetOptions = audience === "class" ? myClasses : groups;
        const gradeOptions = availableGrades.map((g) => ({ value: String(g.grade_number), label: g.label }));
        if (!gradeOptions.some((g) => g.value === String(p.grade_number))) {
          gradeOptions.push({ value: String(p.grade_number), label: `${p.grade_number}. ročník` });
        }
        return (
          <LessonPlacementCard
            key={i}
            subject={{
              value: p.subject_slug,
              options: subjects.map((s) => ({ value: s.slug, label: s.label })),
              placeholder: "Předmět",
              onChange: (v) => updatePlacement(i, { subject_slug: v, grade_number: getGradesForSubject(v)[0]?.grade_number ?? 1 }),
            }}
            grade={{
              value: String(p.grade_number),
              options: gradeOptions,
              placeholder: "Ročník",
              onChange: (v) => updatePlacement(i, { grade_number: Number(v) }),
            }}
            topic={{
              value: p.topic_id ?? "__none__",
              options: [
                { value: "__none__", label: "— Bez tématu —" },
                ...availableTopics.map((t) => ({ value: t.id, label: t.title })),
              ],
              placeholder: "Téma",
              onChange: (v) => updatePlacement(i, { topic_id: v === "__none__" ? null : v }),
            }}
            audience={audience}
            onAudienceChange={(a) => setAudience(i, a)}
            targetOptions={targetOptions.map((o) => ({
              id: o.id,
              name: o.name,
              hint: "field_of_study" in o ? (o as { field_of_study?: string | null }).field_of_study : null,
            }))}
            targetId={audience === "class" ? p.class_id : p.subject_group_id}
            onTargetSelect={(id) => updatePlacement(i, audience === "class"
              ? { class_id: id, subject_group_id: null }
              : { subject_group_id: id, class_id: null })}
            targetPickerOpen={targetPicker === i}
            onTargetPickerOpenChange={(open) => setTargetPicker(open ? i : null)}
            term={p.school_term}
            onTermChange={(v) => updatePlacement(i, { school_term: v })}
            scopeAllGrades={p.scope_all_grades}
            onScopeChange={(all) => updatePlacement(i, { scope_all_grades: all })}
            status={p.status ?? "published"}
            onStatusChange={(v) => updatePlacement(i, {
              status: v,
              scheduled_publish_at: v === "scheduled" ? p.scheduled_publish_at ?? null : null,
            })}
            scheduledAt={p.scheduled_publish_at}
            onScheduledAtChange={(iso) => updatePlacement(i, { scheduled_publish_at: iso })}
            onRemove={() => removePlacement(i)}
          />
        );
      })}
    </LessonPlacementsSection>
  );
};

export default LessonPlacementEditor;

// Helper to save placements after lesson save
export const savePlacements = async (lessonId: string, placements: Placement[]) => {
  const incompleteTarget = placements.find((p) =>
    (p.target_type === "class" && !p.class_id)
    || (p.target_type === "group" && !p.subject_group_id)
  );
  if (incompleteTarget) throw new Error("Vyberte konkrétní třídu nebo skupinu.");

  // Delete existing placements only after client-side validation succeeds.
  const { error: deleteError } = await supabase.from("lesson_placements").delete().eq("lesson_id", lessonId);
  if (deleteError) throw deleteError;

  if (placements.length === 0) return;

  // Insert new placements
  const rows = placements.map(p => ({
    lesson_id: lessonId,
    subject_slug: p.subject_slug,
    grade_number: p.grade_number,
    topic_id: p.topic_id,
    class_id: p.class_id,
    subject_group_id: p.subject_group_id,
    school_term: p.school_term,
    scope_all_grades: p.scope_all_grades,
    status: p.status ?? "published",
    scheduled_publish_at: p.status === "scheduled" ? p.scheduled_publish_at ?? null : null,
  }));

  const { error } = await supabase.from("lesson_placements").insert(rows);
  if (error) {
    console.error("[savePlacements] Error:", error);
    throw error;
  }
};
