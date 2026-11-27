import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

// Use a module-level singleton to avoid creating multiple PrismaClient instances
// during hot-reload in Next.js dev mode.
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
