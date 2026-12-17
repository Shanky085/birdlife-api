import { writeFileSync } from 'node:fs';

import { app } from '../src/app.js';
import { OPENAPI_CONFIG } from '../src/openapi.js';

const [file] = process.argv.slice(2);
if (!file) throw new Error('Usage: write-openapi <file>');

writeFileSync(
  file,
  `${JSON.stringify(app.getOpenAPI31Document(OPENAPI_CONFIG), null, 2)}\n`
);
