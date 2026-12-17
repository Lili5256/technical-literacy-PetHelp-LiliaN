// Public Supabase settings (URL + publishable key). The secret key is never used in this app.
// Returns null when they are missing (e.g. CI without keys): callers treat it as "not signed in".
export function getSupabaseEnv(): { url: string; publishableKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}
