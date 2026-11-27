// Cross-platform helper (Windows PowerShell/CMD, macOS, Linux):
// creates .env from .env.example on first install so Prisma and Next.js find DATABASE_URL.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const env = join(root, ".env");
const example = join(root, ".env.example");
if (!existsSync(env) && existsSync(example)) {
  copyFileSync(example, env);
  console.log("[setup] Created .env from .env.example");
} else if (existsSync(env) && existsSync(example)) {
  const current = readFileSync(env, "utf8");
  const have = new Set(
    current
      .split(/\r?\n/)
      .map((line) => line.match(/^([A-Z0-9_]+)=/)?.[1])
      .filter(Boolean),
  );
  const missing = readFileSync(example, "utf8")
    .split(/\r?\n/)
    .filter((line) => {
      const key = line.match(/^([A-Z0-9_]+)=/)?.[1];
      return key && !have.has(key);
    });
  if (missing.length) {
    appendFileSync(env, `\n${missing.join("\n")}\n`);
    console.log(`[setup] Added missing .env keys: ${missing.map((line) => line.split("=")[0]).join(", ")}`);
  }
}
mkdirSync(join(root, "storage", "uploads"), { recursive: true });
