import { beforeAll, describe, expect, it } from 'vitest';

import { importNameLists } from '../scripts/import.js';
import { memoryDb } from '../scripts/memory-db.js';
import { createApp } from '../src/app.js';
import { earlier, wideAviList, wideList } from './fixtures.js';

type Changes = {
  previousListId: string | null;
  data: {
    rank: string;
    change: string;
    avibaseId: string | null;
    before: Record<string, string | null> | null;
    after: Record<string, string | null> | null;
  }[];
};

describe('the changes in a name list', () => {
  let app: ReturnType<typeof createApp>;
  beforeAll(async () => {
    const db = await memoryDb();
    await importNameLists(db, {
      aviLists: [wideAviList],
      lists: [
        // Without the loon, and with a family name in lower case.
        {
          ...wideList,
          orders: wideList.orders.slice(0, 1),
          families: [{ scientificName: 'Anatidae', name: 'andefamilien' }],
          species: wideList.species.slice(0, 2),
        },
        { ...wideList, version: '1.0.1' },
        {
          ...wideList,
          version: '1.1.0',
          species: wideList.species.map((species) =>
            species.name === 'krikkand'
              ? { ...species, name: 'vanlig krikkand' }
              : species
          ),
        },
        // Without the first swan, so the teal takes its number.
        {
          ...wideList,
          version: '1.2.0',
          species: wideList.species.slice(1),
        },
      ],
      earlier: [earlier],
    });
    app = createApp(db);
  });

  const changesOf = async (listId: string) => {
    const response = await app.request(`/v1/name-lists/${listId}/changes`);
    return { response, body: (await response.json()) as Changes };
  };

  it('gives what was added and changed since the version before, orders first', async () => {
    const { response, body } = await changesOf('1.0.1');

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(
      'public, max-age=300, s-maxage=300'
    );
    expect(body.previousListId).toBe('1.0.0');
    expect(body.data).toEqual([
      {
        rank: 'order',
        change: 'added',
        avibaseId: null,
        before: null,
        after: {
          scientificName: 'Gaviiformes',
          norwegianName: 'Lomfugler',
          order: null,
          family: null,
        },
      },
      {
        rank: 'family',
        change: 'changed',
        avibaseId: null,
        before: {
          scientificName: 'Anatidae',
          norwegianName: 'andefamilien',
          order: 'Anseriformes',
          family: null,
        },
        after: {
          scientificName: 'Anatidae',
          norwegianName: 'Andefamilien',
          order: 'Anseriformes',
          family: null,
        },
      },
      {
        rank: 'family',
        change: 'added',
        avibaseId: null,
        before: null,
        after: {
          scientificName: 'Gaviidae',
          norwegianName: 'Lomfamilien',
          order: 'Gaviiformes',
          family: null,
        },
      },
      {
        rank: 'species',
        change: 'added',
        avibaseId: 'avibase-0000000B',
        before: null,
        after: {
          scientificName: 'Gavia immer',
          norwegianName: 'islom',
          order: 'Gaviiformes',
          family: 'Gaviidae',
        },
      },
    ]);
  });

  it('compares with the version just below, and gives a renamed species', async () => {
    const { body } = await changesOf('1.1.0');

    expect(body.previousListId).toBe('1.0.1');
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({
      rank: 'species',
      change: 'changed',
      avibaseId: 'avibase-0000000C',
      before: { norwegianName: 'krikkand' },
      after: { norwegianName: 'vanlig krikkand' },
    });
  });

  it('gives a removed species at its place in the list before, ahead of the species that took its number', async () => {
    const { body } = await changesOf('1.2.0');

    expect(body.previousListId).toBe('1.1.0');
    expect(
      body.data.map(({ change, before, after }) => [
        change,
        (after ?? before)?.scientificName,
      ])
    ).toEqual([
      ['removed', 'Cygnus buccinator'],
      ['changed', 'Anas crecca'],
    ]);
    expect(body.data[0]?.after).toBeNull();
  });

  it('compares the first versioned list and an earlier list with nothing', async () => {
    for (const listId of ['1.0.0', 'ioc-14.1']) {
      const { response, body } = await changesOf(listId);
      expect(response.status).toBe(200);
      expect(body).toEqual({ previousListId: null, data: [] });
    }
  });

  it('redirects current to the official list’s changes', async () => {
    const response = await app.request('/v1/name-lists/current/changes');
    expect(response.status).toBe(307);
    expect(response.headers.get('Location')).toBe(
      '/v1/name-lists/1.2.0/changes'
    );
  });

  it('answers 404 for a list that is not published', async () => {
    const { response } = await changesOf('9.9.9');
    expect(response.status).toBe(404);
  });
});
