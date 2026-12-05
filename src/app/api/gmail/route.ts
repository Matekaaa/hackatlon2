import { connection } from "next/server";

// Idea #17: the Google OAuth client id for the Gmail import, read per request
// rather than baked into the page at build time. A client id is public (Google
// shows it in the sign-in popup); there is no secret here.
export async function GET() {
  await connection(); // never baked in at build time
  const clientId = (process.env.GOOGLE_CLIENT_ID ?? "").trim() || null;
  return Response.json({ clientId });
}
