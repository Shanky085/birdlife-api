import { beforeEach, describe, expect, it } from 'vitest';

import { importNameLists } from '../scripts/import.js';
import { memoryDb } from '../scripts/memory-db.js';
import { createApp } from '../src/app.js';
import { wideAviList, wideList } from './fixtures.js';

const TOKEN = 'the-publisher-secret';

/** `wideList` as 1.0.1, published on a day, with a family name corrected. */
const next = {
  ...wideList,
  version: '1.0.1',
  publishedOn: '2026-12-17',
  changelog: 'Rettet et familienavn.',
  families: wideList.families.map((family) =>
    family.scientificName === 'Gaviidae'
      ? { ...family, name: 'Lommer' }
      : family
  ),
};

describe('publishing a name list', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(async () => {
    const db = await memoryDb();
    await importNameLists(db, {
      aviLists: [wideAviList],
      lists: [wideList],
      earlier: [],
    });
    app = createApp(db, { token: TOKEN, withDb: (run) => run(db) });
  });

  const publish = (body: unknown, query = '', token: string | null = TOKEN) =>
    app.request(`/v1/name-lists${query}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(body),
    });
  const listIds = async () => {
    const body = (await (await app.request('/v1/name-lists')).json()) as {
      current: string;
      data: { id: string }[];
    };
    return { current: body.current, ids: body.data.map((list) => list.id) };
  };

  it('publishes a list, which becomes the official one, and says what changed', async () => {
    const response = await publish(next);

    expect(response.status).toBe(201);
    expect(response.headers.get('Location')).toBe('/v1/name-lists/1.0.1');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toMatchObject({
      id: '1.0.1',
      isPublished: true,
      speciesCount: 3,
      previousListId: '1.0.0',
      changes: [
        {
          rank: 'family',
          change: 'changed',
          before: { norwegianName: 'Lomfamilien' },
          after: { norwegianName: 'Lommer' },
        },
      ],
    });
    expect(await listIds()).toEqual({
      current: '1.0.1',
      ids: ['1.0.1', '1.0.0'],
    });
    const list = (await (
      await app.request('/v1/name-lists/1.0.1')
    ).json()) as Record<string, unknown>;
    expect(list).toMatchObject({
      publishedOn: '2026-12-17',
      changelog: 'Rettet et familienavn.',
    });
  });

  it('writes nothing in a dry run, and answers the same changes', async () => {
    const response = await publish(next, '?dryRun=true');

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: '1.0.1',
      isPublished: false,
      previousListId: '1.0.0',
      changes: [{ rank: 'family', change: 'changed' }],
    });
    expect(await listIds()).toEqual({ current: '1.0.0', ids: ['1.0.0'] });
    expect((await publish(next)).status).toBe(201);
  });

  it('refuses a request without the secret, with a wrong one, and where nobody can publish', async () => {
    for (const token of [null, 'not-the-secret']) {
      const response = await publish(next, '', token);
      expect(response.status).toBe(401);
      expect(response.headers.get('WWW-Authenticate')).toBe('Bearer');
      expect(response.headers.get('Content-Type')).toBe(
        'application/problem+json'
      );
    }
    const closed = createApp(await memoryDb());
    const response = await closed.request('/v1/name-lists', {
      method: 'POST',
      headers: { Authorization: `Bearer ${TOKEN}` },
      body: JSON.stringify(next),
    });
    expect(response.status).toBe(401);
    expect(await listIds()).toEqual({ current: '1.0.0', ids: ['1.0.0'] });
  });

  it('answers 409 for a version that is published', async () => {
    const response = await publish({ ...next, version: '1.0.0' });
    expect(response.status).toBe(409);
  });

  it('refuses a version that is not above the official list’s', async () => {
    expect((await publish({ ...next, version: '1.1.0' })).status).toBe(201);
    const response = await publish(next);

    expect(response.status).toBe(422);
    expect(((await response.json()) as { detail: string }).detail).toContain(
      'not above'
    );
  });

  it('refuses a list its AviList release does not bear out, and writes nothing of it', async () => {
    const wrong = [
      { ...next, aviListVersion: 'v2099' },
      {
        ...next,
        species: [
          ...next.species,
          {
            avibaseId: 'avibase-0000000F',
            scientificName: 'Gavia arctica',
            name: 'storlom',
          },
        ],
      },
      { ...next, families: next.families.slice(0, 1) },
    ];
    for (const list of wrong) {
      const response = await publish(list);
      expect(response.status).toBe(422);
    }
    expect(await listIds()).toEqual({ current: '1.0.0', ids: ['1.0.0'] });
  });

  it('answers 400 for a body that is not a list', async () => {
    const { publishedOn: _publishedOn, ...undated } = next;
    const named = (name: string) => ({
      ...next,
      species: [{ ...next.species[0]!, name }, ...next.species.slice(1)],
    });
    const bodies = [
      undated,
      { ...next, species: [] },
      { ...next, version: 'two' },
      { ...next, version: '01.0.1' },
      { ...next, version: '1.0.99999999999' },
      named('   '),
      named(' trompetsvane'),
      named('trompet\u0000svane'),
      { ...next, changelog: 'a\u0000b' },
    ];
    for (const body of bodies) {
      const response = await publish(body);
      expect(response.status).toBe(400);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
    }
    expect((await publish(next, '?dryRun=yes')).status).toBe(400);
    expect(
      (
        await publish(
          { ...next, changelog: 'To linjer.\nDen andre.' },
          '?dryRun=true'
        )
      ).status
    ).toBe(200);
  });

  it('refuses a list dated in the future', async () => {
    const response = await publish({ ...next, publishedOn: '2999-01-01' });
    expect(response.status).toBe(422);
  });

  it('answers 415 for a body that is not JSON', async () => {
    const response = await app.request('/v1/name-lists', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        'Content-Type': 'text/plain',
      },
      body: JSON.stringify(next),
    });
    expect(response.status).toBe(415);
  });

  it('leaves reading the lists open', async () => {
    expect((await app.request('/v1/name-lists')).status).toBe(200);
  });
});
