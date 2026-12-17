/**
 * The local server, on a Postgres in memory: no account and no credentials.
 *
 *   pnpm dev               # no name lists
 *   pnpm dev <list files>  # with the lists in a folder of name list files
 */
import { serve } from '@hono/node-server';

import { createApp } from '../src/app.js';
import type { Publisher } from '../src/routes/name-list-publish.js';
import { importNameLists } from './import.js';
import { memoryDb } from './memory-db.js';
import { readNameListFiles } from './name-list-files.js';

const PORT = 8787;

const db = await memoryDb();
const [folder] = process.argv.slice(2);
if (folder) {
  for (const line of await importNameLists(db, readNameListFiles(folder))) {
    console.log(line);
  }
}

// A list published here lasts until the server stops.
const publisher: Publisher = { token: 'local', withDb: (run) => run(db) };

serve({ fetch: createApp(db, publisher).fetch, port: PORT }, () => {
  console.log(`BirdLife Norge API on http://localhost:${PORT}`);
  console.log(`Publishing takes the secret "${publisher.token}"`);
});
