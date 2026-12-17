import type {
  AviListFile,
  EarlierFile,
  NnkfFile,
} from '../scripts/name-list-files.js';

/** An AviList release with one species. */
export const aviList: AviListFile = {
  version: 'v2025',
  citation:
    'AviList Core Team. 2025. AviList: The Global Avian Checklist, v2025.',
  doi: 'https://doi.org/10.2173/avilist.v2025',
  license: 'CC BY 4.0',
  species: [
    {
      avibaseId: 'avibase-0000000A',
      sequence: 4,
      order: 'Anseriformes',
      family: 'Anatidae',
      familyEnglishName: 'Ducks, Geese, and Waterfowl',
      scientificName: 'Cygnus buccinator',
      englishName: 'Trumpeter Swan',
    },
  ],
};

/** A versioned list that names the release's species. */
export const list: NnkfFile = {
  version: '1.0.0',
  aviListVersion: 'v2025',
  orders: [{ scientificName: 'Anseriformes', name: 'Andefugler' }],
  families: [{ scientificName: 'Anatidae', name: 'Andefamilien' }],
  species: [
    {
      avibaseId: 'avibase-0000000A',
      scientificName: 'Cygnus buccinator',
      name: 'trompetsvane',
    },
  ],
};

/** A list from before AviList: one species linked to the release, one not. */
export const earlier: EarlierFile = {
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
      avibaseId: 'avibase-0000000A',
    },
    {
      scientificName: 'Anas carolinensis',
      name: 'amerikakrikkand',
      family: 'Anatidae',
    },
  ],
};

/** An AviList release with two orders: two ducks, then a loon. */
export const wideAviList: AviListFile = {
  ...aviList,
  species: [
    ...aviList.species,
    {
      ...aviList.species[0]!,
      avibaseId: 'avibase-0000000C',
      sequence: 9,
      scientificName: 'Anas crecca',
      englishName: 'Green-winged Teal',
    },
    {
      avibaseId: 'avibase-0000000B',
      sequence: 20,
      order: 'Gaviiformes',
      family: 'Gaviidae',
      familyEnglishName: 'Loons',
      scientificName: 'Gavia immer',
      englishName: 'Common Loon',
    },
  ],
};

/** A versioned list that names all three species of `wideAviList`. */
export const wideList: NnkfFile = {
  ...list,
  orders: [
    ...list.orders,
    { scientificName: 'Gaviiformes', name: 'Lomfugler' },
  ],
  families: [
    ...list.families,
    { scientificName: 'Gaviidae', name: 'Lomfamilien' },
  ],
  species: [
    ...list.species,
    {
      avibaseId: 'avibase-0000000C',
      scientificName: 'Anas crecca',
      name: 'krikkand',
    },
    {
      avibaseId: 'avibase-0000000B',
      scientificName: 'Gavia immer',
      name: 'islom',
    },
  ],
};
