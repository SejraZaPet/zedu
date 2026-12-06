import { matchesSearch } from "./picker-search";
import { compareStudents, formatStudentName, type StudentNameLike } from "./student-name";

/** Czech surname ordering and folded search shared by both class-member tabs. */
export function sortAndFilterClassStudents<T extends StudentNameLike>(students: T[], query: string): T[] {
  return students
    .filter((student) => matchesSearch(
      query,
      student.first_name,
      student.last_name,
      formatStudentName(student),
      student.email,
    ))
    .sort(compareStudents);
}
