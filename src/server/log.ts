import "server-only";

/** Logs what went wrong and never what was in it: a model error can carry the text of a broker's document. */
export function logError(where: string, error: unknown) {
  const cause = error instanceof Error ? error.cause : undefined;
  const say = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message.slice(0, 300)}${"statusCode" in e ? ` (${e.statusCode})` : ""}` : "Unknown error");
  console.error(`[${where}] ${say(error)}${cause ? `, caused by ${say(cause)}` : ""}`);
}
