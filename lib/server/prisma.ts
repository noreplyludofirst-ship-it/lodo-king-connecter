import "server-only";
import { PrismaClient } from "@prisma/client";

// One client per server process; in development the module is reloaded often, so it is kept on globalThis.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
