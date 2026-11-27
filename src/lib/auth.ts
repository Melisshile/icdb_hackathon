import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "./db";
import { ROLE_HOME, type Role } from "./constants";
import { cookieValue, readSessionToken, SESSION_COOKIE } from "./session-token";

export {
  SESSION_COOKIE,
  createSessionToken,
  readSessionToken,
  sessionCookieOptions,
  isDemoMode,
  isDemoEnabled,
  revealOtpCode,
  sessionSecret,
  sessionCookieSecure,
} from "./session-token";

async function sessionCookie(req?: Request): Promise<string | undefined> {
  if (req) return cookieValue(req.headers.get("cookie"), SESSION_COOKIE);
  try {
    const store = await cookies();
    return store.get(SESSION_COOKIE)?.value;
  } catch {
    return undefined;
  }
}

export async function getSessionUser(req?: Request) {
  const session = readSessionToken(await sessionCookie(req));
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: { partner: true, contractor: true, template: true, mentor: true, institution: true, professionalBody: true },
  });
  if (!user || user.sessionEpoch !== session.epoch) return null;
  return user;
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;

/** For server components: redirect to the login page or to the role home if the role is not allowed. */
export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (roles && !roles.includes(user.role as Role)) redirect(ROLE_HOME[user.role as Role] ?? "/");
  return user;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** For route handlers: throws ApiError(401/403) that `handle` converts to JSON. */
export async function apiUser(roles?: Role[], req?: Request): Promise<SessionUser> {
  const user = await getSessionUser(req);
  if (!user) throw new ApiError(401, "Please sign in first.");
  if (roles && !roles.includes(user.role as Role)) throw new ApiError(403, "Your role is not allowed to do this.");
  return user;
}

export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof ApiError) return NextResponse.json({ error: err.message }, { status: err.status });
      console.error(err);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}
