import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { allowRate } from "@/lib/rate-limit";
import { findMentorByContact, linkMentor } from "@/lib/mentor-link";

/** LOG-3: a self-registered learner links their mentor or site supervisor by the mentor's phone or email. */
export const POST = handle(async (req: Request) => {
  const u = await apiUser(["LEARNER"], req);
  if (!allowRate(`mentor-link:${u.id}`, 10, 60_000)) throw new ApiError(429, "Too many tries. Wait a minute and try again.");
  const b = await readJson<{ contact?: string }>(req);
  const mentor = await findMentorByContact(str(b.contact, "Mentor phone or email", { max: 120 }));
  if (!mentor) throw new ApiError(404, "No mentor account uses that phone or email yet. Ask your mentor to register as a mentor, or ask your contractor or the cidb team to link you.");
  if (mentor.id === u.mentorId) return ok({ ok: true, mentor: mentor.name, moved: 0, message: `${mentor.name} is already your mentor.` });
  const moved = await linkMentor(u.id, mentor.id, u.id, "learner");
  return ok({ ok: true, mentor: mentor.name, moved, message: `${mentor.name} is now your mentor.${moved ? ` ${moved} waiting entr${moved === 1 ? "y was" : "ies were"} sent for sign-off.` : ""}` });
});
