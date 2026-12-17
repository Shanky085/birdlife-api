import { z } from '@hono/zod-openapi';
import type { Context } from 'hono';

import { UNTIL_NEXT_LIST } from '../cache.js';
import type { Db } from '../db/client.js';
import { findCurrentListId } from '../name-lists/queries.js';
import {
  Problem,
  problem,
  PROBLEM_MEDIA_TYPE,
  statusTitle,
} from '../problem.js';

/** The list id that stands for the official list. */
export const CURRENT = 'current';

/** The `listId` path parameter of every route under a list. */
export const ListId = z
  .string()
  .regex(/^[a-z0-9][a-z0-9.-]*$/)
  .openapi({
    param: { name: 'listId', in: 'path' },
    description:
      'A list’s `id`, or `current` for the official list, which redirects to that list.',
    example: '1.0.0',
  });

/** The 400 response of a route under a list. */
export const badRequest = {
  description: 'A parameter is not written as it has to be.',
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

/** The 404 response of a route under a list. */
export const notFound = {
  description:
    'No list has that id; for `current`, no list with a version is published.',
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

/** The 307 response for `current` of the route at `rest` under a list. */
export const toCurrent = (rest = '') => ({
  description:
    'For `current`: the same path under the official list, with the same query.',
  headers: {
    Location: {
      description: 'The path under the official list.',
      schema: {
        type: 'string' as const,
        example: `/v1/name-lists/1.0.0${rest}`,
      },
    },
  },
});

/** Answers that no list has the id. */
export function listNotFound(c: Context, listId: string) {
  return problem(
    c,
    404,
    statusTitle(404),
    `No name list has the id ${listId}.`
  );
}

/**
 * Answers a request for `current` with a redirect to the same path under the
 * official list, so both addresses share the list's own cached answers.
 */
export async function redirectToCurrent(c: Context, db: Db) {
  const current = await findCurrentListId(db);
  if (!current) {
    return problem(
      c,
      404,
      statusTitle(404),
      'No name list with a version is published.'
    );
  }
  const url = new URL(c.req.url);
  // The list id is the fourth segment, however the request wrote `current`.
  const segments = url.pathname.split('/');
  segments[3] = current;
  c.header('Cache-Control', UNTIL_NEXT_LIST);
  return c.redirect(`${segments.join('/')}${url.search}`, 307);
}
