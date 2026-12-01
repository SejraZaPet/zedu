import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTopicSubjectOptions } from "@/hooks/useTopicSubjectOptions";
import { LessonPlacementCard, LessonPlacementsSection } from "./LessonPlacementCard";
import { useTeacherClasses } from "@/hooks/useTeacherClasses";
import { useSubjectGroups } from "@/hooks/useSubjectGroups";
import { hasPlacementConflict, PLACEMENT_CONFLICT_HINT } from "@/lib/lesson-placement-conflict";

type Audience = "grade" | "class" | "group";

export interface Assignment {
  id?: string;
  topic_id: string;
  subject: string;
  grade: number;
  topic_title: string;
  sort_order: number;
  status?: string;
  scheduled_publish_at?: string | null;
  class_id?: string | null;
  subject_group_id?: string | null;
  school_term?: "full_year" | "first_half" | "second_half";
  scope_all_grades?: boolean;
  target_type?: Audience;
}

interface Props {
  lessonId: string | null;
  assignments: Assignment[];
  onChange: (assignments: Assignment[]) => void;
}

interface TopicOption {
  id: string;
  title: string;
}

const AssignmentRow = ({
  assignment,
  index,
  onRemove,
  onChange,
  allAssignments,
  targetPickerOpen,
  onTargetPickerOpenChange,
}: {
  assignment: Assignment;
  index: number;
  onRemove: () => void;
  onChange: (a: Assignment) => void;
  allAssignments: Assignment[];
  targetPickerOpen: boolean;
  onTargetPickerOpenChange: (open: boolean) => void;
}) => {
  const { options: subjects } = useTopicSubjectOptions();
  const { myClasses } = useTeacherClasses();
  const { groups } = useSubjectGroups();
  const [topics, setTopics] = useState<TopicOption[]>([]);

  const currentSubject = subjects.find((s) => s.slug === assignment.subject);
  // Ročníky podle reálně existujících témat; uložený ročník zůstává vybratelný.
  const grades = Array.from(new Set([
    ...(currentSubject?.grades ?? []),
    ...(assignment.grade ? [assignment.grade] : []),
  ])).sort((a, b) => a - b);

  const isDuplicate = hasPlacementConflict(allAssignments, index);

  useEffect(() => {
    const fetchTopics = async () => {
      if (!assignment.subject || !assignment.grade) {
        setTopics([]);
        return;
      }
      const { data } = await supabase
        .from("textbook_topics")
        .select("id, title")
        .eq("subject", assignment.subject)
        .eq("grade", assignment.grade)
        .order("sort_order");
      setTopics(data ?? []);
    };
    fetchTopics();
  }, [assignment.subject, assignment.grade]);

  const status = assignment.status ?? "published";
  const audience: Audience = assignment.target_type
    ?? (assignment.class_id ? "class" : assignment.subject_group_id ? "group" : "grade");
  const targetOptions = audience === "class" ? myClasses : groups;
  const targetId = audience === "class" ? assignment.class_id : assignment.subject_group_id;
  const selectedTarget = targetOptions.find((option) => option.id === targetId);
  return (
    <LessonPlacementCard
      subject={{
        value: assignment.subject,
        options: subjects.map((s) => ({ value: s.slug, label: s.label })),
        placeholder: "Předmět",
        onChange: (v) => {
          const s = subjects.find((s) => s.slug === v);
          onChange({ ...assignment, subject: v, grade: s?.grades[0] ?? 1, topic_id: "", topic_title: "" });
        },
      }}
      grade={{
        value: String(assignment.grade),
        options: grades.map((g) => ({ value: String(g), label: `${g}. ročník` })),
        placeholder: "Ročník",
        disabled: !assignment.subject,
        onChange: (v) => onChange({ ...assignment, grade: Number(v), topic_id: "", topic_title: "" }),
      }}
      topic={{
        value: assignment.topic_id || "none",
        options: topics.map((t) => ({ value: t.id, label: t.title })),
        placeholder: "Téma",
        disabled: topics.length === 0,
        onChange: (v) => {
          const t = topics.find((t) => t.id === v);
          onChange({ ...assignment, topic_id: v, topic_title: t?.title ?? "" });
        },
      }}
      audience={audience}
      onAudienceChange={(value) => onChange({
        ...assignment,
        target_type: value,
        class_id: value === "class" ? assignment.class_id ?? null : null,
        subject_group_id: value === "group" ? assignment.subject_group_id ?? null : null,
      })}
      targetOptions={targetOptions.map((o) => ({
        id: o.id,
        name: o.name,
        hint: "field_of_study" in o ? (o as { field_of_study?: string | null }).field_of_study : null,
      }))}
      targetId={targetId}
      onTargetSelect={(id) => onChange({
        ...assignment,
        class_id: audience === "class" ? id : null,
        subject_group_id: audience === "group" ? id : null,
      })}
      targetPickerOpen={targetPickerOpen}
      onTargetPickerOpenChange={onTargetPickerOpenChange}
      term={assignment.school_term ?? "full_year"}
      onTermChange={(value) => onChange({ ...assignment, school_term: value })}
      scopeAllGrades={!!assignment.scope_all_grades}
      onScopeChange={(all) => onChange({ ...assignment, scope_all_grades: all })}
      status={status}
      onStatusChange={(v) => onChange({
        ...assignment,
        status: v,
        scheduled_publish_at: v === "scheduled" ? assignment.scheduled_publish_at ?? null : null,
      })}
      scheduledAt={assignment.scheduled_publish_at}
      onScheduledAtChange={(iso) => onChange({ ...assignment, scheduled_publish_at: iso })}
      onRemove={onRemove}
      conflictHint={isDuplicate ? PLACEMENT_CONFLICT_HINT : null}
    />
  );
};

