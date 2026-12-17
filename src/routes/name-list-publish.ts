import { createHash, timingSafeEqual } from 'node:crypto';

import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';
import { bodyLimit } from 'hono/body-limit';

import type { Db } from '../db/client.js';
import {
  ListAlreadyPublished,
  ListRefused,
  publishNameList,
} from '../name-lists/publish.js';
import {
  Problem,
  problem,
  PROBLEM_MEDIA_TYPE,
  statusTitle,
} from '../problem.js';
import { ListChange } from './name-list-changes.js';

/** What publishing needs: the secret a publisher sends, and a database client that can write. */
export type Publisher = {
  token: string;
  /** Runs `run` with a client that supports transactions and may write name lists. */
  withDb: <T>(run: (db: Db) => Promise<T>) => Promise<T>;
};

/** The name of the security scheme a publisher signs with. */
export const PUBLISHER_SCHEME = 'publisher';

const PATH = '/v1/name-lists';

// A whole list is about 1 MB; nothing a publisher sends is near this.
const MAX_BODY_BYTES = 4 * 1024 * 1024;

const CLEAN =
  'has to be without control characters and without space at either end';

/**
 * A name or label: no control characters, and no space at either end. The
 * rule is a check and not a pattern, since OpenAPI's patterns have no flag
 * for Unicode classes.
 */
const Text = () =>
  z
    .string()
    .min(1)
    .refine(
      (text) => /^[^\s\p{Cc}]([^\p{Cc}]*[^\s\p{Cc}])?$/u.test(text),
      CLEAN
    );

const TaxonName = z
  .object({
    scientificName: Text().openapi({
      description: 'The scientific name of the order or family.',
      example: 'Anatidae',
    }),
    name: Text().openapi({
      description: 'Its Norwegian name.',
      example: 'Andefamilien',
    }),
  })
  .openapi('TaxonName', {
    description: 'The Norwegian name of an order or a family.',
  });

const NewNameList = z
  .object({
    version: z
      .string()
      .regex(/^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/)
      .openapi({
        description:
          'The list’s semantic version, above the official list’s, with no leading zeros. It becomes the list’s `id`.',
        example: '1.0.1',
      }),
    aviListVersion: Text().openapi({
      description:
        'The AviList release the names are set for. The API has to hold it already.',
      example: 'v2025',
    }),
    publishedOn: z.iso.date().openapi({
      description: 'The day NNKF publishes the list; not a day after tomorrow.',
      example: '2026-12-17',
    }),
    changelog: z
      .string()
      .min(1)
      .refine(
        (text) => /^[^\s\p{Cc}](?:(?:[^\p{Cc}]|\n)*[^\s\p{Cc}])?$/u.test(text),
        `${CLEAN}, line breaks apart`
      )
      .optional()
      .openapi({
        description: 'What changed since the version before, in NNKF’s words.',
        example: 'Rettet stor forbokstav i to familienavn.',
      }),
    orders: z.array(TaxonName).openapi({
      description: 'Every order the list’s species are in, each once.',
    }),
    families: z.array(TaxonName).openapi({
      description: 'Every family the list’s species are in, each once.',
    }),
    species: z
      .array(
        z
          .object({
            avibaseId: Text().openapi({
              description: 'The species’ Avibase ID in the AviList release.',
              example: 'avibase-B86C504C',
            }),
            scientificName: Text().openapi({
              description:
                'Its scientific name, the same as the AviList release gives it.',
              example: 'Cygnus buccinator',
            }),
            name: Text().openapi({
              description: 'Its Norwegian name.',
              example: 'trompetsvane',
            }),
          })
          .openapi('NewNameListSpecies', {
            description: 'A species in a list to publish.',
          })
      )
      .min(1)
      .openapi({ description: 'The species the list names, each once.' }),
  })
  .openapi('NewNameList', {
    description:
      'A name list to publish. Every name is written without control characters and without space at either end.',
  });

const PublishedNameList = z
  .object({
    id: z.string().openapi({
      description: 'The list’s `id`: its version.',
      example: '1.0.1',
    }),
    isPublished: z.boolean().openapi({
      description: 'False for a dry run, which wrote nothing.',
      example: true,
    }),
    speciesCount: z.number().int().openapi({
      description: 'How many species the list names.',
      example: 11131,
    }),
    previousListId: z.string().nullable().openapi({
      description:
        'The `id` of the list it is compared with; null for the first list with a version.',
      example: '1.0.0',
    }),
    changes: z.array(ListChange).openapi({
      description:
        'Every difference from that list, as `GET /v1/name-lists/{listId}/changes` gives it.',
    }),
  })
  .openapi('PublishedNameList', {
    description:
      'A list that was published, or for a dry run would be, with what it changes.',
  });

