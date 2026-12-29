import { renderPage } from "@/agents/documents";
import { session } from "@/server/session";

/** One page of a broker's PDF, as a picture. Only for cases in the visitor's own workspace. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; doc: string; page: string }> }) {
  const [{ store, workspace }, { id, doc, page }] = await Promise.all([session(), params]);
  const file = await store.getCase(workspace, id);
  const found = file?.data.documents.find((d) => d.id === doc);
  const n = Number(page);
  if (!file || found?.kind !== "pages" || !Number.isInteger(n) || n < 1 || n > found.pages) return new Response("Not found", { status: 404 });
  const bytes = await store.getFile(workspace, file, found.name);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(await renderPage(bytes, n, 1.8) as BodyInit, { headers: { "content-type": "image/png", "cache-control": "private, max-age=86400" } });
}
