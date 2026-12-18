import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';

import { PUBLISHED_LIST } from '../cache.js';
import type { Db } from '../db/client.js';
import { namesCredit, PUBLISHER } from '../name-lists/credit.js';
import { findListSpecies, findNameList } from '../name-lists/queries.js';
import {
  badRequest,
  CURRENT,
  ListId,
  listNotFound,
  notFound,
  redirectToCurrent,
  toCurrent,
} from './name-list-path.js';
import { ListSpecies } from './name-list-species.js';
import { NameList, toNameList } from './name-lists.js';

const NameListFile = z
  .object({
    list: NameList,
    publisher: z.literal(PUBLISHER).openapi({
      description: 'Who publishes the list.',
      example: PUBLISHER,
    }),
    credit: z.string().openapi({
      description: 'How to credit the Norwegian names where they are shown.',
      example: namesCredit('1.0.0'),
    }),
    data: z.array(ListSpecies).openapi({
      description: 'Every species in the list, in the list’s sequence.',
    }),
  })
  .openapi('NameListFile', {
    description:
      'A whole name list in one file: the list, who publishes it and how to credit it, and every species.',
  });

const CSV_COLUMNS = [
  'listId',
  'sequence',
  'avibaseId',
  'scientificName',
  'norwegianName',
  'englishName',
  'order',
  'family',
  'note',
  'publisher',
  'namesLicense',
  'credit',
  'taxonomyLicense',
  'taxonomyCitation',
] as const;

const CSV_EXAMPLE = `${CSV_COLUMNS.join(',')}
1.0.0,176,avibase-B86C504C,Cygnus buccinator,trompetsvane,Trumpeter Swan,Anseriformes,Anatidae,Tidligere trompetersvane.,BirdLife Norge,CC0-1.0,"${namesCredit('1.0.0')}",CC BY 4.0,"AviList Core Team. 2025. AviList: The Global Avian Checklist, v2025."
`;

const getListDownload = createRoute({
  method: 'get',
  path: '/v1/name-lists/{listId}/download',
  operationId: 'downloadNameList',
  tags: ['Name lists'],
  summary: 'Download a whole name list',
  description:
    'Every species in a list in one file, as CSV for a spreadsheet or JSON for an import. The file says who publishes the list, the licence of the Norwegian names and how to credit them, and for a list with a version AviList’s licence and citation; the CSV says it on every row. A published list’s names never change.',
  request: {
    params: z.object({ listId: ListId }),
    query: z.object({
      format: z.enum(['csv', 'json']).openapi({
        param: { name: 'format', in: 'query' },
        description:
          '`csv`: one species per row, with a heading row, in UTF-8. `json`: the list and its species as one object.',
        example: 'csv',
      }),
    }),
  },
  responses: {
    200: {
      description:
        'The list as a file, sent as an attachment named after the list.',
      headers: {
        'Content-Disposition': {
          description: 'The file name to save it as.',
          schema: {
            type: 'string',
            example: 'attachment; filename="nnkf-1.0.0-navneliste.csv"',
          },
        },
      },
      content: {
        'text/csv': {
          schema: z.string().openapi({
            description: `One species per row, in the list’s sequence. The columns: ${CSV_COLUMNS.join(', ')}. An empty field is a null.`,
            example: CSV_EXAMPLE,
          }),
        },
        'application/json': { schema: NameListFile },
      },
    },
    307: toCurrent('/download'),
    400: badRequest,
    404: notFound,
  },
});

function csvField(value: string | number | null): string {
  const text = value === null ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Rows of fields as RFC 4180 CSV that Excel opens as UTF-8. */
function toCsvText(rows: (string | number | null)[][]): string {
  const lines = rows.map((row) => row.map(csvField).join(','));
  // The byte-order mark makes Excel read the file as UTF-8, so æ, ø and å survive.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/** `GET /v1/name-lists/{listId}/download`. */
export function addNameListDownload(app: OpenAPIHono, db: Db) {
  app.openapi(getListDownload, async (c) => {
    const { listId } = c.req.valid('param');
    if (listId === CURRENT) return redirectToCurrent(c, db);
    const { format } = c.req.valid('query');
    const row = await findNameList(db, listId);
    if (!row) return listNotFound(c, listId);
    const list = toNameList(row);
    const species = await findListSpecies(db, listId, {
      after: 0,
      limit: list.speciesCount,
    });
    const credit = namesCredit(list.label);
    const headers = {
      'Cache-Control': PUBLISHED_LIST,
      'Content-Disposition': `attachment; filename="nnkf-${list.id}-navneliste.${format}"`,
    };
    if (format === 'json') {
      return c.json(
        { list, publisher: PUBLISHER, credit, data: species },
        200,
        headers
      );
    }
    const csv = toCsvText([
      [...CSV_COLUMNS],
      ...species.map((s) => [
        list.id,
        s.sequence,
        s.avibaseId,
        s.scientificName,
        s.norwegianName,
        s.englishName,
        s.order,
        s.family,
        s.note,
        PUBLISHER,
        list.namesLicense,
        credit,
        list.taxonomy?.license ?? null,
        list.taxonomy?.citation ?? null,
      ]),
    ]);
    return c.body(csv, 200, {
      ...headers,
      'Content-Type': 'text/csv; charset=utf-8; header=present',
    });
  });
}
