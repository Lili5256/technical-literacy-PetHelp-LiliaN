import { ProfileScreen } from "@/components/profile-screen";
import { requireUser } from "@/lib/auth/session";
import { getProfileView } from "@/lib/profile/queries";
import { closeSheetHref, openSheetHref, sheetFromParams, type SearchParams } from "@/lib/sheet";
import { saveAccount, setNotifications, signOut } from "./actions";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  const params = await searchParams;
  const view = await getProfileView(user.id);
  const href = (name: string) => openSheetHref("/profile", params, name);
  return (
    <ProfileScreen
      view={view}
      sheets={{
        open: sheetFromParams(params),
        hrefs: { account: href("account"), about: href("about"), privacy: href("privacy"), "delete-account": href("delete-account") },
        closeHref: closeSheetHref("/profile", params),
      }}
      actions={{ signOut, saveAccount, setNotifications }}
    />
  );
}
