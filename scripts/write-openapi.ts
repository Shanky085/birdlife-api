import { writeFileSync } from 'node:fs';

import { createApp } from '../src/app.js';
import { OPENAPI_CONFIG } from '../src/openapi.js';
import { memoryDb } from './memory-db.js';

const [file] = process.argv.slice(2);
if (!file) throw new Error('Usage: write-openapi <file>');

// The document comes from the routes; no route runs, so the database stays empty.
const app = createApp(await memoryDb());
writeFileSync(
  file,
  `${JSON.stringify(app.getOpenAPI31Document(OPENAPI_CONFIG), null, 2)}\n`
);
