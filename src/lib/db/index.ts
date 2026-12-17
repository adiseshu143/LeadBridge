import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import {
  drizzle as drizzlePg,
  type NodePgDatabase,
} from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type DatabaseClient = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
  dbClient?: DatabaseClient;
};

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && (url.startsWith("postgres://") || url.startsWith("postgresql://")));
}

export function isDemoModeEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.LEADBRIDGE_DEMO_MODE === "true" &&
    !isDatabaseConfigured()
  );
}

function createDbClient(): DatabaseClient {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Set DATABASE_URL in .env.local to connect to Neon PostgreSQL."
    );
  }

  const isLocalhost =
    url.includes("localhost") ||
    url.includes("127.0.0.1") ||
    url.includes("::1");

  if (!isLocalhost && url.includes("neon.tech")) {
    const sql = neon(url);
    return drizzleNeon(sql, { schema }) as unknown as DatabaseClient;
  }

  if (!globalForDb.pgPool) {
    globalForDb.pgPool = new Pool({
      connectionString: url,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
  }

  return drizzlePg(globalForDb.pgPool, { schema });
}

export function getDb(): DatabaseClient {
  if (!globalForDb.dbClient) {
    globalForDb.dbClient = createDbClient();
  }
  return globalForDb.dbClient;
}
