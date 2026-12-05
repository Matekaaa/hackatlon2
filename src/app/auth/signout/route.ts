import { cookies } from "next/headers";
import { authMode, TEST_COOKIE } from "@/lib/server/authMode";
import { supabaseServer } from "@/lib/server/supabaseServer";

// Sign out (the browser then clears its copy of the user's data).
export async function POST() {
  const mode = authMode();
  if (mode === "supabase") await (await supabaseServer()).auth.signOut();
  if (mode === "test") (await cookies()).set(TEST_COOKIE, "signed-out", { path: "/", sameSite: "lax" });
  return new Response(null, { status: 204 });
}
