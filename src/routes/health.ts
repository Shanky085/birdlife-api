import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';

const Health = z
  .object({
    status: z.literal('ok').openapi({
      description: 'Always `ok`: the API answers.',
      example: 'ok',
    }),
  })
  .openapi('Health', { description: 'Whether the API answers.' });

const getHealth = createRoute({
  method: 'get',
  path: '/v1/health',
  operationId: 'getHealth',
  tags: ['Health'],
  summary: 'Check that the API answers',
  description:
    'Answers `ok` while the API runs. Uptime checks call it; it reads no data.',
  responses: {
    200: {
      description: 'The API answers.',
      content: { 'application/json': { schema: Health } },
    },
  },
});

/** `GET /v1/health`. */
export function addHealth(app: OpenAPIHono) {
  app.openapi(getHealth, (c) =>
    c.json({ status: 'ok' as const }, 200, { 'Cache-Control': 'no-store' })
  );
}
