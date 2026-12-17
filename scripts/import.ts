import type { Db } from '../src/db/client.js';
import {
  aviListReleases,
  aviListSpecies,
  earlierSpeciesLinks,
  nameLists,
  nameListSpecies,
  nameListTaxa,
} from '../src/db/schema.js';
import {
  insertInChunks,
  writeVersionedList,
} from '../src/name-lists/publish.js';
import type { AviListFile, EarlierFile, NnkfFile } from './name-list-files.js';

/** The id an earlier list takes in a path: `IOC 14.2` → `ioc-14.2`. */
function earlierListId(label: string): string {
  return label.toLowerCase().replace(/\s+/g, '-');
}

/**
 * Writes the AviList releases and the lists the database lacks, in one
 * transaction, and says what it did. Lists it already has are left as they are.
 */
export async function importNameLists(
  db: Db,
  files: { aviLists: AviListFile[]; lists: NnkfFile[]; earlier: EarlierFile[] }
): Promise<string[]> {
  return db.transaction(async (tx) => {
    const report: string[] = [];
    const releases = new Set(
      (
        await tx
          .select({ version: aviListReleases.version })
          .from(aviListReleases)
      ).map((row) => row.version)
    );
    const existing = new Set(
      (await tx.select({ id: nameLists.id }).from(nameLists)).map(
        (row) => row.id
      )
    );

    for (const release of files.aviLists) {
      if (releases.has(release.version)) {
        report.push(`AviList ${release.version}: already there`);
        continue;
      }
      const { species, ...fields } = release;
      await tx.insert(aviListReleases).values(fields);
      await insertInChunks(
        species.map((s) => ({ release: release.version, ...s })),
        (chunk) => tx.insert(aviListSpecies).values(chunk)
      );
      report.push(`AviList ${release.version}: ${species.length} species`);
    }

    for (const list of files.lists) {
      if (existing.has(list.version)) {
        report.push(`NNKF ${list.version}: already there`);
        continue;
      }
      await writeVersionedList(tx, list);
      report.push(`NNKF ${list.version}: ${list.species.length} species`);
    }

    for (const list of files.earlier) {
      const id = earlierListId(list.label);
      // The id is a path segment, and a semantic version names a versioned list.
      if (!/^[a-z0-9][a-z0-9.-]*$/.test(id) || /^\d+\.\d+\.\d+$/.test(id)) {
        throw new Error(
          `NNKF ${list.label}: the label does not make an id for an earlier list.`
        );
      }
      if (existing.has(id)) {
        report.push(`NNKF ${list.label}: already there`);
        continue;
      }
      await tx.insert(nameLists).values({
        id,
        kind: 'earlier',
        label: list.label,
        publishedOn: list.publishedOn,
        source: list.source,
      });
      const orderOf = new Map(
        list.families.map((t) => [t.scientificName, t.order])
      );
      const orderNames = new Set(list.orders.map((t) => t.scientificName));
      if (
        orderNames.size !== list.orders.length ||
        orderOf.size !== list.families.length
      ) {
        throw new Error(
          `NNKF ${list.label}: an order or family is in the list more than once.`
        );
      }
      const orderless = list.families.filter((t) => !orderNames.has(t.order));
      if (orderless.length) {
        throw new Error(
          `NNKF ${list.label}: ${orderless.length} families are in an order the list does not have, the first ${orderless[0]!.scientificName}.`
        );
      }
      const homeless = list.species.filter((s) => !orderOf.has(s.family));
      if (homeless.length) {
        throw new Error(
          `NNKF ${list.label}: ${homeless.length} species are in a family the list does not have, the first ${homeless[0]!.scientificName}.`
        );
      }
      await insertInChunks(
        [
          ...list.orders.map((t, i) => ({
            rank: 'order' as const,
            scientificName: t.scientificName,
            name: t.name ?? null,
            sequence: i + 1,
          })),
          ...list.families.map((t, i) => ({
            rank: 'family' as const,
            scientificName: t.scientificName,
            name: t.name ?? null,
            sequence: i + 1,
            order: t.order,
          })),
        ].map((t) => ({ listId: id, ...t })),
        (chunk) => tx.insert(nameListTaxa).values(chunk)
      );
      await insertInChunks(
        list.species.map((s, i) => ({
          listId: id,
          scientificName: s.scientificName,
          name: s.name,
          // The file keeps the list's own order.
          sequence: i + 1,
          order: orderOf.get(s.family)!,
          family: s.family,
          note: s.note ?? null,
        })),
        (chunk) => tx.insert(nameListSpecies).values(chunk)
      );
      // The files' Avibase IDs for an earlier list come from matching scientific names against AviList v2025.
      const links = list.species.flatMap((s) =>
        s.avibaseId
          ? [
              {
                listId: id,
                scientificName: s.scientificName,
                avibaseId: s.avibaseId,
                method: 'scientific-name' as const,
              },
            ]
          : []
      );
      await insertInChunks(links, (chunk) =>
        tx.insert(earlierSpeciesLinks).values(chunk)
      );
      report.push(
        `NNKF ${list.label}: ${list.species.length} species, ${links.length} linked`
      );
    }
    return report;
  });
}
