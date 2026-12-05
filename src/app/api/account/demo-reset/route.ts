import { requireUser } from "@/lib/server/auth";
import { authMode } from "@/lib/server/authMode";
import { getData } from "@/lib/server/data";
import { seedDemo } from "@/lib/server/demoData";
import { supabaseAdmin } from "@/lib/server/supabaseAdmin";

// "Reset demo data": only for the shared demo account (checked here, not just
// hidden). Reloads the sample receipts and sets the demo password back, in
// case a visitor changed it.
export async function POST() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.isDemo) return Response.json({ error: "Only the demo account can be reset." }, { status: 403 });
  const res = await seedDemo(await getData(), user.id);
  if (authMode() === "supabase" && process.env.DEMO_PASSWORD && process.env.SUPABASE_SECRET_KEY) {
    await supabaseAdmin().auth.admin.updateUserById(user.id, { password: process.env.DEMO_PASSWORD }).catch(() => {});
  }
  return Response.json(res);
}
