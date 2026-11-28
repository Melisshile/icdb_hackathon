import { DEMO_SESSION_SECRET } from "./session-token";

const PUBLIC_BNL_KEY = "demo-bnl-key";

/**
 * Hosted boot check. A laptop demo is left alone.
 * The hosted site must not sign cookies with the published example secret,
 * and must not accept the published BNL key.
 */
export function assertProductionEnv() {
  if (process.env.VERCEL !== "1") return;
  if ((process.env.DEMO_MODE ?? "true").toLowerCase() !== "false") {
    throw new Error("DEMO_MODE must be false on the hosted site.");
  }
  const secret = process.env.SESSION_SECRET ?? "";
  if (!secret || secret === DEMO_SESSION_SECRET) {
    throw new Error("SESSION_SECRET must be a unique value when DEMO_MODE is false.");
  }
  if ((process.env.BNL_API_KEY ?? "") === PUBLIC_BNL_KEY) {
    throw new Error("BNL_API_KEY must not be the public demo key on the hosted site.");
  }
}
