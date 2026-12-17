import { count, desc, eq, sql } from 'drizzle-orm';

import type { Db } from '../db/client.js';
import { aviListReleases, nameLists, nameListSpecies } from '../db/schema.js';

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
