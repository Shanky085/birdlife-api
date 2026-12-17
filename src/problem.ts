import { z } from '@hono/zod-openapi';
import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** The media type of every error response (RFC 9457). */
export const PROBLEM_MEDIA_TYPE = 'application/problem+json';

/** An error response as Problem Details (RFC 9457). */
export const Problem = z
  .object({
    type: z.string().openapi({
      description:
        'A URI that names the kind of problem; `about:blank` when the status says it all.',
      example: 'about:blank',
    }),
    title: z.string().openapi({
      description:
        'A short summary of the kind of problem, the same for every occurrence.',
      example: 'Not Found',
    }),
    status: z.number().int().openapi({
      description: 'The HTTP status code of the response.',
      example: 404,
    }),
    detail: z.string().optional().openapi({
      description: 'What went wrong in this occurrence.',
      example: 'No resource answers at /v1/unknown.',
    }),
  })
  .openapi('Problem', {
    description: 'An error, as Problem Details (RFC 9457).',
  });

const STATUS_TITLES: Partial<Record<ContentfulStatusCode, string>> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  409: 'Conflict',
  413: 'Content Too Large',
  415: 'Unsupported Media Type',
  422: 'Unprocessable Content',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

/** The reason phrase `about:blank` asks for as a problem's title (RFC 9110). */
export function statusTitle(status: ContentfulStatusCode): string {
  return STATUS_TITLES[status] ?? 'Error';
}

/** Answers with a Problem Details body. */
export function problem<S extends ContentfulStatusCode>(
  c: Context,
  status: S,
  title: string,
  detail?: string
) {
  return c.json({ type: 'about:blank', title, status, detail }, status, {
    'Content-Type': PROBLEM_MEDIA_TYPE,
  });
}
