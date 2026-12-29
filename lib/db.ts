import "server-only";
import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import pg from "pg";

let pool: Promise<pg.Pool> | undefined;

/** Amplify's Postgres, or any Postgres at DEV_DATABASE_URL when the local stack isn't running. */
async function connect(): Promise<pg.Pool> {
  const url = process.env.DEV_DATABASE_URL;
  if (url) return new pg.Pool({ connectionString: url, max: 5 });
  return new pg.Pool({ ...(await createDatabaseConnector().pgConfig()), max: 5 });
}

export async function query<T extends pg.QueryResultRow>(sql: string, values: unknown[] = []): Promise<T[]> {
  pool ??= connect().catch((error) => {
    pool = undefined; // let the next request try again
    throw error;
  });
  return (await (await pool).query<T>(sql, values)).rows;
}
