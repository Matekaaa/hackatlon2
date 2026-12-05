// npm run demo:seed
// Creates the shared demo account (DEMO_EMAIL / DEMO_PASSWORD) if it is
// missing, wipes its data and loads the sample receipts (src/lib/samples.ts)
// with their images, matches, savings and a couple of starred items.
// Idempotent. Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY.
import { seedDemo } from "../src/lib/server/demoData.ts";
import { createSupabaseData } from "../src/lib/server/supabaseData.ts";
import { adminClient, env, findUserByEmail } from "./supabaseAdmin.ts";

const admin = adminClient();
const email = env("DEMO_EMAIL");
const password = env("DEMO_PASSWORD");
if (!admin || !email || !password) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, DEMO_EMAIL and DEMO_PASSWORD first (.env.local).");
  process.exit(1);
}

let user = await findUserByEmail(admin, email);
if (!user) {
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error(`Creating the demo user failed: ${error?.message}`);
  user = data.user;
  console.log("Created the demo user.");
} else {
  const { error } = await admin.auth.admin.updateUserById(user.id, { password, email_confirm: true });
  if (error) throw new Error(`Updating the demo user failed: ${error.message}`);
  console.log("The demo user exists; its password was set again.");
}

const res = await seedDemo(createSupabaseData(admin), user.id);
console.log(`Demo data loaded: ${res.receipts} receipts, ${res.starred} starred items.`);
