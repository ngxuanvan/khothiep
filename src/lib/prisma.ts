import { PrismaClient } from "@prisma/client";
import { guardProductionDatabaseClient } from "./production-database-policy.ts";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  guardProductionDatabaseClient(() => new PrismaClient({
    // Prisma query errors can include user-submitted arguments. API responses
    // report sanitized failures; never emit those arguments into application logs.
    log: [],
    ...(process.env.DATABASE_URL ? { datasources: { db: { url: process.env.DATABASE_URL } } } : {}),
  }));

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
