import { defineConfig } from 'drizzle-kit';

import { databaseUrl } from './scripts/database-url.js';
import { CASING } from './src/db/client.js';

// `generate` compares the schema with the committed migrations and needs no
// database; every other command connects.
const isGenerate = process.argv.includes('generate');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './migrations',
  casing: CASING,
  dbCredentials: { url: isGenerate ? '' : databaseUrl() },
});
