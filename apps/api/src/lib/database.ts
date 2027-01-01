import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;

export const database = connectionString
  ? new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 5_000,
      ...(process.env.NODE_ENV === "production"
        ? { ssl: { rejectUnauthorized: true } }
        : {}),
    })
  : null;

export async function checkDatabase(): Promise<boolean> {
  if (!database) return false;
  try {
    await database.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
