import { Suspense } from "react";
import LoginForm from "@/components/LoginForm";
import { authMode } from "@/lib/server/authMode";

// The sign-in page. Which options show depends on the server: the demo button
// only when DEMO_EMAIL and DEMO_PASSWORD are set (the password itself never
// reaches the browser), and nothing but a note when accounts are off.
export default function LoginPage() {
  const mode = authMode();
  const demo = mode === "supabase" && Boolean(process.env.DEMO_EMAIL && process.env.DEMO_PASSWORD);
  return (
    <Suspense>
      <LoginForm mode={mode} demo={demo} />
    </Suspense>
  );
}
