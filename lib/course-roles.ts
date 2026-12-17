// Role of the current user in a course (course_members.role).
export type CourseRole = "owner" | "helper";

export const ROLE_LABELS: Record<CourseRole, string> = {
  owner: "Вы — владелец",
  helper: "Вы — помощник",
};

export function isCourseRole(value: unknown): value is CourseRole {
  return value === "owner" || value === "helper";
}
