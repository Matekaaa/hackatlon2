import { requireUser } from "@/lib/server/auth";
import { authMode } from "@/lib/server/authMode";
import { getData } from "@/lib/server/data";
import { supabaseAdmin } from "@/lib/server/supabaseAdmin";
import { supabaseServer } from "@/lib/server/supabaseServer";

// Delete the account: the user's files and photos, their rows, then the
// sign-in itself. The user types DELETE (or TÖRLÉS) to confirm. The shared
// demo account cannot be deleted (reset it instead).
export async function DELETE(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (user.isDemo) return Response.json({ code: "demo", error: "The demo account cannot be deleted." }, { status: 403 });
  const mode = authMode();
  if (mode === "local") return Response.json({ code: "local", error: "Accounts are off on this server." }, { status: 400 });
  const body = (await request.json().catch(() => null)) as { confirm?: unknown } | null;
  if (body?.confirm !== "DELETE" && body?.confirm !== "TÖRLÉS") {
    return Response.json({ code: "confirm", error: "Type DELETE to confirm." }, { status: 400 });
  }
  await (await getData()).deleteAccountData(user.id);
  if (mode === "supabase") {
    const { error } = await supabaseAdmin().auth.admin.deleteUser(user.id);
    if (error) {
      console.error("Deleting the sign-in failed:", error.message);
      return Response.json({ error: "The receipts were deleted, but not the sign-in. Try again." }, { status: 500 });
    }
    await (await supabaseServer()).auth.signOut().catch(() => {});
  }
  return new Response(null, { status: 204 });
}
