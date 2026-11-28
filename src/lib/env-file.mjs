import { existsSync, readFileSync } from "node:fs";

/** Fail when .env defines the same key twice. Next.js keeps the last value; a hand-rolled loader kept the first, so the app and Prisma could talk to different databases. */
export function assertNoDuplicateEnvKeys(path = ".env") {
  if (!existsSync(path)) return;
  const seen = new Map();
  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^([A-Z0-9_]+)=/);
    if (!match) continue;
    const key = match[1];
    if (seen.has(key)) {
      throw new Error(
        `.env defines ${key} more than once (lines ${seen.get(key)} and ${i + 1}). Keep a single value. Next.js would use the last one and other scripts the first, so the app can hit the wrong database.`,
      );
    }
    seen.set(key, i + 1);
  }
}
