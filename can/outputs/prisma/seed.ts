import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
async function main() {
  await prisma.eventSettings.upsert({
    where: { id: "main" },
    update: {},
    create: { id: "main", submissionsOpen: false },
  });
  console.log("Created placeholder event settings. Create the first admin through the secure setup flow before deployment.");
}
main().finally(() => prisma.$disconnect());
