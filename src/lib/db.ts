import { PrismaNeonHTTP } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";

/**
 * Database access singleton (PRD §2 tech baseline: Neon PostgreSQL free tier).
 *
 * Uses the PrismaNeonHTTP driver adapter, which connects to Neon over
 * HTTPS/443 (Neon HTTP proxy) instead of raw TCP 5432.
 * Rationale (M1): the development machine's network resets PostgreSQL TLS
 * traffic on port 5432 (verified: TCP reachable, TLS ClientHello gets RST),
 * while HTTPS to the same host works fine - proven by the migration and seed
 * runs. Note: @neondatabase/serverless `Pool` in Node.js uses raw TCP, and
 * HTTP mode does not support interactive transactions (upserts/$transaction),
 * so query code must use non-transactional writes. This is also a supported
 * connection mode on Vercel deployments.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrisma(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env first.");
  }
  // PrismaNeonHTTP takes the connection string directly (not a neon() client).
  // arrayMode/fullResults must be false for Prisma's result mapping.
  const adapter = new PrismaNeonHTTP(connectionString, {
    arrayMode: false,
    fullResults: false,
  });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrisma();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
