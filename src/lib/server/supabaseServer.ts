import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// A new Supabase client for this request, as the signed-in user (publishable
// key + their session cookies), so row-level security applies.
export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll(list) {
          // Server Components cannot set cookies; the proxy refreshes them.
          try {
            for (const { name, value, options } of list) store.set(name, value, options);
          } catch {}
        },
      },
    },
  );
}
