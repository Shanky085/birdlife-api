import { beforeAll, describe, expect, it } from 'vitest';

import { importNameLists } from '../scripts/import.js';
import { memoryDb } from '../scripts/memory-db.js';
import { createApp } from '../src/app.js';
import { earlier, wideAviList, wideList } from './fixtures.js';

const PUBLISHED = 'public, max-age=3600, s-maxage=86400';
const CREDIT =
  'Norwegian names: Norsk navnekomité for fugl (NNKF), BirdLife Norge, version 1.0.0';
const CITATION =
  'AviList Core Team. 2025. AviList: The Global Avian Checklist, v2025.';

describe('a whole name list as a file', () => {
  let app: ReturnType<typeof createApp>;
  beforeAll(async () => {
    const db = await memoryDb();
    await importNameLists(db, {
      aviLists: [wideAviList],
      lists: [wideList],
      earlier: [earlier],
    });
    app = createApp(db);
  });

  it('downloads the list as JSON, with its publisher, licences and credit', async () => {
    const response = await app.request(
      '/v1/name-lists/1.0.0/download?format=json'
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(PUBLISHED);
    expect(response.headers.get('Content-Disposition')).toBe(
      'attachment; filename="nnkf-1.0.0-navneliste.json"'
    );
    expect(await response.json()).toEqual({
      list: expect.objectContaining({
        id: '1.0.0',
        namesLicense: 'CC0-1.0',
        taxonomy: expect.objectContaining({
          license: 'CC BY 4.0',
          citation: CITATION,
        }),
      }),
      publisher: 'BirdLife Norge',
      credit: CREDIT,
      data: [
        {
          sequence: 1,
          avibaseId: 'avibase-0000000A',
          scientificName: 'Cygnus buccinator',
          norwegianName: 'trompetsvane',
          englishName: 'Trumpeter Swan',
          order: 'Anseriformes',
          family: 'Anatidae',
          note: null,
        },
        expect.objectContaining({ sequence: 2, norwegianName: 'krikkand' }),
        expect.objectContaining({ sequence: 3, norwegianName: 'islom' }),
      ],
    });
  });

  it('downloads the list as CSV, with the credit on every row', async () => {
    const response = await app.request(
      '/v1/name-lists/1.0.0/download?format=csv'
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe(
      'text/csv; charset=utf-8; header=present'
    );
    expect(response.headers.get('Content-Disposition')).toBe(
      'attachment; filename="nnkf-1.0.0-navneliste.csv"'
    );
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const lines = new TextDecoder().decode(bytes).split('\r\n');
    expect(lines).toEqual([
      'listId,sequence,avibaseId,scientificName,norwegianName,englishName,order,family,note,publisher,namesLicense,credit,taxonomyLicense,taxonomyCitation',
      `1.0.0,1,avibase-0000000A,Cygnus buccinator,trompetsvane,Trumpeter Swan,Anseriformes,Anatidae,,BirdLife Norge,CC0-1.0,"${CREDIT}",CC BY 4.0,"${CITATION}"`,
      expect.stringMatching(/^1\.0\.0,2,.*,krikkand,/),
      expect.stringMatching(/^1\.0\.0,3,.*,islom,/),
      '',
    ]);
  });

  it('leaves the AviList columns empty for a list from before AviList', async () => {
    const response = await app.request(
      '/v1/name-lists/ioc-14.1/download?format=csv'
    );
    const rows = (await response.text()).trim().split('\r\n').slice(1);

    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatch(
      /,Anas carolinensis,amerikakrikkand,.*,CC0-1\.0,.*IOC 14\.1",,$/
    );
  });

  it('redirects current with its format', async () => {
    const response = await app.request(
      '/v1/name-lists/current/download?format=csv'
    );

    expect(response.status).toBe(307);
    expect(response.headers.get('Location')).toBe(
      '/v1/name-lists/1.0.0/download?format=csv'
    );
  });

  it('answers 404 for an unknown list and 400 without a format', async () => {
    expect(
      (await app.request('/v1/name-lists/9.9.9/download?format=csv')).status
    ).toBe(404);
    expect((await app.request('/v1/name-lists/1.0.0/download')).status).toBe(
      400
    );
    expect(
      (await app.request('/v1/name-lists/1.0.0/download?format=xlsx')).status
    ).toBe(400);
  });
});
