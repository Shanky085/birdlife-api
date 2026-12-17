import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';

import { UNTIL_NEXT_LIST } from '../cache.js';
import type { Db } from '../db/client.js';
import {
  findListBefore,
  findSpeciesChanges,
  findTaxonChanges,
  hasNameList,
} from '../name-lists/queries.js';
import {
  badRequest,
  CURRENT,
  ListId,
  listNotFound,
  notFound,
  redirectToCurrent,
  toCurrent,
} from './name-list-path.js';

const ChangeSide = z
  .object({
    scientificName: z.string().openapi({
      description: 'The scientific name in that list.',
      example: 'Cygnus buccinator',
    }),
    norwegianName: z.string().nullable().openapi({
      description:
        'The Norwegian name in that list; null where the list gives none.',
      example: 'trompetsvane',
    }),
    order: z.string().nullable().openapi({
      description:
        'The scientific name of the order that list places it in; null for an order.',
      example: 'Anseriformes',
    }),
    family: z.string().nullable().openapi({
      description:
        'The scientific name of the family that list places a species in; null for an order or a family.',
      example: 'Anatidae',
    }),
  })
  .openapi('ChangeSide', {
    description: 'An order, a family or a species as one list has it.',
  });

const ListChange = z
  .object({
    rank: z.enum(['order', 'family', 'species']).openapi({
      description: 'What changed: an order, a family or a species.',
      example: 'species',
    }),
    change: z.enum(['added', 'removed', 'changed']).openapi({
      description:
        '`added`: only this list has it. `removed`: only the list before has it. `changed`: both have it, and its name or place differs.',
      example: 'changed',
    }),
    avibaseId: z.string().nullable().openapi({
      description:
        'The Avibase ID of a species, which is what matches it between the two lists; null for an order or a family, which are matched on scientific name.',
      example: 'avibase-B86C504C',
    }),
    before: z.union([ChangeSide, z.null()]).openapi({
      description: 'How the list before has it; null when it was added.',
    }),
    after: z.union([ChangeSide, z.null()]).openapi({
      description: 'How this list has it; null when it was removed.',
    }),
  })
  .openapi('ListChange', {
    description: 'One difference between a list and the list before it.',
  });

const ListChanges = z
  .object({
    previousListId: z.string().nullable().openapi({
      description:
        'The `id` of the list this one is compared with: the list with the highest version below its own. Null for the first list with a version and for a list from before AviList, which are compared with nothing.',
      example: '1.0.0',
    }),
    data: z.array(ListChange).openapi({
      description:
        'Every difference: the orders, then the families, then the species, each in list sequence, with a removed entry at its place in the list before. The collection is whole, not paged. Empty when `previousListId` is null.',
    }),
  })
  .openapi('ListChanges', {
    description: 'What differs between a name list and the list before it.',
  });

const getListChanges = createRoute({
  method: 'get',
  path: '/v1/name-lists/{listId}/changes',
  operationId: 'getNameListChanges',
  tags: ['Name lists'],
  summary: 'List what changed in a name list',
  description:
    'Every order, family and species that differs from the list with the version before: added, removed, or with another scientific name, Norwegian name, family or order. The answer is worked out from the two lists themselves; the committee’s own summary is `changelog` on the list. The lists from before AviList are not compared.',
  request: { params: z.object({ listId: ListId }) },
  responses: {
    200: {
      description: 'The list’s changes.',
      content: { 'application/json': { schema: ListChanges } },
    },
    307: toCurrent('/changes'),
    400: badRequest,
    404: notFound,
  },
});

type Side = {
  scientificName: string;
  name: string | null;
  order: string | null;
  family?: string;
};

const toSide = (side: Side | null) =>
  side && {
    scientificName: side.scientificName,
    norwegianName: side.name,
    order: side.order,
    family: side.family ?? null,
  };

/** `GET /v1/name-lists/{listId}/changes`. */
export function addNameListChanges(app: OpenAPIHono, db: Db) {
  app.openapi(getListChanges, async (c) => {
    const { listId } = c.req.valid('param');
    if (listId === CURRENT) return redirectToCurrent(c, db);
    const [exists, previousListId] = await Promise.all([
      hasNameList(db, listId),
      findListBefore(db, listId),
    ]);
    if (!exists) return listNotFound(c, listId);

    const [orders, families, species] = previousListId
      ? await Promise.all([
          findTaxonChanges(db, listId, previousListId, 'order'),
          findTaxonChanges(db, listId, previousListId, 'family'),
          findSpeciesChanges(db, listId, previousListId),
        ])
      : [[], [], []];
    const changes = (
      rank: 'order' | 'family' | 'species',
      rows: {
        before: (Side & { avibaseId?: string | null }) | null;
        after: (Side & { avibaseId?: string | null }) | null;
      }[]
    ) =>
      rows.map(({ before, after }) => ({
        rank,
        change: !before
          ? ('added' as const)
          : !after
            ? ('removed' as const)
            : ('changed' as const),
        avibaseId: (after ?? before)?.avibaseId ?? null,
        before: toSide(before),
        after: toSide(after),
      }));

    return c.json(
      {
        previousListId: previousListId ?? null,
        data: [
          ...changes('order', orders),
          ...changes('family', families),
          ...changes('species', species),
        ],
      },
      200,
      { 'Cache-Control': UNTIL_NEXT_LIST }
    );
  });
}
