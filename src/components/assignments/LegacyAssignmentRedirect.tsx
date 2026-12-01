import { Navigate, useParams } from "react-router-dom";

export default function LegacyAssignmentRedirect() {
  const { assignmentId } = useParams();
  return <Navigate to={assignmentId ? `/student/ulohy/${encodeURIComponent(assignmentId)}` : "/student/ulohy"} replace />;
}