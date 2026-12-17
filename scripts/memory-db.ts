import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';

import { CASING } from '../src/db/client.js';
import * as schema from '../src/db/schema.js';

/** A Postgres in memory with the migrations applied: for tests and `pnpm dev`. */
export async function memoryDb() {
  const db = drizzle({ client: new PGlite(), schema, casing: CASING });
  await migrate(db, { migrationsFolder: 'migrations' });
  return db;
}
