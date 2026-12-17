import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';

import { UNTIL_NEXT_LIST } from '../cache.js';
import type { Db } from '../db/client.js';
import { findCurrentListId } from '../name-lists/queries.js';
import {
  Problem,
  problem,
  PROBLEM_MEDIA_TYPE,
  statusTitle,
} from '../problem.js';
import { findSpeciesListings } from '../species/queries.js';

const AvibaseId = z
  .string()
  .regex(/^avibase-[0-9A-F]{8}$/)
  .openapi({
    param: { name: 'avibaseId', in: 'path' },
    description:
      'The species’ Avibase ID: the key that stays the same across lists.',
    example: 'avibase-B86C504C',
  });

const SpeciesName = z
  .object({
    listId: z.string().openapi({
      description: 'The `id` of the list.',
      example: 'ioc-14.2',
    }),
    listLabel: z.string().openapi({
      description: 'The list as NNKF names it.',
      example: 'IOC 14.2',
    }),
    publishedOn: z.iso.date().nullable().openapi({
      description: 'The date NNKF published the list; null when not given.',
      example: '2024-11-11',
    }),
    scientificName: z.string().openapi({
      description: 'The scientific name as that list writes it.',
      example: 'Cygnus buccinator',
    }),
    norwegianName: z.string().openapi({
      description: 'The Norwegian name in that list.',
      example: 'trompetersvane',
    }),
    note: z.string().nullable().openapi({
      description:
        'That list’s own note on earlier names and spellings; null when it has none.',
      example: 'Tidligere trompetsvane.',
    }),
  })
  .openapi('SpeciesName', {
    description: 'What one published list calls a species.',
  });

const Species = z
  .object({
    avibaseId: z.string().openapi({
      description: 'The species’ Avibase ID.',
      example: 'avibase-B86C504C',
    }),
    listId: z.string().openapi({
      description:
        'The `id` of the list the names and the taxonomy below are from: the newest list that has the species.',
      example: '1.0.0',
    }),
    isCurrent: z.boolean().openapi({
      description:
        'Whether that list is the official one. False for a species the official list does not have; the names below are then those of an older list.',
      example: true,
    }),
    scientificName: z.string().openapi({
      description: 'The scientific name.',
      example: 'Cygnus buccinator',
    }),
    norwegianName: z.string().openapi({
      description:
        'The Norwegian name NNKF gives the species in that list: the official name when `isCurrent` is true.',
      example: 'trompetsvane',
    }),
    englishName: z.string().nullable().openapi({
      description:
        'AviList’s English name; null when the species is only in lists from before AviList.',
      example: 'Trumpeter Swan',
    }),
    order: z.string().openapi({
      description: 'The scientific name of the species’ order.',
      example: 'Anseriformes',
    }),
    family: z.string().openapi({
      description: 'The scientific name of the species’ family.',
      example: 'Anatidae',
    }),
    names: z.array(SpeciesName).openapi({
      description:
        'The species in every published list that has it, oldest list first. A list from before AviList is here where BirdLife Norge has linked its species to this Avibase ID.',
    }),
  })
  .openapi('Species', {
    description:
      'A bird species with its Norwegian name in the newest list that has it, and what every list has called it.',
  });

const getSpecies = createRoute({
  method: 'get',
  path: '/v1/species/{avibaseId}',
  operationId: 'getSpecies',
  tags: ['Species'],
  summary: 'Get a species and its Norwegian names',
  description:
    'A species by its Avibase ID: its Norwegian name and taxonomy in the newest list that has it, and its name in every published list, oldest first. The answer changes when NNKF publishes a list, and when a link from a list from before AviList is corrected.',
  request: { params: z.object({ avibaseId: AvibaseId }) },
  responses: {
    200: {
      description: 'The species.',
      content: { 'application/json': { schema: Species } },
    },
    400: {
      description: 'The Avibase ID is not written as one is.',
      content: {
        [PROBLEM_MEDIA_TYPE]: {
          schema: Problem,
          example: {
            type: 'about:blank',
            title: 'Bad Request',
            status: 400,
            detail:
              'avibaseId: Invalid string: must match pattern /^avibase-[0-9A-F]{8}$/',
          },
        },
      },
    },
    404: {
      description: 'No published list has a species with that Avibase ID.',
      content: {
        [PROBLEM_MEDIA_TYPE]: {
          schema: Problem,
          example: {
            type: 'about:blank',
            title: 'Not Found',
            status: 404,
            detail: 'No name list has the species avibase-00000000.',
          },
        },
      },
    },
  },
});

/** `GET /v1/species/{avibaseId}`. */
export function addSpecies(app: OpenAPIHono, db: Db) {
  app.openapi(getSpecies, async (c) => {
    const { avibaseId } = c.req.valid('param');
    const [current, listings] = await Promise.all([
      findCurrentListId(db),
      findSpeciesListings(db, avibaseId),
    ]);
    const newest = listings.at(-1);
    if (!newest) {
      return problem(
        c,
        404,
        statusTitle(404),
        `No name list has the species ${avibaseId}.`
      );
    }
    return c.json(
      {
        avibaseId,
        listId: newest.listId,
        isCurrent: newest.listId === current,
        scientificName: newest.scientificName,
        norwegianName: newest.norwegianName,
        englishName: newest.englishName,
        order: newest.order,
        family: newest.family,
        names: listings.map((listing) => ({
          listId: listing.listId,
          listLabel: listing.label,
          publishedOn: listing.publishedOn,
          scientificName: listing.scientificName,
          norwegianName: listing.norwegianName,
          note: listing.note,
        })),
      },
      200,
      { 'Cache-Control': UNTIL_NEXT_LIST }
    );
  });
}
