/* Run scheduled jobs once (for cron): `npm run jobs:tick` */
import { runScheduledJobs } from "../src/lib/jobs";
import { prisma } from "../src/lib/db";

runScheduledJobs()
  .then((r) => console.log(JSON.stringify(r)))
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
