import { OpenAPIHono } from '@hono/zod-openapi';
import { Scalar } from '@scalar/hono-api-reference';
import { HTTPException } from 'hono/http-exception';

import { OPENAPI_CONFIG, OPENAPI_PATH } from './openapi.js';
import { problem, statusTitle } from './problem.js';
import { addHealth } from './routes/health.js';

/** The API: every route, its OpenAPI document and the reference page. */
export const app = new OpenAPIHono({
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

addHealth(app);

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
