import { ApiError, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { confirmOtp, normaliseContact } from "@/lib/otp";

/** Confirms a code without using it up. Registration still consumes it on submit. */
export const POST = handle(async (req: Request) => {
  const body = await readJson<{ contact?: string; code?: string }>(req);
  const c = normaliseContact(str(body.contact, "Phone or email"));
  await confirmOtp(c.value, str(body.code, "Code", { max: 12 }));
  return ok({ ok: true, kind: c.kind });
});