const refusal = (description: string, status: number, detail: string) => ({
  description,
  content: {
    [PROBLEM_MEDIA_TYPE]: {
      schema: Problem,
      example: {
        type: 'about:blank',
        title: statusTitle(status as 400),
        status,
        detail,
      },
    },
  },
});

const publishList = createRoute({
  method: 'post',
  path: PATH,
  operationId: 'publishNameList',
  tags: ['Internal'],
  summary: 'Publish a name list',
  description:
    'Publishes a new version of the name list; it becomes the official list, and it can never be changed or removed afterwards. With `dryRun=true` nothing is written, and the answer says what publishing would do.',
  security: [{ [PUBLISHER_SCHEME]: [] }],
  request: {
    query: z.object({
      dryRun: z
        .enum(['true', 'false'])
        .optional()
        .openapi({
          param: { name: 'dryRun', in: 'query' },
          description:
            '`true` checks the list and answers what it would change, and writes nothing.',
          example: 'true',
        }),
    }),
    body: {
      required: true,
      description: 'The list to publish.',
      content: { 'application/json': { schema: NewNameList } },
    },
  },
  responses: {
    200: {
      description: 'A dry run: the list is fit to publish, and was not.',
      content: { 'application/json': { schema: PublishedNameList } },
    },
    201: {
      description: 'The list is published.',
      headers: {
        Location: {
          description: 'The path of the published list.',
          schema: { type: 'string' as const, example: '/v1/name-lists/1.0.1' },
        },
      },
      content: { 'application/json': { schema: PublishedNameList } },
    },
    400: refusal(
      'The body is not a list as it has to be written.',
      400,
      'version: Invalid string: must match pattern /^\\d+\\.\\d+\\.\\d+$/'
    ),
    401: refusal(
      'The request does not carry the publisher’s secret.',
      401,
      'Publishing needs the publisher’s secret.'
    ),
    409: refusal(
      'The version is published already.',
      409,
      'NNKF 1.0.1 is published already.'
    ),
    415: refusal(
      'The body is not sent as `application/json`.',
      415,
      'The body has to be application/json.'
    ),
    413: refusal(
      'The body is larger than a name list.',
      413,
      'A list to publish is at most 4 MB.'
    ),
    422: refusal(
      'The list cannot be published as it is: its version is not above the official list’s, its date is in the future, or its AviList release does not bear it out.',
      422,
      'NNKF 1.0.1: 2 species are not in AviList v2025, the first avibase-0000000A.'
    ),
  },
});

const digest = (text: string) => createHash('sha256').update(text).digest();

/** `POST /v1/name-lists`. Without a publisher nobody is authorised. */
export function addNameListPublish(app: OpenAPIHono, publisher?: Publisher) {
  app.openAPIRegistry.registerComponent('securitySchemes', PUBLISHER_SCHEME, {
    type: 'http',
    scheme: 'bearer',
    description:
      'The publisher’s secret. It is not given to clients of the open data.',
  });

  // The secret is checked before the body is read.
  app.post(PATH, async (c, next) => {
    c.header('Cache-Control', 'no-store');
    const sent = c.req.header('Authorization')?.match(/^Bearer (.+)$/)?.[1];
    if (
      !publisher ||
      !sent ||
      !timingSafeEqual(digest(sent), digest(publisher.token))
    ) {
      c.header('WWW-Authenticate', 'Bearer');
      return problem(
        c,
        401,
        statusTitle(401),
        'Publishing needs the publisher’s secret.'
      );
    }
    await next();
  });
  app.post(
    PATH,
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: (c) =>
        problem(c, 413, statusTitle(413), 'A list to publish is at most 4 MB.'),
    })
  );

  app.openapi(publishList, async (c) => {
    const list = c.req.valid('json');
    const dryRun = c.req.valid('query').dryRun === 'true';
    try {
      const result = await publisher!.withDb((db) =>
        publishNameList(db, list, dryRun)
      );
      const body = {
        id: list.version,
        isPublished: !dryRun,
        speciesCount: result.speciesCount,
        previousListId: result.previousListId,
        changes: result.data,
      };
      if (dryRun) return c.json(body, 200);
      return c.json(body, 201, { Location: `${PATH}/${list.version}` });
    } catch (error) {
      if (error instanceof ListAlreadyPublished)
        return problem(c, 409, statusTitle(409), error.message);
      if (error instanceof ListRefused)
        return problem(c, 422, statusTitle(422), error.message);
      throw error;
    }
  });
}
