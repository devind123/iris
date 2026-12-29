import { NextResponse, type NextRequest } from "next/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Gives every visitor a private workspace, so reviewers never see each other's changes. */
export function proxy(request: NextRequest) {
  if (UUID.test(request.cookies.get("iris_ws")?.value ?? "")) return NextResponse.next();
  const id = crypto.randomUUID();
  request.cookies.set("iris_ws", id); // so this first request can already read it
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set("iris_ws", id, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30, path: "/",
  });
  return response;
}

export const config = { matcher: "/((?!_next/|favicon.ico|icon.svg).*)" };
