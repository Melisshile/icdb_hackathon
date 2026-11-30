import fixture from "./fixtures/cidb-contractors.json";

// cidb iTender contractor API (Teboho Mosakoa, cidb Applications Developer, 30 Nov 2026).
// Model definitions: iTender.Domain.Models.ContractorModel, ContractorGradeModel, AddressModel and BankModel.
// What we found when probing it on 30 Nov 2026:
//  GET /api/contractors?pageNumber=&pageSize=  -> { items, totalCount, pageNumber, pageSize, totalPages, hasNextPage, hasPreviousPage }
//  GET /api/contractors?crsNumber=<CRS>        -> the same envelope, filtered to one contractor
//  GET /api/contractors/{id}                   -> one ContractorModel
//  The API needs no auth today. Swagger at /swagger/index.html asks for HTTP Basic auth.
//  pageSize 50 works; 100 timed out. One call takes about 4-8 s, so results are cached and timeouts are short.
// POPIA / data minimisation: banking details, contact people, e-mail, phone, street address and financials are
// never stored, logged or sent to the browser. toSummary() is the only shape that leaves this module.

/** iTender.Domain.Models.AddressModel */
export type CidbAddress = { line1?: string | null; city?: string | null; province?: string | null; postalCode?: string | null };
/** iTender.Domain.Models.BankModel (received, never kept) */
export type CidbBank = { bankName: string; bankAccountNumber: string; bankAccountName: string; branchCode: string };
/** iTender.Domain.Models.ContractorGradeModel */
export type CidbContractorGrade = {
  classOfWorkId: string;
  classOfWorksDescription: string; // class of works code, e.g. GB, CE, ME, EP
  approvedGrade: string; // 1-9
  statusText: string;
  dateOfRegistration?: string | null;
  dateUpdated?: string | null;
  electricalLicense?: string | null;
};
/** iTender.Domain.Models.ContractorModel (JSON is camelCase) */
export type CidbContractor = {
  id: string;
  tradingAs: string;
  name?: string | null;
  enterpriseName?: string | null;
  enterpriseRegistrationNumber?: string | null;
  csdNumber?: string | null;
  crsNumber: string;
  email?: string | null;
  phone?: string | null;
  previouslySanctioned?: boolean;
  isPotentiallyEmerging?: boolean;
  isMoratorium?: boolean;
  eElicense?: boolean;
  statusText?: string | null;
  provinceId?: string | null;
  provinceText?: string | null;
  bankingDetails?: CidbBank | null;
  address1?: CidbAddress | null;
  address2?: CidbAddress | null;
  createdOn?: string | null;
  modifiedOn?: string | null;
  activationDate?: string | null;
  renewalDueDate?: string | null;
  expiryData?: string | null; // spelling as in the cidb model
  currentContractorGradingDesignation?: string | null; // e.g. "PE 1GB, 6CE"
  currentGrade?: string | null;
  currentGradingDesignation?: string | null;
  annualTurnOver?: number;
  netAssetValue?: number;
  largestContractValue?: number;
  availableCapital?: number;
  professionals?: number;
  grades?: CidbContractorGrade[] | null;
  bbbeEstatusText?: string | null;
  primaryContactId?: string | null;
  contactPersonName?: string | null;
  contactPersonEmailAddress?: string | null;
  contactPersonTelephone?: string | null;
  contactPersonMobileNumber?: string | null;
  enterpriseTypeText?: string | null;
};
export type CidbPage<T> = { items: T[]; totalCount: number; pageNumber: number; pageSize: number; totalPages: number; hasNextPage: boolean; hasPreviousPage: boolean };

/** The only contractor shape used by the LMS: public register facts, no personal or banking data. */
export type ContractorSummary = {
  registerId: string;
  crsNumber: string;
  tradingAs: string;
  status: string;
  province: string | null;
  city: string | null;
  designation: string | null; // "PE 1GB, 6CE"
  grades: { classOfWorks: string; grade: number; status: string }[];
  highestGrade: number | null;
  potentiallyEmerging: boolean;
  bbbeeStatus: string | null;
  enterpriseType: string | null;
  renewalDue: string | null;
  expires: string | null;
  sanctionFlag: boolean; // previouslySanctioned or moratorium
};
export type RegisterSource = "live" | "cache" | "mock";
export type RegisterResult<T> = { source: RegisterSource; data: T; warning?: string };

