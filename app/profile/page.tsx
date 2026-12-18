import { ProfileScreen } from "@/components/profile-screen";
import { getDisplayName } from "@/lib/auth/profile";
import { requireUser } from "@/lib/auth/session";
import { signOut } from "./actions";

export default async function ProfilePage() {
  const user = await requireUser();
  const name = await getDisplayName(user.id);
  return <ProfileScreen name={name} email={user.email ?? null} signOut={signOut} />;
}
