// Role of the current user in a course (course_members.role).
export type CourseRole = "owner" | "helper";

export const ROLE_LABELS: Record<CourseRole, string> = {
  owner: "Вы — владелец",
  helper: "Вы — помощник",
};

/** Course title -> role. Temporary bridge while the course list is still mocked (spec 007). */
export type RolesByTitle = Partial<Record<string, CourseRole>>;

export function isCourseRole(value: unknown): value is CourseRole {
  return value === "owner" || value === "helper";
}
