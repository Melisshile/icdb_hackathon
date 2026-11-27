// Cross-platform helper (Windows PowerShell/CMD, macOS, Linux):
// creates .env from .env.example on first install so Prisma and Next.js find DATABASE_URL.
import { existsSync, copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const env = join(root, ".env");
const example = join(root, ".env.example");
if (!existsSync(env) && existsSync(example)) {
  copyFileSync(example, env);
  console.log("[setup] Created .env from .env.example");
}
mkdirSync(join(root, "storage", "uploads"), { recursive: true });