export function toSummary(c: CidbContractor): ContractorSummary {
  const grades = (c.grades ?? [])
    .map((g) => ({ classOfWorks: String(g.classOfWorksDescription ?? "").trim().toUpperCase(), grade: Number.parseInt(String(g.approvedGrade), 10), status: g.statusText ?? "" }))
    .filter((g) => g.classOfWorks && Number.isFinite(g.grade) && g.grade >= 1 && g.grade <= 9);
  const active = grades.filter((g) => !g.status || /active/i.test(g.status));
  return {
    registerId: c.id,
    crsNumber: String(c.crsNumber ?? "").trim(),
    tradingAs: (c.tradingAs || c.enterpriseName || c.name || "").trim(),
    status: c.statusText ?? "Unknown",
    province: c.provinceText ?? c.address1?.province ?? null,
    city: c.address1?.city ?? null,
    designation: c.currentContractorGradingDesignation ?? null,
    grades,
    highestGrade: active.length ? Math.max(...active.map((g) => g.grade)) : null,
    potentiallyEmerging: !!c.isPotentiallyEmerging,
    bbbeeStatus: c.bbbeEstatusText ?? null,
    enterpriseType: c.enterpriseTypeText ?? null,
    renewalDue: c.renewalDueDate ?? null,
    expires: c.expiryData ?? null,
    sanctionFlag: !!c.previouslySanctioned || !!c.isMoratorium,
  };
}

/** "7CE" style grade the LMS already stores, from the summary (highest active grade first). */
export function gradeLabel(s: ContractorSummary): string | null {
  const top = [...s.grades].sort((a, b) => b.grade - a.grade)[0];
  return top ? `${top.grade}${top.classOfWorks}${s.potentiallyEmerging ? " PE" : ""}` : null;
}

export function isValidCrs(v: string): boolean {
  return /^\d{4,10}$/.test(v);
}

type Cfg = { base: string | null; timeoutMs: number; retries: number; cacheMs: number; basic: string | null };
export function registerConfig(env: NodeJS.ProcessEnv = process.env): Cfg {
  const mode = (env.CIDB_REGISTER_MODE ?? "").toLowerCase();
  const base = mode === "mock" ? null : (env.CIDB_REGISTER_API_URL ?? "").trim().replace(/\/+$/, "") || null;
  const user = env.CIDB_REGISTER_USER ?? "";
  const pass = env.CIDB_REGISTER_PASSWORD ?? "";
  return {
    base,
    timeoutMs: clampInt(env.CIDB_REGISTER_TIMEOUT_MS, 10_000, 1_000, 30_000),
    retries: clampInt(env.CIDB_REGISTER_RETRIES, 1, 0, 3),
    cacheMs: clampInt(env.CIDB_REGISTER_CACHE_SECONDS, 900, 0, 86_400) * 1000,
    basic: user && pass ? `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}` : null,
  };
}

function clampInt(v: string | undefined, dflt: number, min: number, max: number) {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt;
}

export class RegisterError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const cache = new Map<string, { at: number; value: unknown }>();
export function clearRegisterCache() {
  cache.clear();
}

type Fetcher = typeof fetch;

/** GET with timeout, retry on network errors / 429 / 5xx (exponential back-off), JSON parsing and a TTL cache. */
async function getJson<T>(path: string, cfg: Cfg, fetcher: Fetcher): Promise<{ value: T; cached: boolean }> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < cfg.cacheMs) return { value: hit.value as T, cached: true };
  let last: unknown = null;
  for (let attempt = 0; attempt <= cfg.retries; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, Math.min(2000, 300 * 2 ** (attempt - 1))));
    try {
      const res = await fetcher(`${cfg.base}${path}`, {
        headers: { accept: "application/json", ...(cfg.basic ? { authorization: cfg.basic } : {}) },
        signal: AbortSignal.timeout(cfg.timeoutMs),
        cache: "no-store",
      });
      if (res.status === 404) throw new RegisterError(404, "Not found in the cidb Register of Contractors.");
      if (res.status === 429 || res.status >= 500) {
        last = new RegisterError(res.status, `cidb register answered ${res.status}.`);
        continue;
      }
      if (!res.ok) throw new RegisterError(res.status, `cidb register answered ${res.status}.`);
      const value = (await res.json()) as T;
      cache.set(path, { at: Date.now(), value });
      if (cache.size > 200) cache.delete(cache.keys().next().value!);
      return { value, cached: false };
    } catch (e) {
      if (e instanceof RegisterError && e.status < 500 && e.status !== 429) throw e;
      last = e;
    }
  }
  throw last instanceof RegisterError ? last : new RegisterError(503, "cidb register is unreachable.");
}

