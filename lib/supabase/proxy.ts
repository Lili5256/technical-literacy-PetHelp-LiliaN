import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

const PROTECTED_PREFIXES = ["/courses", "/today", "/profile"];

/** The home screen «Главная» (spec 018a). */
export const HOME_PATH = "/";

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** Where a request should be redirected, or null to let it through. Pure: unit-testable. */
export function authRedirectPath(pathname: string, signedIn: boolean): string | null {
  if (pathname === HOME_PATH) return signedIn ? null : "/login";
  if (!signedIn && isProtected(pathname)) return "/login";
  if (signedIn && pathname === "/login") return HOME_PATH;
  return null;
}

// Refreshes the Supabase session cookies on every request and applies the optimistic auth redirects.
// Pages check the user again on the server (lib/auth/session.ts): Proxy is only a pre-filter.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const env = getSupabaseEnv();
  let signedIn = false;

  if (env) {
    const supabase = createServerClient(env.url, env.publishableKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    });

    // Do not run code between createServerClient and getUser(): it refreshes the session.
    const {
      data: { user },
    } = await supabase.auth.getUser();
    signedIn = Boolean(user);
  }

  const target = authRedirectPath(request.nextUrl.pathname, signedIn);
  if (!target) return response;

  const url = request.nextUrl.clone();
  url.pathname = target;
  url.search = "";
  const redirect = NextResponse.redirect(url);
  // Keep refreshed session cookies and no-cache headers on the redirect too.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  ["cache-control", "expires", "pragma"].forEach((key) => {
    const value = response.headers.get(key);
    if (value) redirect.headers.set(key, value);
  });
  return redirect;
}
