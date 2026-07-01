/**
 * Drizzle client over the Neon serverless HTTP driver.
 *
 * The HTTP driver is stateless (no long-lived pool), which is the recommended
 * shape for Vercel serverless / Edge-adjacent Node functions. A module-level
 * singleton avoids re-creating the client on every hot import.
 */

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { env } from "@/lib/env";
import * as schema from "@/lib/db/schema";

const sql = neon(env.databaseUrl);

export const db = drizzle(sql, { schema });

export { schema };
