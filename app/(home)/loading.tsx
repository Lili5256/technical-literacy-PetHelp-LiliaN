import { HomeSkeleton } from "@/components/screen-skeletons";

// Shown at once on a tab press while the server reads the home screen (spec 017). In the (home) group,
// so it is not the loading screen of every other page.
export default function Loading() {
  return <HomeSkeleton />;
}
