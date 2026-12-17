import type { Db } from '../db/client.js';
import {
  findListBefore,
  findSpeciesChanges,
  findTaxonChanges,
} from './queries.js';

type Side = {
  scientificName: string;
  name: string | null;
  order: string | null;
  family?: string;
  avibaseId?: string | null;
};

const toSide = (side: Side | null) =>
  side && {
    scientificName: side.scientificName,
    norwegianName: side.name,
    order: side.order,
    family: side.family ?? null,
  };

const toChanges = (
  rank: 'order' | 'family' | 'species',
  rows: { before: Side | null; after: Side | null }[]
) =>
  rows.map(({ before, after }) => ({
    rank,
    change: !before
      ? ('added' as const)
      : !after
        ? ('removed' as const)
        : ('changed' as const),
    avibaseId: (after ?? before)?.avibaseId ?? null,
    before: toSide(before),
    after: toSide(after),
  }));

/**
 * What differs between a list and the versioned list before it: the orders,
 * then the families, then the species. A list with no list before it has no
 * changes.
 */
export async function findListChanges(db: Db, listId: string) {
  const previousListId = await findListBefore(db, listId);
  if (!previousListId) return { previousListId: null, data: [] };
  const [orders, families, species] = await Promise.all([
    findTaxonChanges(db, listId, previousListId, 'order'),
    findTaxonChanges(db, listId, previousListId, 'family'),
    findSpeciesChanges(db, listId, previousListId),
  ]);
  return {
    previousListId,
    data: [
      ...toChanges('order', orders),
      ...toChanges('family', families),
      ...toChanges('species', species),
    ],
  };
}
