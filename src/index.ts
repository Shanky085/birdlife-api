import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import type { Env, Hono } from 'hono';

import { createApp } from './app.js';
import { CASING } from './db/client.js';
import * as schema from './db/schema.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL to the name lists database.');

// Vercel serves the default export of the file that imports `hono`, and finds
// it by that import: the type is here for Vercel as much as for the compiler.
const app: Hono<Env> = createApp(
  drizzle({ client: neon(url), schema, casing: CASING })
);

export default app;
