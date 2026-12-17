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

/** A versioned list that names the release's species. */
export const list: NnkfFile = {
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
      avibaseId: 'avibase-A',
    },
    {
      scientificName: 'Anas carolinensis',
      name: 'amerikakrikkand',
      family: 'Anatidae',
    },
  ],
};
