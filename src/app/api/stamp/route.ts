import { visitor } from "@/server/session";

/** Tells an open page whether anything has changed since it last looked. */
export async function GET(request: Request) {
  const { store, workspace } = await visitor();
  const id = new URL(request.url).searchParams.get("case");
  return Response.json({ stamp: await store.stamp(workspace, id) }, { headers: { "cache-control": "no-store" } });
}