const LessonAssignments = ({ lessonId, assignments, onChange }: Props) => {
  const { options: subjects } = useTopicSubjectOptions();
  const [targetPicker, setTargetPicker] = useState<number | null>(null);

  const addAssignment = async () => {
    let initial: Pick<Assignment, "topic_id" | "subject" | "grade" | "topic_title"> | null = null;
    if (assignments.length === 0 && lessonId) {
      const { data } = await supabase
        .from("textbook_lessons")
        .select("topic_id, textbook_topics(id, title, subject, grade)")
        .eq("id", lessonId)
        .maybeSingle();
      const topic = (data as any)?.textbook_topics;
      if (topic) {
        initial = { topic_id: topic.id, subject: topic.subject, grade: topic.grade, topic_title: topic.title };
      }
    }
    const firstSubject = subjects[0];
    const firstGrade = firstSubject?.grades[0] ?? 1;
    onChange([
      ...assignments,
      {
        topic_id: initial?.topic_id ?? "",
        subject: initial?.subject ?? firstSubject?.slug ?? "",
        grade: initial?.grade ?? firstGrade,
        topic_title: initial?.topic_title ?? "",
        sort_order: assignments.length,
        status: "published",
        scheduled_publish_at: null,
        class_id: null,
        subject_group_id: null,
        school_term: "full_year",
        scope_all_grades: false,
        target_type: "grade",
      },
    ]);
  };

  const removeAssignment = (index: number) => {
    onChange(assignments.filter((_, i) => i !== index));
  };

  const updateAssignment = (index: number, a: Assignment) => {
    onChange(assignments.map((cur, i) => (i === index ? a : cur)));
  };

  return (
    <LessonPlacementsSection
      onAdd={addAssignment}
      isEmpty={assignments.length === 0}
      footer={assignments.length === 0 ? (
        <p className="mt-2 text-xs text-destructive">Lekce musí mít alespoň jedno umístění.</p>
      ) : null}
    >
      {assignments.map((a, i) => (
        <AssignmentRow
          key={i}
          assignment={a}
          index={i}
          onRemove={() => removeAssignment(i)}
          onChange={(updated) => updateAssignment(i, updated)}
          allAssignments={assignments}
          targetPickerOpen={targetPicker === i}
          onTargetPickerOpenChange={(open) => setTargetPicker(open ? i : null)}
        />
      ))}
    </LessonPlacementsSection>
  );
};

export default LessonAssignments;
export type { Assignment as LessonAssignment };
