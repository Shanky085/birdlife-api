import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';

import { createApp } from './app.js';
import { CASING } from './db/client.js';
import * as schema from './db/schema.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL to the name lists database.');

// Vercel serves the default export of src/index.ts.
export default createApp(
  drizzle({ client: neon(url), schema, casing: CASING })
);
