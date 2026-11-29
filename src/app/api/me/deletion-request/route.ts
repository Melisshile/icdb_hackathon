import { NextResponse } from "next/server";
import { SESSION_COOKIE, apiUser, handle, sessionCookieOptions } from "@/lib/auth";
import { erasePerson } from "@/lib/erasure";

/** Erases the signed-in learner's identity and ends the session. */
export const POST = handle(async (req: Request) => {
  const user = await apiUser(["LEARNER"], req);
  await erasePerson(user.id);
  const res = NextResponse.json({ ok: true, message: "Your name, contact details, ID code and uploaded files have been removed. Verified hours stay on the learner number." });
  res.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  res.headers.set("Clear-Site-Data", '"cache"');
  return res;
});
