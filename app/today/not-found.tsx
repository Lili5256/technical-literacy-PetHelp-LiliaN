import Link from "next/link";
import { CourseScreenShell } from "@/components/course-screen-shell";
import { ErrorMessage } from "@/components/error-message";
import { Button } from "@/components/ui/button";

// /today?course=<id> of another user, deleted or a malformed id: RLS returns nothing, so all look the same.
export default function TodayCourseNotFound() {
  return (
    <CourseScreenShell>
      <ErrorMessage
        tone="neutral"
        title="Курс не найден"
        description="Возможно, его удалили или у вас нет к нему доступа. Откройте его с главной."
        action={
          <Button asChild>
            <Link href="/">На главную</Link>
          </Button>
        }
      />
    </CourseScreenShell>
  );
}
