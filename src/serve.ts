import { serve } from '@hono/node-server';

import { app } from './app.js';

const PORT = 8787;

serve({ fetch: app.fetch, port: PORT }, () => {
  console.log(`BirdLife Norge API on http://localhost:${PORT}`);
});
