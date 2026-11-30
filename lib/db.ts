import { PrismaClient } from "@prisma/client";

const cache = globalThis as unknown as { pointsDatabase?: PrismaClient };
export const db = cache.pointsDatabase ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") cache.pointsDatabase = db;
