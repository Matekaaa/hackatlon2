import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authMode, TEST_COOKIE, testUser } from "@/lib/server/authMode";

// Before every page and API request: refresh the Supabase session cookies
// (the @supabase/ssr updateSession pattern) and send signed-out visitors of
// app pages to /login?next=<path>. APIs answer 401 themselves. Without
// Supabase keys (local mode) it does nothing.

// Files that browsers, crawlers and chat apps fetch without a session: the
// app manifest and icons, the share image, robots.txt and the sitemap.
const PUBLIC_FILES = new Set(["/manifest.webmanifest", "/robots.txt", "/sitemap.xml"]);
const PUBLIC_PREFIXES = ["/icons/", "/apple-icon", "/opengraph-image", "/twitter-image"];

const isOpen = (path: string) =>
  path === "/login" ||
  path.startsWith("/auth/") ||
  path === "/privacy" ||
  path.startsWith("/api/") ||
  PUBLIC_FILES.has(path) ||
  PUBLIC_PREFIXES.some((p) => path.startsWith(p));

function toLogin(request: NextRequest) {
  const url = request.nextUrl.clone();
  const next = request.nextUrl.pathname + request.nextUrl.search;
  url.pathname = "/login";
  url.search = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(url);
}

export async function proxy(request: NextRequest) {
  const mode = authMode();
  if (mode === "local") return NextResponse.next();
  const path = request.nextUrl.pathname;

  if (mode === "test") {
    const user = testUser(request.cookies.get(TEST_COOKIE)?.value);
    return !user && !isOpen(path) ? toLogin(request) : NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list, headers) {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
          for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
        },
      },
    },
  );
  // Verifies the token (and refreshes it when needed). Never getSession() here.
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims && !isOpen(path)) {
    const redirect = toLogin(request);
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  }
  return response;
}

export const config = {
  // Not for static files, images, fonts, the service worker or sample images.
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|sw\\.js|fonts/|samples/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf|pdf|wasm)$).*)",
  ],
};
