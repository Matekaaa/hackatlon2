import { authMode } from "./lib/server/authMode";

// At server start: refuse test sign-in together with Supabase keys or on
// Vercel (authMode throws), so it can never be reachable in production.
export function register() {
  authMode();
}
