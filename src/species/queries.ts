import { and, eq } from 'drizzle-orm';
import { unionAll } from 'drizzle-orm/pg-core';

import type { Db } from '../db/client.js';
import {
  earlierSpeciesLinks,
  nameLists,
  nameListSpecies,
} from '../db/schema.js';

const listing = {
  listId: nameLists.id,
  kind: nameLists.kind,
  label: nameLists.label,
  major: nameLists.major,
  minor: nameLists.minor,
  patch: nameLists.patch,
  publishedOn: nameLists.publishedOn,
  sequence: nameListSpecies.sequence,
  scientificName: nameListSpecies.scientificName,
  norwegianName: nameListSpecies.name,
  englishName: nameListSpecies.englishName,
  order: nameListSpecies.order,
  family: nameListSpecies.family,
  note: nameListSpecies.note,
};

/**
 * A species in every list that has it, oldest list first: the lists from
 * before AviList by date, then the versioned lists by version. Two index
 * lookups on the Avibase ID, one over the versioned lists' own IDs and one
 * over our links for the earlier lists.
 */
export async function findSpeciesListings(db: Db, avibaseId: string) {
  const versioned = db
    .select(listing)
    .from(nameListSpecies)
    .innerJoin(nameLists, eq(nameLists.id, nameListSpecies.listId))
    .where(eq(nameListSpecies.avibaseId, avibaseId));
  const earlier = db
    .select(listing)
    .from(earlierSpeciesLinks)
    .innerJoin(
      nameListSpecies,
      and(
        eq(nameListSpecies.listId, earlierSpeciesLinks.listId),
        eq(nameListSpecies.scientificName, earlierSpeciesLinks.scientificName)
      )
    )
    .innerJoin(nameLists, eq(nameLists.id, nameListSpecies.listId))
    .where(eq(earlierSpeciesLinks.avibaseId, avibaseId));
  const rows = await unionAll(versioned, earlier);
  const version = (row: (typeof rows)[number]) =>
    [row.major ?? -1, row.minor ?? -1, row.patch ?? -1] as const;
  return rows.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'earlier' ? -1 : 1;
    if (a.kind === 'earlier') {
      // Two species of one earlier list can be linked to the same species today.
      return (
        (a.publishedOn ?? '').localeCompare(b.publishedOn ?? '') ||
        a.listId.localeCompare(b.listId) ||
        a.sequence - b.sequence
      );
    }
    const [x, y] = [version(a), version(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  });
}
