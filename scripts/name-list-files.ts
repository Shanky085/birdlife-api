import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { z } from 'zod';

/** `avilist-<version>.json` in the committee tool's data. */
export const AviListFile = z.object({
  version: z.string(),
  citation: z.string(),
  doi: z.string(),
  license: z.string(),
  species: z.array(
    z.object({
      avibaseId: z.string(),
      sequence: z.number().int(),
      order: z.string(),
      family: z.string(),
      familyEnglishName: z.string(),
      scientificName: z.string(),
      englishName: z.string(),
    })
  ),
});

const TaxonName = z.object({ scientificName: z.string(), name: z.string() });

/** `nnkf-<version>.json`: a list with a semantic version, keyed by Avibase ID. */
export const NnkfFile = z.object({
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  aviListVersion: z.string(),
  publishedOn: z.iso.date().optional(),
  changelog: z.string().optional(),
  orders: z.array(TaxonName),
  families: z.array(TaxonName),
  species: z.array(
    z.object({
      avibaseId: z.string(),
      scientificName: z.string(),
      name: z.string(),
    })
  ),
});

/** `history/nnkf-<label>.json`: a list from before AviList, keyed by scientific name. */
export const EarlierFile = z.object({
  label: z.string(),
  publishedOn: z.iso.date(),
  source: z.string(),
  orders: z.array(
    z.object({ scientificName: z.string(), name: z.string().optional() })
  ),
  families: z.array(
    z.object({
      scientificName: z.string(),
      order: z.string(),
      name: z.string().optional(),
    })
  ),
  species: z.array(
    z.object({
      scientificName: z.string(),
      name: z.string(),
      family: z.string(),
      avibaseId: z.string().optional(),
      note: z.string().optional(),
    })
  ),
});

export type AviListFile = z.infer<typeof AviListFile>;
export type NnkfFile = z.infer<typeof NnkfFile>;
export type EarlierFile = z.infer<typeof EarlierFile>;

/** Every list in the committee tool's data folder, with the AviList releases the versioned lists name. */
export function readNameListFiles(folder: string): {
  aviLists: AviListFile[];
  lists: NnkfFile[];
  earlier: EarlierFile[];
} {
  const read = (file: string): unknown =>
    JSON.parse(readFileSync(join(folder, file), 'utf8'));
  const lists = readdirSync(folder)
    .filter((file) => /^nnkf-\d+\.\d+\.\d+\.json$/.test(file))
    .map((file) => NnkfFile.parse(read(file)));
  const aviLists = [...new Set(lists.map((list) => list.aviListVersion))].map(
    (version) => AviListFile.parse(read(`avilist-${version}.json`))
  );
  const earlier = readdirSync(join(folder, 'history'))
    .filter((file) => file.endsWith('.json'))
    .map((file) => EarlierFile.parse(read(join('history', file))));
  return { aviLists, lists, earlier };
}