const MOCK = (fixture as unknown as CidbContractor[]).map(toSummary);

function mockPage(pageNumber: number, pageSize: number, q?: string): CidbPage<ContractorSummary> {
  const needle = q?.trim().toLowerCase();
  const rows = needle ? MOCK.filter((c) => c.tradingAs.toLowerCase().includes(needle) || c.crsNumber === needle) : MOCK;
  const start = (pageNumber - 1) * pageSize;
  const items = rows.slice(start, start + pageSize);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  return { items, totalCount: rows.length, pageNumber, pageSize, totalPages, hasNextPage: pageNumber < totalPages, hasPreviousPage: pageNumber > 1 };
}

/** List contractors (paged). Falls back to the bundled sample when offline or not configured. */
export async function listContractors(opts: { pageNumber?: number; pageSize?: number } = {}, fetcher: Fetcher = fetch, env = process.env): Promise<RegisterResult<CidbPage<ContractorSummary>>> {
  const pageNumber = Math.max(1, Math.min(10_000, Math.trunc(opts.pageNumber ?? 1)));
  const pageSize = Math.max(1, Math.min(50, Math.trunc(opts.pageSize ?? 10)));
  const cfg = registerConfig(env);
  if (!cfg.base) return { source: "mock", data: mockPage(pageNumber, pageSize) };
  try {
    const { value, cached } = await getJson<CidbPage<CidbContractor>>(`/api/contractors?pageNumber=${pageNumber}&pageSize=${pageSize}`, cfg, fetcher);
    // The live API echoes pageNumber/pageSize as 1/10 whatever was asked; report what we asked for.
    const items = (value.items ?? []).map(toSummary);
    const totalPages = Math.max(1, Math.ceil((value.totalCount ?? items.length) / pageSize));
    return { source: cached ? "cache" : "live", data: { items, totalCount: value.totalCount ?? items.length, pageNumber, pageSize, totalPages, hasNextPage: pageNumber < totalPages, hasPreviousPage: pageNumber > 1 } };
  } catch (e) {
    return { source: "mock", data: mockPage(pageNumber, pageSize), warning: (e as Error).message };
  }
}

/** Look up one contractor by CRS number. Returns null when the register has no match. */
export async function findContractorByCrs(crs: string, fetcher: Fetcher = fetch, env = process.env): Promise<RegisterResult<ContractorSummary | null>> {
  const clean = crs.trim();
  if (!isValidCrs(clean)) throw new RegisterError(422, "A CRS number is 4 to 10 digits.");
  const cfg = registerConfig(env);
  const fromMock = MOCK.find((c) => c.crsNumber === clean) ?? null;
  if (!cfg.base) return { source: "mock", data: fromMock };
  try {
    const { value, cached } = await getJson<CidbPage<CidbContractor>>(`/api/contractors?crsNumber=${encodeURIComponent(clean)}`, cfg, fetcher);
    // Only accept an exact CRS match: an ignored filter must never "verify" the wrong company.
    const match = (value.items ?? []).find((c) => String(c.crsNumber).trim() === clean);
    return { source: cached ? "cache" : "live", data: match ? toSummary(match) : null };
  } catch (e) {
    if (e instanceof RegisterError && e.status === 404) return { source: "live", data: null };
    return { source: "mock", data: fromMock, warning: (e as Error).message };
  }
}

export async function getContractor(id: string, fetcher: Fetcher = fetch, env = process.env): Promise<RegisterResult<ContractorSummary | null>> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new RegisterError(422, "Register id must be a GUID.");
  const cfg = registerConfig(env);
  const fromMock = MOCK.find((c) => c.registerId === id) ?? null;
  if (!cfg.base) return { source: "mock", data: fromMock };
  try {
    const { value, cached } = await getJson<CidbContractor>(`/api/contractors/${id}`, cfg, fetcher);
    return { source: cached ? "cache" : "live", data: value?.id ? toSummary(value) : null };
  } catch (e) {
    if (e instanceof RegisterError && e.status === 404) return { source: "live", data: null };
    return { source: "mock", data: fromMock, warning: (e as Error).message };
  }
}
