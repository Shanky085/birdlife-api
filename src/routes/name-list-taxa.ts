import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';

import { PUBLISHED_LIST } from '../cache.js';
import type { Db } from '../db/client.js';
import { findListTaxa, hasNameList } from '../name-lists/queries.js';
import {
  badRequest,
  CURRENT,
  ListId,
  listNotFound,
  notFound,
  redirectToCurrent,
  toCurrent,
} from './name-list-path.js';

const taxonFields = {
  sequence: z.number().int().openapi({
    description: 'Its place in the list’s sequence, from 1.',
    example: 2,
  }),
  norwegianName: z.string().nullable().openapi({
    description:
      'The Norwegian name in this list; null where the list gives none.',
    example: 'Andefugler',
  }),
  speciesCount: z.number().int().openapi({
    description: 'How many of the list’s species it holds.',
    example: 178,
  }),
};

const ListOrder = z
  .object({
    scientificName: z.string().openapi({
      description: 'The scientific name of the order.',
      example: 'Anseriformes',
    }),
    ...taxonFields,
  })
  .openapi('ListOrder', { description: 'An order in a name list.' });

const ListFamily = z
  .object({
    scientificName: z.string().openapi({
      description: 'The scientific name of the family.',
      example: 'Anatidae',
    }),
    order: z.string().openapi({
      description: 'The scientific name of the family’s order in the list.',
      example: 'Anseriformes',
    }),
    ...taxonFields,
  })
  .openapi('ListFamily', { description: 'A family in a name list.' });

const ListOrders = z
  .object({
    data: z.array(ListOrder).openapi({
      description: 'Every order of the list, in the list’s sequence.',
    }),
  })
  .openapi('ListOrders', { description: 'The orders in a name list.' });

const ListFamilies = z
  .object({
    data: z.array(ListFamily).openapi({
      description: 'The families, in the list’s sequence.',
    }),
  })
  .openapi('ListFamilies', { description: 'The families in a name list.' });

const getListOrders = createRoute({
  method: 'get',
  path: '/v1/name-lists/{listId}/orders',
  operationId: 'getNameListOrders',
  tags: ['Name lists'],
  summary: 'List the orders in a name list',
  description:
    'Every order of a list, in the list’s sequence, with its Norwegian name and how many species it holds.',
  request: { params: z.object({ listId: ListId }) },
  responses: {
    200: {
      description: 'The list’s orders.',
      content: { 'application/json': { schema: ListOrders } },
    },
    307: toCurrent('/orders'),
    400: badRequest,
    404: notFound,
  },
});

const getListFamilies = createRoute({
  method: 'get',
  path: '/v1/name-lists/{listId}/families',
  operationId: 'getNameListFamilies',
  tags: ['Name lists'],
  summary: 'List the families in a name list',
  description:
    'Every family of a list, in the list’s sequence, with its Norwegian name, its order and how many species it holds. `order` narrows it to one order.',
  request: {
    params: z.object({ listId: ListId }),
    query: z.object({
      order: z
        .string()
        .regex(/^[A-Z][a-z]+$/)
        .optional()
        .openapi({
          param: { name: 'order', in: 'query' },
          description:
            'Only the families in this order, by its scientific name as the list writes it.',
          example: 'Anseriformes',
        }),
    }),
  },
  responses: {
    200: {
      description: 'The list’s families.',
      content: { 'application/json': { schema: ListFamilies } },
    },
    307: toCurrent('/families'),
    400: badRequest,
    404: notFound,
  },
});

/** `GET /v1/name-lists/{listId}/orders` and `GET /v1/name-lists/{listId}/families`. */
export function addNameListTaxa(app: OpenAPIHono, db: Db) {
  app.openapi(getListOrders, async (c) => {
    const { listId } = c.req.valid('param');
    if (listId === CURRENT) return redirectToCurrent(c, db);
    const [exists, rows] = await Promise.all([
      hasNameList(db, listId),
      findListTaxa(db, listId, 'order'),
    ]);
    if (!exists) return listNotFound(c, listId);
    return c.json(
      {
        data: rows.map(({ order: _order, ...taxon }) => taxon),
      },
      200,
      { 'Cache-Control': PUBLISHED_LIST }
    );
  });

  app.openapi(getListFamilies, async (c) => {
    const { listId } = c.req.valid('param');
    if (listId === CURRENT) return redirectToCurrent(c, db);
    const [exists, rows] = await Promise.all([
      hasNameList(db, listId),
      findListTaxa(db, listId, 'family', c.req.valid('query').order),
    ]);
    if (!exists) return listNotFound(c, listId);
    return c.json(
      {
        // The table's check constraint gives every family an order.
        data: rows.map((family) => ({ ...family, order: family.order! })),
      },
      200,
      { 'Cache-Control': PUBLISHED_LIST }
    );
  });
}
