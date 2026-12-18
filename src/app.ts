import { OpenAPIHono } from '@hono/zod-openapi';
import { Scalar } from '@scalar/hono-api-reference';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';

import type { Db } from './db/client.js';
import { OPENAPI_CONFIG, OPENAPI_PATH } from './openapi.js';
import { problem, statusTitle } from './problem.js';
import { addHealth } from './routes/health.js';
import { addNameListChanges } from './routes/name-list-changes.js';
import { addNameListDownload } from './routes/name-list-download.js';
import {
  addNameListPublish,
  type Publisher,
} from './routes/name-list-publish.js';
import { addNameListSpecies } from './routes/name-list-species.js';
import { addNameListTaxa } from './routes/name-list-taxa.js';
import { addNameLists } from './routes/name-lists.js';
import { addSpecies } from './routes/species.js';

/**
 * The API over a database: every route, its OpenAPI document and the
 * reference page. Name lists can be published where a publisher is given.
 */
export function createApp(db: Db, publisher?: Publisher) {
  const app = new OpenAPIHono({
    defaultHook: (result, c) => {
      if (!result.success)
        return problem(
          c,
          400,
          statusTitle(400),
          result.error.issues
            .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
            .join('; ')
        );
    },
  });

  // Open data is readable from every origin; nothing here reads a cookie.
  app.use('/v1/*', cors({ origin: '*', allowMethods: ['GET', 'HEAD'] }));

  addHealth(app);
  addNameLists(app, db);
  addNameListSpecies(app, db);
  addNameListDownload(app, db);
  addNameListTaxa(app, db);
  addNameListChanges(app, db);
  addNameListPublish(app, publisher);
  addSpecies(app, db);

  app.doc31(OPENAPI_PATH, OPENAPI_CONFIG);
  app.get('/', Scalar({ url: OPENAPI_PATH, pageTitle: 'BirdLife Norge API' }));

  app.notFound((c) =>
    problem(c, 404, 'Not Found', `No resource answers at ${c.req.path}.`)
  );
  app.onError((error, c) => {
    if (error instanceof HTTPException)
      return problem(c, error.status, statusTitle(error.status), error.message);
    // The host's logs are the only record of an error the response hides.
    console.error(error);
    return problem(c, 500, statusTitle(500));
  });

  return app;
}
