import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeEach, describe, expect, it } from 'vitest';

import { importNameLists } from '../scripts/import.js';
import type {
  AviListFile,
  EarlierFile,
  NnkfFile,
} from '../scripts/name-list-files.js';
import { CASING } from '../src/db/client.js';
import * as schema from '../src/db/schema.js';

const aviList: AviListFile = {
  version: 'v2025',
  citation:
    'AviList Core Team. 2025. AviList: The Global Avian Checklist, v2025.',
  doi: 'https://doi.org/10.2173/avilist.v2025',
  license: 'CC BY 4.0',
  species: [
    {
      avibaseId: 'avibase-A',
      sequence: 4,
      order: 'Anseriformes',
      family: 'Anatidae',
      familyEnglishName: 'Ducks, Geese, and Waterfowl',
      scientificName: 'Cygnus buccinator',
      englishName: 'Trumpeter Swan',
    },
  ],
};

const list: NnkfFile = {
  version: '1.0.0',
  aviListVersion: 'v2025',
  orders: [{ scientificName: 'Anseriformes', name: 'Andefugler' }],
  families: [{ scientificName: 'Anatidae', name: 'Andefamilien' }],
  species: [
    {
      avibaseId: 'avibase-A',
      scientificName: 'Cygnus buccinator',
      name: 'trompetsvane',
    },
  ],
};

const earlier: EarlierFile = {
  label: 'IOC 14.1',
  publishedOn: '2024-04-08',
  source: 'NNKF14-1komplett20240408.xlsx',
  orders: [{ scientificName: 'Anseriformes', name: 'Andefugler' }],
  families: [{ scientificName: 'Anatidae', order: 'Anseriformes' }],
  species: [
    {
      scientificName: 'Cygnus buccinator',
      name: 'trompetersvane',
      family: 'Anatidae',
      avibaseId: 'avibase-A',
    },
    {
      scientificName: 'Anas carolinensis',
      name: 'amerikakrikkand',
      family: 'Anatidae',
    },
  ],
};

async function freshDb() {
  const db = drizzle({ client: new PGlite(), schema, casing: CASING });
  await migrate(db, { migrationsFolder: 'migrations' });
  return db;
}

