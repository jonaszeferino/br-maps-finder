import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"

const globalForDb = globalThis as unknown as { pool?: Pool }

/** pg v8 treats require/prefer/verify-ca as verify-full and warns; make it explicit. */
function pgConnectionString(url: string | undefined) {
  if (!url) {
    throw new Error("DATABASE_URL is not set")
  }
  return url.replace(
    /([?&])sslmode=(prefer|require|verify-ca)\b/g,
    "$1sslmode=verify-full",
  )
}

export const pool =
  globalForDb.pool ??
  new Pool({ connectionString: pgConnectionString(process.env.DATABASE_URL) })

if (process.env.NODE_ENV !== "production") globalForDb.pool = pool

export const db = drizzle(pool, { schema })
