import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";
import { allowRate } from "@/lib/rate-limit";
import { findContractorByCrs, isValidCrs, listContractors, RegisterError } from "@/lib/integrations/cidb-register";

/**
 * cidb Register of Contractors lookup (proxy to the cidb iTender API, data-minimised).
 * GET ?crs=10289319  -> one contractor or null
 * GET ?page=1&pageSize=10 -> a page of contractors
 */
export const GET = handle(async (req: Request) => {
  const u = await apiUser(["ADMIN", "CONTRACTOR", "PARTNER"], req);
  if (!allowRate(`cidb-rcd:${u.id}`, 30, 60_000)) throw new ApiError(429, "Too many register lookups. Wait a minute and try again.");
  const q = new URL(req.url).searchParams;
  const crs = (q.get("crs") ?? "").trim();
  try {
    if (crs) {
      if (!isValidCrs(crs)) throw new ApiError(422, "A CRS number is 4 to 10 digits.");
      const r = await findContractorByCrs(crs);
      return ok({ source: r.source, warning: r.warning ?? null, contractor: r.data });
    }
    const page = Number.parseInt(q.get("page") ?? "1", 10) || 1;
    const pageSize = Number.parseInt(q.get("pageSize") ?? "10", 10) || 10;
    const r = await listContractors({ pageNumber: page, pageSize });
    return ok({ source: r.source, warning: r.warning ?? null, ...r.data });
  } catch (e) {
    if (e instanceof RegisterError) throw new ApiError(e.status, e.message);
    throw e;
  }
});
