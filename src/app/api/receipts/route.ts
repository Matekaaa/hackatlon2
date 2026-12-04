import { deleteAllReceipts, listReceipts } from "@/lib/db";

// Every receipt in the database, newest purchase first (without files).
export function GET() {
  return Response.json(listReceipts());
}

// "Delete all receipts" in Settings.
export function DELETE() {
  deleteAllReceipts();
  return new Response(null, { status: 204 });
}
