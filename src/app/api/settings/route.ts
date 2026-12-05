import { requireUser } from "@/lib/server/auth";
import { getData } from "@/lib/server/data";
import { MAX_SETTINGS_BYTES, validateSettings } from "@/lib/settings";

// The signed-in user's settings and choices (stars, thresholds, language...).
export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  return Response.json(await (await getData()).getSettings(user.id), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

// The whole settings object; unknown keys and wrong types are dropped.
export async function PUT(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_SETTINGS_BYTES) {
    return Response.json({ error: "Settings too large." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "Invalid settings." }, { status: 400 });
  }
  await (await getData()).saveSettings(user.id, validateSettings(body));
  return new Response(null, { status: 204 });
}
