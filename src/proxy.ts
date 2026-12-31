import { NextResponse, type NextRequest } from "next/server";

// The number goes up when the shape of stored cases changes, which gives visitors a fresh workspace.
const WORKSPACE_COOKIE = "iris_ws6";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Gives every visitor a private workspace, so reviewers never see each other's changes. */
export function proxy(request: NextRequest) {
  if (UUID.test(request.cookies.get(WORKSPACE_COOKIE)?.value ?? "")) return NextResponse.next();
  const id = crypto.randomUUID();
  request.cookies.set(WORKSPACE_COOKIE, id); // so this first request can already read it
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(WORKSPACE_COOKIE, id, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30, path: "/",
  });
  return response;
}

export const config = { matcher: "/((?!_next/|reply/|favicon.ico|icon.svg).*)" };
