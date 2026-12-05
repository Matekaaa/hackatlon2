import { currentUser } from "@/lib/server/auth";
import { authMode } from "@/lib/server/authMode";

// Public: who is signed in (null when nobody), and which kind of sign-in this
// server uses. The browser uses it to pick its data cache.
export async function GET() {
  const user = await currentUser();
  return Response.json(
    { mode: authMode(), user },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
