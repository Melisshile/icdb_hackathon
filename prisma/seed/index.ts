import "./load-env";
import { PrismaClient } from "@prisma/client";
import { seedDemo } from "./demo";
import { seedReference } from "./reference";

const referenceOnly = process.argv.includes("--reference");
const demoOnly = process.argv.includes("--demo");
const prisma = new PrismaClient();

async function main() {
  if (!demoOnly) {
    const counts = await seedReference(prisma);
    console.log(`[seed:reference] ${JSON.stringify(counts)}`);
  }
  if (!referenceOnly) await seedDemo(prisma);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : "seed failed");
    await prisma.$disconnect();
    process.exit(1);
  });
