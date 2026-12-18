import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseDetail } from "@/components/course-detail";
import { CourseScreenShell } from "@/components/course-screen-shell";
import { DeleteCourseButton } from "@/components/delete-course-button";
import { ErrorMessage } from "@/components/error-message";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { getCourse } from "@/lib/courses/queries";
import { deleteCourse } from "../actions";

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const result = await getCourse(id, user.id);
  if (result.status === "not_found") notFound();

  if (result.status === "error") {
    return (
      <CourseScreenShell>
        <ErrorMessage
          title="Не удалось загрузить курс"
          description="Проверьте соединение и попробуйте ещё раз."
          action={
            <Button asChild>
              <Link href={`/courses/${id}`}>Повторить</Link>
            </Button>
          }
        />
      </CourseScreenShell>
    );
  }

  const { course } = result;
  return (
    <CourseScreenShell>
      <CourseDetail
        course={course}
        now={new Date()}
        ownerActions={
          course.role === "owner" ? (
            <>
              <Button asChild variant="tertiary">
                <Link href={`/courses/${course.id}/edit`}>Изменить</Link>
              </Button>
              <DeleteCourseButton courseTitle={course.title} action={deleteCourse.bind(null, course.id)} />
            </>
          ) : undefined
        }
      />
    </CourseScreenShell>
  );
}
