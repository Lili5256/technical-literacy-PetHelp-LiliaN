import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseForm } from "@/components/course-form";
import { CourseScreenShell } from "@/components/course-screen-shell";
import { ErrorMessage } from "@/components/error-message";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { getCourse } from "@/lib/courses/queries";
import { updateCourse } from "../../actions";

export default async function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const result = await getCourse(id, user.id);
  // A helper may view the course but not edit it: the edit page does not exist for them.
  if (result.status === "not_found" || (result.status === "ok" && result.course.role !== "owner")) notFound();

  if (result.status === "error") {
    return (
      <CourseScreenShell>
        <ErrorMessage
          title="Не удалось загрузить курс"
          description="Проверьте соединение и попробуйте ещё раз."
          action={
            <Button asChild>
              <Link href={`/courses/${id}/edit`}>Повторить</Link>
            </Button>
          }
        />
      </CourseScreenShell>
    );
  }

  const { course } = result;
  return (
    <CourseScreenShell title="Изменить курс">
      <CourseForm
        action={updateCourse.bind(null, course.id)}
        submitLabel="Сохранить"
        cancelHref={`/courses/${course.id}`}
        initialValues={{
          petName: course.petName,
          petSpecies: course.petSpecies,
          title: course.title,
          startDate: course.startDate,
          endDate: course.endDate,
          medications: course.medications.map(({ id, name, dose, doseTime }) => ({ id, name, dose, doseTime })),
        }}
      />
    </CourseScreenShell>
  );
}
