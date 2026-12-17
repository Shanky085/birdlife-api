import { and, asc, count, desc, eq, gt, sql } from 'drizzle-orm';

import type { Db } from '../db/client.js';
import {
  aviListReleases,
  earlierSpeciesLinks,
  nameLists,
  nameListSpecies,
  nameListTaxa,
} from '../db/schema.js';

function selectLists(db: Db) {
  const speciesCounts = db
    .select({
      listId: nameListSpecies.listId,
      speciesCount: count().as('species_count'),
    })
    .from(nameListSpecies)
    .groupBy(nameListSpecies.listId)
    .as('species_counts');
  return db
    .select({
      id: nameLists.id,
      kind: nameLists.kind,
      label: nameLists.label,
      publishedOn: nameLists.publishedOn,
      changelog: nameLists.changelog,
      speciesCount:
        sql<number>`coalesce(${speciesCounts.speciesCount}, 0)`.mapWith(Number),
      release: aviListReleases,
    })
    .from(nameLists)
    .leftJoin(speciesCounts, eq(speciesCounts.listId, nameLists.id))
    .leftJoin(
      aviListReleases,
      eq(aviListReleases.version, nameLists.aviListVersion)
    );
}

/** A published list with what the API says about it. */
export type NameListRow = Awaited<ReturnType<typeof selectLists>>[number];

/** Every published list, newest first: the versioned lists, then the lists from before AviList. */
export function findNameLists(db: Db): Promise<NameListRow[]> {
  return selectLists(db).orderBy(
    sql`${nameLists.kind} = 'earlier'`,
    sql`${nameLists.major} desc nulls last`,
    sql`${nameLists.minor} desc nulls last`,
    sql`${nameLists.patch} desc nulls last`,
    sql`${nameLists.publishedOn} desc nulls last`,
    nameLists.id
  );
}

/** One published list, by its id. */
export async function findNameList(
  db: Db,
  id: string
): Promise<NameListRow | undefined> {
  const [list] = await selectLists(db).where(eq(nameLists.id, id));
  return list;
}

/** The id of the official list: the versioned list with the highest version. */
export async function findCurrentListId(db: Db): Promise<string | undefined> {
  const [list] = await db
    .select({ id: nameLists.id })
    .from(nameLists)
    .where(eq(nameLists.kind, 'versioned'))
    .orderBy(
      desc(nameLists.major),
      desc(nameLists.minor),
      desc(nameLists.patch)
    )
    .limit(1);
  return list?.id;
}

/** Whether a list with the id is published. */
export async function hasNameList(db: Db, id: string): Promise<boolean> {
  const [list] = await db
    .select({ id: nameLists.id })
    .from(nameLists)
    .where(eq(nameLists.id, id));
  return list !== undefined;
}

/**
 * A page of a list's species in the list's sequence, after the species at
 * `after`, in one family or order when given. Reads one row more than `limit`
 * asks for, which says whether a page follows.
 */
export function findListSpecies(
  db: Db,
  listId: string,
  page: { after: number; limit: number; family?: string; order?: string }
) {
  return db
    .select({
      sequence: nameListSpecies.sequence,
      // An earlier list has no Avibase IDs of its own; its species carry our link.
      avibaseId: sql<
        string | null
      >`coalesce(${nameListSpecies.avibaseId}, ${earlierSpeciesLinks.avibaseId})`,
      scientificName: nameListSpecies.scientificName,
      norwegianName: nameListSpecies.name,
      englishName: nameListSpecies.englishName,
      order: nameListSpecies.order,
      family: nameListSpecies.family,
      note: nameListSpecies.note,
    })
    .from(nameListSpecies)
    .leftJoin(
      earlierSpeciesLinks,
      and(
        eq(earlierSpeciesLinks.listId, nameListSpecies.listId),
        eq(earlierSpeciesLinks.scientificName, nameListSpecies.scientificName)
      )
    )
    .where(
      and(
        eq(nameListSpecies.listId, listId),
        gt(nameListSpecies.sequence, page.after),
        page.family ? eq(nameListSpecies.family, page.family) : undefined,
        page.order ? eq(nameListSpecies.order, page.order) : undefined
      )
    )
    .orderBy(asc(nameListSpecies.sequence))
    .limit(page.limit + 1);
}

/** A list's orders or families in the list's sequence, each with how many species it holds. */
export function findListTaxa(
  db: Db,
  listId: string,
  rank: 'order' | 'family',
  inOrder?: string
) {
  const column =
    rank === 'order' ? nameListSpecies.order : nameListSpecies.family;
  const speciesCounts = db
    .select({
      taxon: sql<string>`${column}`.as('taxon'),
      speciesCount: count().as('species_count'),
    })
    .from(nameListSpecies)
    .where(eq(nameListSpecies.listId, listId))
    .groupBy(column)
    .as('species_counts');
  return db
    .select({
      sequence: nameListTaxa.sequence,
      scientificName: nameListTaxa.scientificName,
      norwegianName: nameListTaxa.name,
      order: nameListTaxa.order,
      speciesCount:
        sql<number>`coalesce(${speciesCounts.speciesCount}, 0)`.mapWith(Number),
    })
    .from(nameListTaxa)
    .leftJoin(
      speciesCounts,
      eq(speciesCounts.taxon, nameListTaxa.scientificName)
    )
    .where(
      and(
        eq(nameListTaxa.listId, listId),
        eq(nameListTaxa.rank, rank),
        inOrder ? eq(nameListTaxa.order, inOrder) : undefined
      )
    )
    .orderBy(asc(nameListTaxa.sequence));
}
