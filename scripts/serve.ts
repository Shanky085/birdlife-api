/**
 * The local server, on a Postgres in memory: no account and no credentials.
 *
 *   pnpm dev                                      # no name lists
 *   pnpm dev <birdlifenorge/web>/apps/tools/data  # with the committee tool's lists
 */
import { serve } from '@hono/node-server';

import { createApp } from '../src/app.js';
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

serve({ fetch: createApp(db).fetch, port: PORT }, () => {
  console.log(`BirdLife Norge API on http://localhost:${PORT}`);
});
