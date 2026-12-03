import "server-only";
import { PrismaClient } from "@prisma/client";

// One client per server process; in development the module is reloaded often, so it is kept on globalThis.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
// Reuse the dev singleton during ordinary HMR, but replace it after a Prisma schema
// change so new delegates exist without leaving a stale client on globalThis.
const previous = globalForPrisma.prisma;
export const prisma = previous && "demoWalletEntry" in previous ? previous : new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
