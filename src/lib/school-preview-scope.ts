/** Presentation-only restriction. Never substitutes for database authorization. */
export interface SchoolPreviewScope {
  schoolId: string | null;
  classIds: string[];
  profileIds: string[];
  weekIds: string[];
  entryIds: string[];
}

const EMPTY_ID = "00000000-0000-0000-0000-000000000000";
const schoolTables = new Set([
  "classes", "profiles", "class_practice_fields", "class_practice_periods",
  "practice_attendance", "practice_companies", "practice_diary_weeks", "practice_employer_contacts",
  "practice_placements", "practice_rotation_exceptions", "practice_rotation_presets",
  "practice_workplace_agreements", "practice_workplace_contact_details",
  "practice_workplace_contacts", "practice_workplace_invitations", "practice_workplaces",
  "school_calendar_events", "school_curriculum_documents", "school_leadership_delegates",
  "school_licenses", "school_meetings", "school_modules", "school_resources",
  "school_staff_roles", "student_practice_field_history", "student_practice_fields",
  "student_practice_overrides",
]);

export function schoolPreviewFilter(table: string, scope: SchoolPreviewScope): { column: string; ids: string[] } | null {
  if (schoolTables.has(table)) return { column: "school_id", ids: scope.schoolId ? [scope.schoolId] : [] };
  if (table === "schools") return { column: "id", ids: scope.schoolId ? [scope.schoolId] : [] };
  if (["class_members", "class_teachers", "class_schedule_slots", "class_subjects", "class_textbooks", "class_subject_textbooks", "class_stories"].includes(table)) return { column: "class_id", ids: scope.classIds };
  if (table === "user_roles") return { column: "user_id", ids: scope.profileIds };
  if (["practice_week_reviews", "practice_diary_entries"].includes(table)) return { column: "week_id", ids: scope.weekIds };
  if (table === "practice_diary_attachments") return { column: "entry_id", ids: scope.entryIds };
  return null;
}

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

export function filterSchoolPreviewRows(value: unknown, filter: { column: string; ids: string[] }): unknown {
  const allowed = new Set(filter.ids);
  const visible = (row: unknown) => record(row) && typeof row[filter.column] === "string" && allowed.has(row[filter.column] as string);
  return Array.isArray(value) ? value.filter(visible) : visible(value) ? value : null;
}

export function filterSchoolPreviewRpc(name: string, value: unknown, scope: SchoolPreviewScope): unknown {
  if (name === "practice_workplace_student_data" && record(value)) {
    return {
      // Function availability is scalar metadata, not a school/student list.
      // Preserve only the known flags; never spread unscoped payload fields.
      ...(record(value.capabilities) ? { capabilities: {
        end: value.capabilities.end === true,
        move: value.capabilities.move === true,
      } } : {}),
      students: Array.isArray(value.students) ? value.students.filter(row => record(row) && scope.classIds.includes(String(row.class_id)) && scope.profileIds.includes(String(row.student_id))) : [],
      placements: Array.isArray(value.placements) ? value.placements.filter(row => record(row) && row.school_id === scope.schoolId && scope.schoolId !== null && scope.classIds.includes(String(row.class_id)) && scope.profileIds.includes(String(row.student_id))) : [],
      workplaces: filterSchoolPreviewRows(value.workplaces, { column: "school_id", ids: scope.schoolId ? [scope.schoolId] : [] }),
    };
  }
  if (name === "my_practice_access" && record(value)) {
    const classes = (key: string) => Array.isArray(value[key]) ? value[key].filter(id => scope.classIds.includes(id)) : [];
    return {
      ...value,
      managed_class_ids: classes("managed_class_ids"), attendance_class_ids: classes("attendance_class_ids"), student_class_ids: classes("student_class_ids"),
      leadership_school_ids: scope.schoolId && Array.isArray(value.leadership_school_ids) ? value.leadership_school_ids.filter(id => id === scope.schoolId) : [],
      lead_field_keys: filterSchoolPreviewRows(value.lead_field_keys, { column: "school_id", ids: scope.schoolId ? [scope.schoolId] : [] }),
    };
  }
  if (name === "my_practice_employer_schools") return filterSchoolPreviewRows(value, { column: "school_id", ids: scope.schoolId ? [scope.schoolId] : [] });
  if (name === "school_directory") return filterSchoolPreviewRows(value, { column: "id", ids: scope.profileIds });
  if (!Array.isArray(value)) return value;
  return value.filter(row => {
    if (!record(row)) return false;
    for (const [column, ids] of [["school_id", scope.schoolId ? [scope.schoolId] : []], ["class_id", scope.classIds], ["student_id", scope.profileIds]] as const) {
      if (column in row && (typeof row[column] !== "string" || !ids.includes(row[column] as string))) return false;
    }
    return true;
  });
}

// The adapter deliberately wraps only the public query methods; the generated
// client and authentication/session storage remain untouched.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function installSchoolPreviewGuard(client: any, scope: SchoolPreviewScope): () => void {
  const originalFrom = client.from;
  const originalRpc = client.rpc;
  client.from = (table: string) => {
    const builder = originalFrom.call(client, table);
    const filter = schoolPreviewFilter(table, scope);
    if (!filter) return builder;
    return new Proxy(builder, {
      get(target, key) {
        if (key !== "select") {
          const member = Reflect.get(target, key);
          return typeof member === "function" ? member.bind(target) : member;
        }
        return (columns = "*", options?: unknown) => {
          // Include the discriminator even when the screen asks for names only,
          // so the response is checked again before any component sees it.
          const projection = columns === "*" ? columns : `${columns},${filter.column}`;
          const query = target.select(projection, options).in(filter.column, filter.ids.length ? filter.ids : [EMPTY_ID]);
          const originalThen = query.then.bind(query);
          query.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => originalThen((result: { data: unknown }) => resolve({ ...result, data: filterSchoolPreviewRows(result.data, filter) }), reject);
          return query;
        };
      },
    });
  };
  client.rpc = (name: string, args?: Record<string, unknown>, options?: unknown) => {
    const outside = Object.entries(args ?? {}).some(([key, value]) =>
      (["p_school", "_school_id", "p_school_id"].includes(key) && value !== scope.schoolId) ||
      (["p_class", "_class_id", "p_class_id"].includes(key) && !scope.classIds.includes(String(value))));
    if (outside) return Promise.resolve({ data: null, error: { message: "Tato data nejsou dostupná v náhledu školy.", code: "SCHOOL_PREVIEW_SCOPE" } });
    const query = originalRpc.call(client, name, args, options);
    const originalThen = query.then.bind(query);
    query.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => originalThen((result: { data: unknown }) => resolve({ ...result, data: filterSchoolPreviewRpc(name, result.data, scope) }), reject);
    return query;
  };
  return () => { client.from = originalFrom; client.rpc = originalRpc; };
}