/**
 * Imports the committee tool's name list files into the name lists database:
 * an AviList release, the NNKF lists with a semantic version, and NNKF's lists
 * from before AviList.
 *
 *   pnpm db:import <birdlifenorge/web>/apps/tools/data
 *
 * A published list never changes: a list the database already has is skipped,
 * never overwritten.
 */
import { Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';

import { CASING } from '../src/db/client.js';
import * as schema from '../src/db/schema.js';
import { databaseUrl } from './database-url.js';
import { importNameLists } from './import.js';
import { readNameListFiles } from './name-list-files.js';

const [folder] = process.argv.slice(2);
if (!folder) throw new Error('Pass the committee tool’s data folder.');
const files = readNameListFiles(folder);

const url = databaseUrl();
console.log(`Importing into ${new URL(url).host}`);
const pool = new Pool({ connectionString: url });
try {
  const report = await importNameLists(
    drizzle({ client: pool, schema, casing: CASING }),
    files
  );
  for (const line of report) console.log(line);
} finally {
  await pool.end();
}
