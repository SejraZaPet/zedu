/** Pure helpers for ŠVP topic suggestions in the teacher lesson editor. */

export interface LinkedCurriculumTopic {
  id: string;
  title: string;
  planId: string;
  planTitle: string;
  planSubject: string;
  teacherId: string | null;
}

export interface CandidateTopic {
  id: string;
  title: string;
  planId: string;
  planTitle: string;
  teacherId?: string | null;
}

export interface TopicSuggestion {
  subject: string;
  topic: CandidateTopic;
  /** Linked topic the suggestion was derived from. */
  source: LinkedCurriculumTopic;
}

/** Lowercase, no diacritics, collapsed whitespace. */
export function normalizeTopicTitle(s: string): string {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Group linked topics by ŠVP (subject · plan title), sorted for display. */
export function groupLinkedTopics(linked: LinkedCurriculumTopic[]) {
  const map = new Map<string, { key: string; label: string; topics: LinkedCurriculumTopic[] }>();
  for (const t of linked) {
    const label = t.planTitle && normalizeTopicTitle(t.planTitle) !== normalizeTopicTitle(t.planSubject)
      ? `${t.planSubject} · ${t.planTitle}`
      : t.planSubject || t.planTitle || "ŠVP";
    const g = map.get(t.planId) ?? { key: t.planId, label, topics: [] };
    g.topics.push(t);
    map.set(t.planId, g);
  }
  return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, "cs"));
}

/**
 * Suggest same-named topics from the teacher's own ŠVP of another subject.
 * Never suggests a topic from a plan owned by someone else, an already
 * linked topic, or a dismissed subject.
 */
export function suggestTopicsForSubject(args: {
  subject: string;
  teacherId: string;
  linked: LinkedCurriculumTopic[];
  candidates: CandidateTopic[];
  dismissed?: Set<string>;
}): TopicSuggestion[] {
  const { subject, teacherId, linked, candidates, dismissed } = args;
  if (dismissed?.has(normalizeTopicTitle(subject))) return [];
  const linkedIds = new Set(linked.map((t) => t.id));
  const byTitle = new Map<string, LinkedCurriculumTopic>();
  for (const t of linked) {
    const k = normalizeTopicTitle(t.title);
    if (k && !byTitle.has(k)) byTitle.set(k, t);
  }
  const out: TopicSuggestion[] = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    if (c.teacherId !== teacherId) continue;
    if (linkedIds.has(c.id) || seen.has(c.id)) continue;
    const src = byTitle.get(normalizeTopicTitle(c.title));
    if (!src || src.planId === c.planId) continue;
    seen.add(c.id);
    out.push({ subject, topic: c, source: src });
  }
  return out;
}

/** Placement subjects that differ from the textbook subject (deduplicated). */
export function otherPlacementSubjects(placementSubjects: string[], current: string | null): string[] {
  const cur = normalizeTopicTitle(current ?? "");
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of placementSubjects) {
    const k = normalizeTopicTitle(s);
    if (!k || k === cur || seen.has(k)) continue;
    seen.add(k);
    out.push(s.trim());
  }
  return out;
}
