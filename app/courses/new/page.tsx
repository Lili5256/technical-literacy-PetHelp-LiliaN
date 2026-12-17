import { CourseForm } from "@/components/course-form";
import { CourseScreenShell } from "@/components/course-screen-shell";
import { requireUser } from "@/lib/auth/session";
import { moscowNow } from "@/lib/courses/schedule";
import { createCourse } from "../actions";

export default async function NewCoursePage() {
  await requireUser();
  return (
    <CourseScreenShell title="Новый курс">
      <CourseForm
        action={createCourse}
        submitLabel="Создать курс"
        cancelHref="/courses"
        initialValues={{
          petName: "",
          petSpecies: "",
          title: "",
          startDate: moscowNow(new Date()).date,
          endDate: "",
          medications: [{ name: "", dose: "", doseTime: "" }],
        }}
      />
    </CourseScreenShell>
  );
}
