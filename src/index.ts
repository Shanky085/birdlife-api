import { neon, Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { drizzle as drizzlePool } from 'drizzle-orm/neon-serverless';
import type { Env, Hono } from 'hono';

import { createApp } from './app.js';
import { CASING } from './db/client.js';
import * as schema from './db/schema.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL to the name lists database.');
const publishUrl = process.env.PUBLISH_DATABASE_URL;
if (!publishUrl) {
  throw new Error(
    'Set PUBLISH_DATABASE_URL to the name lists database, as the role that publishes.'
  );
}
const publishToken = process.env.PUBLISH_TOKEN;
if (!publishToken) {
  throw new Error('Set PUBLISH_TOKEN to the secret a publisher sends.');
}

// Vercel serves the default export of the file that imports `hono`, and finds
// it by that import: the type is here for Vercel as much as for the compiler.
const app: Hono<Env> = createApp(
  drizzle({ client: neon(url), schema, casing: CASING }),
  {
    token: publishToken,
    // Publishing needs a transaction, which takes a connection; it is opened
    // for the one request and closed after it.
    withDb: async (run) => {
      const pool = new Pool({ connectionString: publishUrl });
      try {
        return await run(drizzlePool({ client: pool, schema, casing: CASING }));
      } finally {
        await pool.end();
      }
    },
  }
);

export default app;
