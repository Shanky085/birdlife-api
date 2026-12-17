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
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';

import { CASING } from '../src/db/client.js';
import * as schema from '../src/db/schema.js';
import { databaseUrl } from './database-url.js';
import { importNameLists } from './import.js';
import { AviListFile, EarlierFile, NnkfFile } from './name-list-files.js';

const [folder] = process.argv.slice(2);
if (!folder) throw new Error('Pass the committee tool’s data folder.');

const read = (file: string): unknown =>
  JSON.parse(readFileSync(join(folder, file), 'utf8'));

const lists = readdirSync(folder)
  .filter((file) => /^nnkf-\d+\.\d+\.\d+\.json$/.test(file))
  .map((file) => NnkfFile.parse(read(file)));
const aviLists = [...new Set(lists.map((list) => list.aviListVersion))].map(
  (version) => AviListFile.parse(read(`avilist-${version}.json`))
);
const earlier = readdirSync(join(folder, 'history'))
  .filter((file) => file.endsWith('.json'))
  .map((file) => EarlierFile.parse(read(join('history', file))));

const url = databaseUrl();
console.log(`Importing into ${new URL(url).host}`);
const pool = new Pool({ connectionString: url });
try {
  const report = await importNameLists(
    drizzle({ client: pool, schema, casing: CASING }),
    {
      aviLists,
      lists,
      earlier,
    }
  );
  for (const line of report) console.log(line);
} finally {
  await pool.end();
}
