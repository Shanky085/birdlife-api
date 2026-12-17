import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

import type * as schema from './schema.js';

/** A Drizzle client over the schema, whichever Postgres driver it runs on. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/** How column names are written in the database; the migrations and every client use it. */
export const CASING = 'snake_case';