describe('importNameLists', () => {
  let db: Awaited<ReturnType<typeof freshDb>>;
  beforeEach(async () => {
    db = await freshDb();
  });

  it('writes the release, the lists and their names', async () => {
    const report = await importNameLists(db, {
      aviLists: [aviList],
      lists: [list],
      earlier: [earlier],
    });

    expect(report).toEqual([
      'AviList v2025: 1 species',
      'NNKF 1.0.0: 1 species',
      'NNKF IOC 14.1: 2 species, 1 linked',
    ]);
    expect(
      await db.select().from(schema.nameLists).orderBy(schema.nameLists.id)
    ).toMatchObject([
      {
        id: '1.0.0',
        label: '1.0.0',
        aviListVersion: 'v2025',
        publishedOn: null,
      },
      {
        id: 'ioc-14.1',
        kind: 'earlier',
        label: 'IOC 14.1',
        major: null,
        aviListVersion: null,
        publishedOn: '2024-04-08',
      },
    ]);
    expect(await db.select().from(schema.earlierSpeciesLinks)).toEqual([
      {
        listId: 'ioc-14.1',
        scientificName: 'Cygnus buccinator',
        avibaseId: 'avibase-A',
        method: 'scientific-name',
      },
    ]);
    expect(await db.select().from(schema.nameListTaxa)).toHaveLength(4);
  });

  it('gives every species its place, order and family in the list', async () => {
    await importNameLists(db, {
      aviLists: [aviList],
      lists: [list],
      earlier: [earlier],
    });

    expect(
      await db
        .select()
        .from(schema.nameListSpecies)
        .orderBy(schema.nameListSpecies.listId, schema.nameListSpecies.sequence)
    ).toMatchObject([
      {
        listId: '1.0.0',
        sequence: 1,
        order: 'Anseriformes',
        family: 'Anatidae',
        englishName: 'Trumpeter Swan',
      },
      { listId: 'ioc-14.1', sequence: 1, family: 'Anatidae' },
      {
        listId: 'ioc-14.1',
        name: 'amerikakrikkand',
        sequence: 2,
        order: 'Anseriformes',
        englishName: null,
      },
    ]);
    expect(
      await db
        .select()
        .from(schema.nameListTaxa)
        .where(eq(schema.nameListTaxa.rank, 'family'))
        .orderBy(schema.nameListTaxa.listId)
    ).toMatchObject([
      { listId: '1.0.0', name: 'Andefamilien', order: 'Anseriformes' },
      { listId: 'ioc-14.1', name: null, sequence: 1, order: 'Anseriformes' },
    ]);
  });

  it('numbers a versioned list by its release, whatever order the files are in', async () => {
    const loon = {
      avibaseId: 'avibase-B',
      sequence: 20,
      order: 'Gaviiformes',
      family: 'Gaviidae',
      familyEnglishName: 'Loons',
      scientificName: 'Gavia immer',
      englishName: 'Common Loon',
    };
    const teal = {
      ...aviList.species[0]!,
      avibaseId: 'avibase-C',
      sequence: 9,
      scientificName: 'Anas crecca',
      englishName: 'Green-winged Teal',
    };
    // The grebe is in the release and not in the list, so its order and family stay out.
    const grebe = {
      ...loon,
      avibaseId: 'avibase-D',
      sequence: 12,
      order: 'Podicipediformes',
      family: 'Podicipedidae',
    };
    const release = {
      ...aviList,
      species: [loon, grebe, teal, ...aviList.species],
    };
    const wide = {
      ...list,
      orders: [
        { scientificName: 'Gaviiformes', name: 'Lomfugler' },
        ...list.orders,
      ],
      families: [
        { scientificName: 'Gaviidae', name: 'Lomfamilien' },
        ...list.families,
      ],
      species: [
        {
          avibaseId: 'avibase-B',
          scientificName: 'Gavia immer',
          name: 'islom',
        },
        ...list.species,
        {
          avibaseId: 'avibase-C',
          scientificName: 'Anas crecca',
          name: 'krikkand',
        },
      ],
    };

    await importNameLists(db, {
      aviLists: [release],
      lists: [wide],
      earlier: [],
    });

    expect(
      await db
        .select({
          sequence: schema.nameListSpecies.sequence,
          name: schema.nameListSpecies.name,
          order: schema.nameListSpecies.order,
        })
        .from(schema.nameListSpecies)
        .orderBy(schema.nameListSpecies.sequence)
    ).toEqual([
      { sequence: 1, name: 'trompetsvane', order: 'Anseriformes' },
      { sequence: 2, name: 'krikkand', order: 'Anseriformes' },
      { sequence: 3, name: 'islom', order: 'Gaviiformes' },
    ]);
    expect(
      await db
        .select({
          rank: schema.nameListTaxa.rank,
          sequence: schema.nameListTaxa.sequence,
          name: schema.nameListTaxa.name,
          order: schema.nameListTaxa.order,
        })
        .from(schema.nameListTaxa)
        .orderBy(schema.nameListTaxa.rank, schema.nameListTaxa.sequence)
    ).toEqual([
      { rank: 'order', sequence: 1, name: 'Andefugler', order: null },
      { rank: 'order', sequence: 2, name: 'Lomfugler', order: null },
      {
        rank: 'family',
        sequence: 1,
        name: 'Andefamilien',
        order: 'Anseriformes',
      },
      {
        rank: 'family',
        sequence: 2,
        name: 'Lomfamilien',
        order: 'Gaviiformes',
      },
    ]);
  });

  it('refuses a versioned list whose orders and families are not its species’', async () => {
    const stray = {
      ...list,
      families: [
        ...list.families,
        { scientificName: 'Gaviidae', name: 'Lomfamilien' },
      ],
    };
    const unnamed = { ...list, orders: [] };

    for (const wrong of [stray, unnamed]) {
      await expect(
        importNameLists(db, {
          aviLists: [aviList],
          lists: [wrong],
          earlier: [],
        })
      ).rejects.toThrow(/not the ones its species are in/);
    }
  });

  it('refuses a family its AviList release places in two orders', async () => {
    const elsewhere = {
      ...aviList.species[0]!,
      avibaseId: 'avibase-B',
      sequence: 9,
      order: 'Gaviiformes',
      scientificName: 'Anas crecca',
    };
    const release = { ...aviList, species: [...aviList.species, elsewhere] };
    const both = {
      ...list,
      species: [
        ...list.species,
        {
          avibaseId: 'avibase-B',
          scientificName: 'Anas crecca',
          name: 'krikkand',
        },
      ],
    };

    await expect(
      importNameLists(db, { aviLists: [release], lists: [both], earlier: [] })
    ).rejects.toThrow(/Anatidae is in both/);
  });

  it('refuses a scientific name its AviList release does not give the species', async () => {
    const renamed = {
      ...list,
      species: [{ ...list.species[0]!, scientificName: 'Cygnus alius' }],
    };

    await expect(
      importNameLists(db, {
        aviLists: [aviList],
        lists: [renamed],
        earlier: [],
      })
    ).rejects.toThrow(/another scientific name/);
  });

  it('refuses an earlier list with a family twice, or a label that is a version', async () => {
    const twice = {
      ...earlier,
      families: [...earlier.families, ...earlier.families],
    };
    const versioned = { ...earlier, label: '1.0.0' };

    await expect(
      importNameLists(db, { aviLists: [], lists: [], earlier: [twice] })
    ).rejects.toThrow(/more than once/);
    await expect(
      importNameLists(db, { aviLists: [], lists: [], earlier: [versioned] })
    ).rejects.toThrow(/does not make an id/);
  });

  it('refuses a family in an order its earlier list does not have', async () => {
    const orderless = {
      ...earlier,
      families: [{ scientificName: 'Anatidae', order: 'Anseriformse' }],
    };

    await expect(
      importNameLists(db, { aviLists: [], lists: [], earlier: [orderless] })
    ).rejects.toThrow(/order the list does not have/);
  });

  it('refuses an order on an order, and a family without one', async () => {
    await importNameLists(db, { aviLists: [aviList], lists: [], earlier: [] });
    await db.insert(schema.nameLists).values({
      id: '2017',
      kind: 'earlier',
      label: '2017',
    });
    const taxon = { listId: '2017', scientificName: 'Anatidae', sequence: 1 };

    await expect(
      db.insert(schema.nameListTaxa).values({ ...taxon, rank: 'family' })
    ).rejects.toThrow();
    await expect(
      db
        .insert(schema.nameListTaxa)
        .values({ ...taxon, rank: 'order', order: 'Anseriformes' })
    ).rejects.toThrow();
  });

  it('refuses a species in a family its earlier list does not have', async () => {
    const homeless = {
      ...earlier,
      species: [{ ...earlier.species[0]!, family: 'Gaviidae' }],
    };

    await expect(
      importNameLists(db, { aviLists: [], lists: [], earlier: [homeless] })
    ).rejects.toThrow(/family the list does not have/);
  });

  it('leaves a list it already has as it is', async () => {
    await importNameLists(db, {
      aviLists: [aviList],
      lists: [list],
      earlier: [],
    });
    const changed = {
      ...list,
      species: [{ ...list.species[0]!, name: 'endret' }],
    };

    const report = await importNameLists(db, {
      aviLists: [aviList],
      lists: [changed],
      earlier: [],
    });

    expect(report).toEqual([
      'AviList v2025: already there',
      'NNKF 1.0.0: already there',
    ]);
    expect(
      await db
        .select({ name: schema.nameListSpecies.name })
        .from(schema.nameListSpecies)
    ).toEqual([{ name: 'trompetsvane' }]);
  });

  it('refuses a change to a published list', async () => {
    await importNameLists(db, {
      aviLists: [aviList],
      lists: [list],
      earlier: [],
    });

    // Drizzle wraps the database's error; the trigger's message is its cause.
    const refused = {
      cause: { message: expect.stringMatching(/never changes/) },
    };
    await expect(
      db.update(schema.nameListSpecies).set({ name: 'endret' })
    ).rejects.toMatchObject(refused);
    await expect(db.delete(schema.nameLists)).rejects.toMatchObject(refused);
  });

  it('refuses the same species twice in a list', async () => {
    const twice = {
      ...list,
      species: [...list.species, list.species[0]!],
    };

    await expect(
      importNameLists(db, { aviLists: [aviList], lists: [twice], earlier: [] })
    ).rejects.toThrow(/more than once/);
    expect(await db.select().from(schema.nameLists)).toEqual([]);
  });

  it('refuses a versioned list without its whole version', async () => {
    await importNameLists(db, { aviLists: [aviList], lists: [], earlier: [] });

    await expect(
      db.insert(schema.nameLists).values({
        id: '2.0',
        kind: 'versioned',
        label: '2.0',
        major: 2,
        minor: 0,
        aviListVersion: 'v2025',
      })
    ).rejects.toThrow();
  });

  it('refuses a species its AviList release does not have', async () => {
    const stray = {
      ...list,
      species: [{ ...list.species[0]!, avibaseId: 'avibase-X' }],
    };

    await expect(
      importNameLists(db, { aviLists: [aviList], lists: [stray], earlier: [] })
    ).rejects.toThrow(/not in AviList v2025/);
  });
});
