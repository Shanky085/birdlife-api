import { beforeAll, describe, expect, it } from 'vitest';

import { importNameLists } from '../scripts/import.js';
import { memoryDb } from '../scripts/memory-db.js';
import { createApp } from '../src/app.js';
import { aviList, earlier, list } from './fixtures.js';

describe('the name lists', () => {
  let app: ReturnType<typeof createApp>;
  beforeAll(async () => {
    const db = await memoryDb();
    await importNameLists(db, {
      aviLists: [aviList],
      lists: [
        list,
        { ...list, version: '1.9.0' },
        { ...list, version: '1.10.0', publishedOn: '2026-03-01' },
      ],
      earlier: [
        { ...earlier, label: '2017', publishedOn: '2017-12-21' },
        earlier,
      ],
    });
    app = createApp(db);
  });

  it('lists every published list, newest first, and names the current one', async () => {
    const response = await app.request('/v1/name-lists');
    const body = (await response.json()) as {
      current: string;
      data: { id: string }[];
    };

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(
      'public, max-age=300, s-maxage=300'
    );
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(body.current).toBe('1.10.0');
    expect(body.data.map((entry) => entry.id)).toEqual([
      '1.10.0',
      '1.9.0',
      '1.0.0',
      'ioc-14.1',
      '2017',
    ]);
  });

  it('gives a versioned list with its species count and the taxonomy’s credit', async () => {
    const response = await app.request('/v1/name-lists/1.10.0');

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(
      'public, max-age=3600, s-maxage=86400'
    );
    expect(await response.json()).toEqual({
      id: '1.10.0',
      kind: 'versioned',
      label: '1.10.0',
      publishedOn: '2026-03-01',
      changelog: null,
      speciesCount: 1,
      namesLicense: 'CC0-1.0',
      taxonomy: {
        source: 'AviList',
        version: 'v2025',
        license: 'CC BY 4.0',
        citation: aviList.citation,
        doi: aviList.doi,
      },
    });
  });

  it('gives a list from before AviList without a taxonomy', async () => {
    const response = await app.request('/v1/name-lists/ioc-14.1');

    expect(await response.json()).toMatchObject({
      kind: 'earlier',
      label: 'IOC 14.1',
      speciesCount: 2,
      taxonomy: null,
    });
  });

  it('redirects current to the official list, for a short while', async () => {
    const response = await app.request('/v1/name-lists/current');

    expect(response.status).toBe(307);
    expect(response.headers.get('Location')).toBe('/v1/name-lists/1.10.0');
    expect(response.headers.get('Cache-Control')).toBe(
      'public, max-age=300, s-maxage=300'
    );
  });

  it('answers an unknown list with Problem Details', async () => {
    const response = await app.request('/v1/name-lists/9.9.9');

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      status: 404,
      detail: 'No name list has the id 9.9.9.',
    });
  });

  it('answers a malformed list id with 400', async () => {
    const response = await app.request('/v1/name-lists/IOC%2014.1');

    expect(response.status).toBe(400);
    expect(response.headers.get('Content-Type')).toBe(
      'application/problem+json'
    );
    expect(await response.json()).toMatchObject({ status: 400 });
  });
});

describe('the name lists, with only lists from before AviList', () => {
  it('has no current list', async () => {
    const db = await memoryDb();
    await importNameLists(db, { aviLists: [], lists: [], earlier: [earlier] });
    const app = createApp(db);

    expect(await (await app.request('/v1/name-lists')).json()).toMatchObject({
      current: null,
    });
    expect((await app.request('/v1/name-lists/current')).status).toBe(404);
  });
});

describe('the name lists, before any is published', () => {
  it('answers an empty collection and no current list', async () => {
    const app = createApp(await memoryDb());

    expect(await (await app.request('/v1/name-lists')).json()).toEqual({
      current: null,
      data: [],
    });
    expect((await app.request('/v1/name-lists/current')).status).toBe(404);
  });
});
