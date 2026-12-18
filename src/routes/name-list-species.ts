import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';

import { PUBLISHED_LIST } from '../cache.js';
import type { Db } from '../db/client.js';
import { findListSpecies, hasNameList } from '../name-lists/queries.js';
import { problem, statusTitle } from '../problem.js';
import {
  badRequest,
  CURRENT,
  ListId,
  listNotFound,
  notFound,
  redirectToCurrent,
  toCurrent,
} from './name-list-path.js';

/** How many species a page holds when the request does not say. */
const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 1000;

/**
 * A cursor is the sequence of a page's last species, encoded so a client
 * passes it on and does not build one.
 */
const toCursor = (sequence: number) =>
  Buffer.from(String(sequence)).toString('base64url');

/** The sequence a cursor names; undefined when it is not one of ours. */
function fromCursor(cursor: string): number | undefined {
  const sequence = Buffer.from(cursor, 'base64url').toString();
  return /^\d{1,9}$/.test(sequence) ? Number(sequence) : undefined;
}

/**
 * A scientific name written the way every list writes one: the genus with a
 * capital letter, the rest in lower case, one space between words.
 */
function toScientificName(written: string): string {
  const [genus = '', ...rest] = written
    .toLowerCase()
    .split(/[\s_+-]+/)
    .filter(Boolean);
  return [genus.charAt(0).toUpperCase() + genus.slice(1), ...rest].join(' ');
}

/** The scientific name of an order or family, as a query parameter. */
const taxonFilter = (name: 'order' | 'family', example: string) =>
  z
    .string()
    .regex(/^[A-Z][a-z]+$/)
    .optional()
    .openapi({
      param: { name, in: 'query' },
      description: `Only the species in this ${name}, by its scientific name as the list writes it.`,
      example,
    });

/** A species in a name list, with its Norwegian name there. */
export const ListSpecies = z
  .object({
    sequence: z.number().int().openapi({
      description:
        'The species’ place in the list’s taxonomic sequence, from 1.',
      example: 176,
    }),
    avibaseId: z.string().nullable().openapi({
      description:
        'The Avibase ID: the key that stays the same across lists. On a list from before AviList it is BirdLife Norge’s link to today’s species, and null where there is none.',
      example: 'avibase-B86C504C',
    }),
    scientificName: z.string().openapi({
      description: 'The scientific name as the list writes it.',
      example: 'Cygnus buccinator',
    }),
    norwegianName: z.string().openapi({
      description: 'The Norwegian name NNKF gives the species in this list.',
      example: 'trompetsvane',
    }),
    englishName: z.string().nullable().openapi({
      description:
        'AviList’s English name; null on a list from before AviList.',
      example: 'Trumpeter Swan',
    }),
    order: z.string().openapi({
      description: 'The scientific name of the species’ order in the list.',
      example: 'Anseriformes',
    }),
    family: z.string().openapi({
      description: 'The scientific name of the species’ family in the list.',
      example: 'Anatidae',
    }),
    note: z.string().nullable().openapi({
      description:
        'The list’s own note on earlier names and spellings; null when it has none.',
      example: 'Tidligere trompetersvane.',
    }),
  })
  .openapi('ListSpecies', {
    description: 'A species in a name list, with its Norwegian name there.',
  });

const ListSpeciesPage = z
  .object({
    data: z.array(ListSpecies).openapi({
      description: 'The species of this page, in the list’s sequence.',
    }),
    nextCursor: z.string().nullable().openapi({
      description:
        'Pass it as `cursor` for the next page; null on the last page.',
      example: 'MTAw',
    }),
  })
  .openapi('ListSpeciesPage', {
    description: 'A page of the species in a name list.',
  });

const getListSpecies = createRoute({
  method: 'get',
  path: '/v1/name-lists/{listId}/species',
  operationId: 'getNameListSpecies',
  tags: ['Name lists'],
  summary: 'List the species in a name list',
  description:
    'The species a list names, in the list’s taxonomic sequence, a page at a time. `family` or `order` narrows it to one family or order, and `scientificName` to one species: the way from a scientific name to its Avibase ID.',
  request: {
    params: z.object({ listId: ListId }),
    query: z.object({
      family: taxonFilter('family', 'Anatidae'),
      order: taxonFilter('order', 'Anseriformes'),
      scientificName: z
        .string()
        .regex(/^[A-Za-z _+-]{0,100}$/)
        .regex(/[A-Za-z]/)
        .transform(toScientificName)
        .optional()
        .openapi({
          param: { name: 'scientificName', in: 'query' },
          type: 'string',
          description:
            'Only the species with this scientific name. Case does not matter, and a hyphen, underscore or plus separates words as a space does: `gavia-immer` finds *Gavia immer*. A list has a scientific name once, so the answer holds the species or nothing.',
          example: 'Gavia immer',
        }),
      limit: z
        .string()
        // Digits only: a coerced number would also take `1e2` and `0x10`.
        .regex(/^\d{1,4}$/)
        .transform(Number)
        .pipe(z.number().min(1).max(MAX_LIMIT))
        .default(DEFAULT_LIMIT)
        .openapi({
          param: { name: 'limit', in: 'query' },
          type: 'integer',
          minimum: 1,
          maximum: MAX_LIMIT,
          default: DEFAULT_LIMIT,
          description: 'How many species a page holds at most.',
          example: 100,
        }),
      cursor: z
        .string()
        .regex(/^[A-Za-z0-9_-]{1,16}$/)
        .optional()
        .openapi({
          param: { name: 'cursor', in: 'query' },
          description:
            'The `nextCursor` of the page before, as it was given; leave it out for the first page.',
          example: 'MTAw',
        }),
    }),
  },
  responses: {
    200: {
      description: 'A page of the list’s species.',
      content: { 'application/json': { schema: ListSpeciesPage } },
    },
    307: toCurrent('/species'),
    400: badRequest,
    404: notFound,
  },
});

/** `GET /v1/name-lists/{listId}/species`. */
export function addNameListSpecies(app: OpenAPIHono, db: Db) {
  app.openapi(getListSpecies, async (c) => {
    const { listId } = c.req.valid('param');
    if (listId === CURRENT) return redirectToCurrent(c, db);
    const { family, order, scientificName, limit, cursor } =
      c.req.valid('query');
    const after = cursor === undefined ? 0 : fromCursor(cursor);
    if (after === undefined) {
      return problem(
        c,
        400,
        statusTitle(400),
        'cursor: not a `nextCursor` this API gave.'
      );
    }
    const [exists, rows] = await Promise.all([
      hasNameList(db, listId),
      findListSpecies(db, listId, {
        after,
        limit,
        family,
        order,
        scientificName,
      }),
    ]);
    if (!exists) return listNotFound(c, listId);
    const data = rows.slice(0, limit);
    return c.json(
      {
        data,
        nextCursor:
          rows.length > limit ? toCursor(data.at(-1)!.sequence) : null,
      },
      200,
      { 'Cache-Control': PUBLISHED_LIST }
    );
  });
}
