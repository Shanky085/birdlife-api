import { beforeAll, describe, expect, it } from 'vitest';

import { importNameLists } from '../scripts/import.js';
import { memoryDb } from '../scripts/memory-db.js';
import { createApp } from '../src/app.js';
import { earlier, list, wideAviList, wideList } from './fixtures.js';

describe('a species', () => {
  let app: ReturnType<typeof createApp>;
  beforeAll(async () => {
    const db = await memoryDb();
    await importNameLists(db, {
      aviLists: [wideAviList],
      // 1.1.0 names all three species; the later lists have the swan alone.
      lists: [
        { ...wideList, version: '1.1.0', publishedOn: '2026-03-01' },
        { ...list, version: '1.9.0' },
        { ...list, version: '1.10.0' },
      ],
      earlier: [
        earlier,
        { ...earlier, label: '2017', publishedOn: '2017-12-21' },
      ],
    });
    app = createApp(db);
  });

  it('has its official name and its name in every list, oldest first', async () => {
    const response = await app.request('/v1/species/avibase-0000000A');

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(
      'public, max-age=300, s-maxage=300'
    );
    expect(await response.json()).toEqual({
      avibaseId: 'avibase-0000000A',
      listId: '1.10.0',
      isCurrent: true,
      scientificName: 'Cygnus buccinator',
      norwegianName: 'trompetsvane',
      englishName: 'Trumpeter Swan',
      order: 'Anseriformes',
      family: 'Anatidae',
      names: [
        {
          listId: '2017',
          listLabel: '2017',
          publishedOn: '2017-12-21',
          scientificName: 'Cygnus buccinator',
          norwegianName: 'trompetersvane',
          note: null,
        },
        expect.objectContaining({ listId: 'ioc-14.1', listLabel: 'IOC 14.1' }),
        expect.objectContaining({
          listId: '1.1.0',
          norwegianName: 'trompetsvane',
        }),
        expect.objectContaining({ listId: '1.9.0' }),
        expect.objectContaining({ listId: '1.10.0', publishedOn: null }),
      ],
    });
  });

  it('keeps answering for a species the official list no longer has', async () => {
    const response = await app.request('/v1/species/avibase-0000000B');

    expect(await response.json()).toMatchObject({
      listId: '1.1.0',
      isCurrent: false,
      norwegianName: 'islom',
      names: [{ listId: '1.1.0' }],
    });
  });

  it('answers 404 for an unknown species and 400 for a malformed id', async () => {
    const unknown = await app.request('/v1/species/avibase-FFFFFFFF');
    expect(unknown.status).toBe(404);
    expect(unknown.headers.get('Content-Type')).toBe(
      'application/problem+json'
    );
    expect(await unknown.json()).toMatchObject({
      detail: 'No name list has the species avibase-FFFFFFFF.',
    });

    expect((await app.request('/v1/species/trompetsvane')).status).toBe(400);
  });
});
