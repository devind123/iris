import { createHash } from "node:crypto";
import { renderPage } from "@/agents/documents";
import { session } from "@/server/session";

/** One page of a broker's PDF, as a picture. Only for cases in the visitor's own workspace. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string; doc: string; page: string }> }) {
  const [{ store, workspace }, { id, doc, page }] = await Promise.all([session(), params]);
  const file = await store.getCase(workspace, id);
  const found = file?.data.documents.find((d) => d.id === doc);
  const n = Number(page);
  if (!file || found?.kind !== "pages" || !Number.isInteger(n) || n < 1 || n > found.pages) return new Response("Not found", { status: 404 });
  const bytes = await store.getFile(workspace, file, found.name);
  if (!bytes) return new Response("Not found", { status: 404 });
  // The browser asks every time, so a picture can never outlive the document it
  // shows. If nothing changed, the answer is empty and the picture isn't drawn again.
  const etag = `"${createHash("sha256").update(bytes).digest("hex").slice(0, 24)}-${n}"`;
  const headers = { etag, "cache-control": "private, no-cache" };
  if (request.headers.get("if-none-match")?.includes(etag)) return new Response(null, { status: 304, headers });
  return new Response(await renderPage(bytes, n, 1.8) as BodyInit, { headers: { ...headers, "content-type": "image/png" } });
}
