import { requireUser } from "@/lib/server/auth";
import { getData } from "@/lib/server/data";

// "Download my data": receipts, settings and a list of the stored files
// (each file can be downloaded from its receipt page).
export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const data = await (await getData()).exportAll(user.id);
  return new Response(JSON.stringify({ account: { email: user.email }, ...data }, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="afterbuy-export-${data.exportedAt.slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
