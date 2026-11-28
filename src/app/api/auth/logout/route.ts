import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { cookieValue, readSessionToken } from "@/lib/session-token";

/** Ends this sign-in on the server as well as in the browser. */
export async function POST(req: Request) {
  const session = readSessionToken(cookieValue(req.headers.get("cookie"), SESSION_COOKIE));
  if (session) {
    await prisma.user.updateMany({ where: { id: session.userId, sessionEpoch: session.epoch }, data: { sessionEpoch: { increment: 1 } } });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  res.headers.set("Clear-Site-Data", '"cache"');
  return res;
}
