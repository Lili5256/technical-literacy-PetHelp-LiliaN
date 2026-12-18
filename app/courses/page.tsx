import { redirect } from "next/navigation";

// The old list «Мои курсы» is replaced by the home screen «Главная» on / (spec 018a).
export default function CoursesPage() {
  redirect("/");
}
