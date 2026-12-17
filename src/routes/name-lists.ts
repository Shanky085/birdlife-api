import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';

import { PUBLISHED_LIST, UNTIL_NEXT_LIST } from '../cache.js';
import type { Db } from '../db/client.js';
import {
  findCurrentListId,
  findNameList,
  findNameLists,
  type NameListRow,
} from '../name-lists/queries.js';
import {
  Problem,
  problem,
  PROBLEM_MEDIA_TYPE,
  statusTitle,
} from '../problem.js';

/** The list id that stands for the official list. */
const CURRENT = 'current';

const Taxonomy = z
  .object({
    source: z.literal('AviList').openapi({
      description: 'The checklist the list follows.',
      example: 'AviList',
    }),
    version: z.string().openapi({
      description: 'The release of the checklist.',
      example: 'v2025',
    }),
    license: z.string().openapi({
      description: 'The licence of the checklist’s own fields.',
      example: 'CC BY 4.0',
    }),
    citation: z.string().openapi({
      description: 'The credit the licence asks for.',
      example:
        'AviList Core Team. 2025. AviList: The Global Avian Checklist, v2025.',
    }),
    doi: z.string().openapi({
      description: 'The DOI of the release.',
      example: 'https://doi.org/10.2173/avilist.v2025',
    }),
  })
  .openapi('Taxonomy', {
    description:
      'The checklist a name list follows: the source of its Avibase IDs, scientific and English names, orders, families and sequence.',
  });

const NameList = z
  .object({
    id: z.string().openapi({
      description:
        'The list in a path: a semantic version, or for a list from before AviList the IOC version it followed or its year.',
      example: '1.0.0',
    }),
    kind: z.enum(['versioned', 'earlier']).openapi({
      description:
        '`versioned`: a list with a semantic version, keyed by Avibase ID. `earlier`: a list NNKF published before it followed AviList, keyed by scientific name.',
      example: 'versioned',
    }),
    label: z.string().openapi({
      description: 'The list as NNKF names it.',
      example: '1.0.0',
    }),
    publishedOn: z.iso.date().nullable().openapi({
      description: 'The date NNKF published the list; null when not given.',
      example: '2025-06-11',
    }),
    changelog: z.string().nullable().openapi({
      description:
        'What changed since the version before, in NNKF’s words; null when the list has none.',
      example: 'Names for the species AviList v2025 split.',
    }),
    speciesCount: z.number().int().openapi({
      description: 'How many species the list names.',
      example: 11131,
    }),
    namesLicense: z.literal('CC0-1.0').openapi({
      description: 'The licence of the Norwegian names, as an SPDX identifier.',
      example: 'CC0-1.0',
    }),
    // A union keeps the `Taxonomy` component itself an object; `.nullable()` would make it nullable for every reader.
    taxonomy: z.union([Taxonomy, z.null()]).openapi({
      description:
        'The checklist the list follows; null on a list from before AviList.',
    }),
  })
  .openapi('NameList', {
    description:
      'A list of Norwegian bird names that Norsk navnekomité for fugl (NNKF) has published. A published list never changes.',
  });

const NameLists = z
  .object({
    current: z.string().nullable().openapi({
      description:
        'The id of the official list: the newest versioned list. Null while none is published.',
      example: '1.0.0',
    }),
    data: z.array(NameList).openapi({
      description:
        'Every published list, newest first: the versioned lists, then the lists from before AviList.',
    }),
  })
  .openapi('NameLists', { description: 'The lists NNKF has published.' });

const ListId = z
  .string()
  .regex(/^[a-z0-9][a-z0-9.-]*$/)
  .openapi({
    param: { name: 'listId', in: 'path' },
    description:
      'A list’s `id`, or `current` for the official list, which redirects to that list.',
    example: '1.0.0',
  });

const badRequest = {
  description: 'The list id is not written as an id is.',
  content: {
    [PROBLEM_MEDIA_TYPE]: {
      schema: Problem,
      example: {
        type: 'about:blank',
        title: 'Bad Request',
        status: 400,
        detail:
          'listId: Invalid string: must match pattern /^[a-z0-9][a-z0-9.-]*$/',
      },
    },
  },
};

const notFound = {
  description: 'No list has that id.',
  content: {
    [PROBLEM_MEDIA_TYPE]: {
      schema: Problem,
      example: {
        type: 'about:blank',
        title: 'Not Found',
        status: 404,
        detail: 'No name list has the id 9.9.9.',
      },
    },
  },
};

const getNameLists = createRoute({
  method: 'get',
  path: '/v1/name-lists',
  operationId: 'getNameLists',
  tags: ['Name lists'],
  summary: 'List the published name lists',
  description:
    'Every list NNKF has published, newest first, and which one is the official list. The answer changes when NNKF publishes a list.',
  responses: {
    200: {
      description: 'The published lists.',
      content: { 'application/json': { schema: NameLists } },
    },
  },
});

const getNameList = createRoute({
  method: 'get',
  path: '/v1/name-lists/{listId}',
  operationId: 'getNameList',
  tags: ['Name lists'],
  summary: 'Get a published name list',
  description:
    'One published list: when it was published, what changed, how many species it names and the licences of its data. `current` redirects to the official list.',
  request: { params: z.object({ listId: ListId }) },
  responses: {
    200: {
      description: 'The list.',
      content: { 'application/json': { schema: NameList } },
    },
    307: {
      description: 'For `current`: where the official list is.',
      headers: {
        Location: {
          description: 'The path of the official list.',
          schema: { type: 'string', example: '/v1/name-lists/1.0.0' },
        },
      },
    },
    400: badRequest,
    404: notFound,
  },
});

function toNameList(row: NameListRow): z.infer<typeof NameList> {
  const { release, ...list } = row;
  return {
    ...list,
    namesLicense: 'CC0-1.0',
    taxonomy: release && {
      source: 'AviList',
      version: release.version,
      license: release.license,
      citation: release.citation,
      doi: release.doi,
    },
  };
}

/** `GET /v1/name-lists` and `GET /v1/name-lists/{listId}`. */
export function addNameLists(app: OpenAPIHono, db: Db) {
  app.openapi(getNameLists, async (c) => {
    const lists = await findNameLists(db);
    return c.json(
      {
        current: lists.find((list) => list.kind === 'versioned')?.id ?? null,
        data: lists.map(toNameList),
      },
      200,
      { 'Cache-Control': UNTIL_NEXT_LIST }
    );
  });

  app.openapi(getNameList, async (c) => {
    const { listId } = c.req.valid('param');
    if (listId === CURRENT) {
      const current = await findCurrentListId(db);
      if (!current) {
        return problem(
          c,
          404,
          statusTitle(404),
          'No name list with a version is published.'
        );
      }
      c.header('Cache-Control', UNTIL_NEXT_LIST);
      return c.redirect(`/v1/name-lists/${current}`, 307);
    }
    const list = await findNameList(db, listId);
    if (!list) {
      return problem(
        c,
        404,
        statusTitle(404),
        `No name list has the id ${listId}.`
      );
    }
    return c.json(toNameList(list), 200, { 'Cache-Control': PUBLISHED_LIST });
  });
}
