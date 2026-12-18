import { beforeAll, describe, expect, it } from 'vitest';

import { importNameLists } from '../scripts/import.js';
import { memoryDb } from '../scripts/memory-db.js';
import { createApp } from '../src/app.js';
import { earlier, wideAviList, wideList } from './fixtures.js';

const PUBLISHED = 'public, max-age=3600, s-maxage=86400';

describe('a name list’s species, orders and families', () => {
  let app: ReturnType<typeof createApp>;
  const get = async (path: string) => {
    const response = await app.request(path);
    return { response, body: (await response.json()) as never };
  };
  beforeAll(async () => {
    const db = await memoryDb();
    await importNameLists(db, {
      aviLists: [wideAviList],
      lists: [wideList],
      earlier: [earlier],
    });
    app = createApp(db);
  });

  it('lists the species in the list’s sequence', async () => {
    const { response, body } = await get('/v1/name-lists/1.0.0/species');

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(PUBLISHED);
    expect(body).toEqual({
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
      nextCursor: null,
    });
  });

  it('pages with a cursor until the last page', async () => {
    const first = await get('/v1/name-lists/1.0.0/species?limit=2');
    expect(first.body).toMatchObject({
      data: [{ sequence: 1 }, { sequence: 2 }],
      nextCursor: expect.any(String),
    });
    const { nextCursor } = first.body as { nextCursor: string };

    const last = await get(
      `/v1/name-lists/1.0.0/species?limit=2&cursor=${nextCursor}`
    );
    expect(last.body).toMatchObject({
      data: [{ norwegianName: 'islom' }],
      nextCursor: null,
    });
  });

  it('pages inside a filter, and answers an empty page past the end', async () => {
    const first = await get(
      '/v1/name-lists/1.0.0/species?order=Anseriformes&limit=1'
    );
    const { nextCursor } = first.body as { nextCursor: string };
    const second = await get(
      `/v1/name-lists/1.0.0/species?order=Anseriformes&limit=1&cursor=${nextCursor}`
    );

    expect(second.body).toMatchObject({
      data: [{ norwegianName: 'krikkand' }],
      nextCursor: null,
    });
    // `OTk5` is the cursor after a 999th species.
    expect(
      (await get('/v1/name-lists/1.0.0/species?cursor=OTk5')).body
    ).toEqual({ data: [], nextCursor: null });
  });

  it('gives no next page when the page ends with the list', async () => {
    const { body } = await get('/v1/name-lists/1.0.0/species?limit=3');

    expect(body).toMatchObject({ nextCursor: null });
  });

  it('narrows to a family or an order', async () => {
    const family = await get('/v1/name-lists/1.0.0/species?family=Gaviidae');
    expect(family.body).toMatchObject({ data: [{ norwegianName: 'islom' }] });

    const order = await get('/v1/name-lists/1.0.0/species?order=Anseriformes');
    expect(order.body).toMatchObject({
      data: [{ norwegianName: 'trompetsvane' }, { norwegianName: 'krikkand' }],
    });

    const none = await get('/v1/name-lists/1.0.0/species?family=Strigidae');
    expect(none.body).toEqual({ data: [], nextCursor: null });
  });

  it('finds a species by its scientific name, however it is written', async () => {
    const found = await get(
      '/v1/name-lists/1.0.0/species?scientificName=Gavia%20immer'
    );
    expect(found.body).toEqual({
      data: [
        expect.objectContaining({
          avibaseId: 'avibase-0000000B',
          norwegianName: 'islom',
        }),
      ],
      nextCursor: null,
    });

    const earlier = await get(
      '/v1/name-lists/ioc-14.1/species?scientificName=Cygnus%20buccinator'
    );
    expect(earlier.body).toMatchObject({
      data: [
        { norwegianName: 'trompetersvane', avibaseId: 'avibase-0000000A' },
      ],
    });

    for (const name of [
      'gavia immer',
      'GAVIA IMMER',
      'gavia-immer',
      'gavia_immer',
      ' Gavia  immer ',
    ]) {
      const same = await get(
        `/v1/name-lists/1.0.0/species?scientificName=${encodeURIComponent(name)}`
      );
      expect(same.body).toEqual(found.body);
    }

    for (const name of ['Gavia', 'Strix aluco']) {
      const none = await get(
        `/v1/name-lists/1.0.0/species?scientificName=${encodeURIComponent(name)}`
      );
      expect(none.body).toEqual({ data: [], nextCursor: null });
    }
  });

  it('gives an earlier list’s species our link to an Avibase ID, where there is one', async () => {
    const { body } = await get('/v1/name-lists/ioc-14.1/species');

    expect(body).toMatchObject({
      data: [
        { norwegianName: 'trompetersvane', avibaseId: 'avibase-0000000A' },
        {
          norwegianName: 'amerikakrikkand',
          avibaseId: null,
          englishName: null,
        },
      ],
    });
  });

  it('lists the orders with their species counts', async () => {
    const { response, body } = await get('/v1/name-lists/1.0.0/orders');

    expect(response.headers.get('Cache-Control')).toBe(PUBLISHED);
    expect(body).toEqual({
      data: [
        {
          sequence: 1,
          scientificName: 'Anseriformes',
          norwegianName: 'Andefugler',
          speciesCount: 2,
        },
        {
          sequence: 2,
          scientificName: 'Gaviiformes',
          norwegianName: 'Lomfugler',
          speciesCount: 1,
        },
      ],
    });
  });

  it('lists the families, all or in one order', async () => {
    const all = await get('/v1/name-lists/1.0.0/families');
    expect(all.body).toEqual({
      data: [
        {
          sequence: 1,
          scientificName: 'Anatidae',
          norwegianName: 'Andefamilien',
          order: 'Anseriformes',
          speciesCount: 2,
        },
        expect.objectContaining({
          scientificName: 'Gaviidae',
          speciesCount: 1,
        }),
      ],
    });

    const one = await get('/v1/name-lists/1.0.0/families?order=Gaviiformes');
    expect(one.body).toMatchObject({ data: [{ scientificName: 'Gaviidae' }] });

    const earlierFamilies = await get('/v1/name-lists/ioc-14.1/families');
    expect(earlierFamilies.body).toMatchObject({
      data: [
        { scientificName: 'Anatidae', norwegianName: null, speciesCount: 2 },
      ],
    });
  });

  it('redirects current to the same path and query under the official list', async () => {
    const response = await app.request(
      '/v1/name-lists/current/species?family=Anatidae&limit=1'
    );

    expect(response.status).toBe(307);
    expect(response.headers.get('Cache-Control')).toBe(
      'public, max-age=300, s-maxage=300'
    );
    expect(response.headers.get('Location')).toBe(
      '/v1/name-lists/1.0.0/species?family=Anatidae&limit=1'
    );
    expect(
      (await app.request('/v1/name-lists/%63urrent/species')).headers.get(
        'Location'
      )
    ).toBe('/v1/name-lists/1.0.0/species');
    expect(
      (await app.request('/v1/name-lists/current/families')).headers.get(
        'Location'
      )
    ).toBe('/v1/name-lists/1.0.0/families');
  });

  it('answers 400 for a scientific name that is not one', async () => {
    for (const name of ['', '---', 'Gavia immer!', 'x'.repeat(101)]) {
      expect(
        (
          await app.request(
            `/v1/name-lists/1.0.0/species?scientificName=${encodeURIComponent(name)}`
          )
        ).status
      ).toBe(400);
    }
  });

  it('answers 404 under an unknown list and 400 for a malformed parameter', async () => {
    for (const path of ['species', 'orders', 'families']) {
      expect((await app.request(`/v1/name-lists/9.9.9/${path}`)).status).toBe(
        404
      );
    }
    for (const query of [
      'limit=0',
      'limit=1001',
      'limit=1e2',
      'cursor=abc',
      'cursor=!',
      'family=anatidae',
    ]) {
      expect(
        (await app.request(`/v1/name-lists/1.0.0/species?${query}`)).status
      ).toBe(400);
    }
  });
});
