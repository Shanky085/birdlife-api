import { eq } from 'drizzle-orm';

import type { Db } from '../src/db/client.js';
import {
  aviListReleases,
  aviListSpecies,
  earlierSpeciesLinks,
  nameLists,
  nameListSpecies,
  nameListTaxa,
} from '../src/db/schema.js';
import type { AviListFile, EarlierFile, NnkfFile } from './name-list-files.js';

/** Rows per insert: well under Postgres's limit of 65 535 parameters. */
const CHUNK = 1000;

async function insertInChunks<T>(
  rows: T[],
  insert: (chunk: T[]) => Promise<unknown>
): Promise<void> {
  for (let i = 0; i < rows.length; i += CHUNK) {
    await insert(rows.slice(i, i + CHUNK));
  }
}

/** The id an earlier list takes in a path: `IOC 14.2` → `ioc-14.2`. */
function earlierListId(label: string): string {
  return label.toLowerCase().replace(/\s+/g, '-');
}

/**
 * A versioned list's Norwegian names for the orders or families its species
 * are in. Refuses a list that names one twice, names one its species are not
 * in, or leaves one unnamed: once written, a list cannot be corrected.
 */
function taxonNames(
  version: string,
  named: { scientificName: string; name: string }[],
  used: string[]
): Map<string, string> {
  const names = new Map(named.map((t) => [t.scientificName, t.name]));
  if (names.size !== named.length) {
    throw new Error(
      `NNKF ${version}: an order or family is in the list more than once.`
    );
  }
  const wrong = [
    ...named.filter((t) => !used.includes(t.scientificName)),
    ...used
      .filter((scientificName) => !names.has(scientificName))
      .map((scientificName) => ({ scientificName })),
  ];
  if (wrong.length) {
    throw new Error(
      `NNKF ${version}: its orders and families are not the ones its species are in, the first ${wrong[0]!.scientificName}.`
    );
  }
  return names;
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
      const release = await tx
        .select()
        .from(aviListSpecies)
        .where(eq(aviListSpecies.release, list.aviListVersion))
        .orderBy(aviListSpecies.sequence);
      const known = new Map(release.map((s) => [s.avibaseId, s]));
      const unknown = list.species.filter((s) => !known.has(s.avibaseId));
      if (unknown.length) {
        // Once written, a list cannot be corrected.
        throw new Error(
          `NNKF ${list.version}: ${unknown.length} species are not in AviList ${list.aviListVersion}, the first ${unknown[0]!.avibaseId}.`
        );
      }
      const renamed = list.species.filter(
        (s) => known.get(s.avibaseId)!.scientificName !== s.scientificName
      );
      if (renamed.length) {
        throw new Error(
          `NNKF ${list.version}: ${renamed.length} species have another scientific name than in AviList ${list.aviListVersion}, the first ${renamed[0]!.scientificName}.`
        );
      }
      const [major, minor, patch] = list.version.split('.').map(Number);
      await tx.insert(nameLists).values({
        id: list.version,
        kind: 'versioned',
        label: list.version,
        major,
        minor,
        patch,
        aviListVersion: list.aviListVersion,
        publishedOn: list.publishedOn ?? null,
        changelog: list.changelog ?? null,
      });
      const named = new Map(list.species.map((s) => [s.avibaseId, s]));
      if (named.size !== list.species.length) {
        throw new Error(
          `NNKF ${list.version}: ${list.species.length - named.size} species are in the list more than once.`
        );
      }
      // A versioned list follows its AviList release's taxonomy and sequence.
      const inList = release.filter((s) => named.has(s.avibaseId));
      const families = new Map<string, string>();
      for (const s of inList) {
        const order = families.get(s.family) ?? s.order;
        if (order !== s.order) {
          throw new Error(
            `AviList ${list.aviListVersion}: ${s.family} is in both ${order} and ${s.order}.`
          );
        }
        families.set(s.family, s.order);
      }
      const orders = [...new Set(inList.map((s) => s.order))];
      const orderNames = taxonNames(list.version, list.orders, orders);
      const familyNames = taxonNames(list.version, list.families, [
        ...families.keys(),
      ]);
      await insertInChunks(
        [
          ...orders.map((scientificName, i) => ({
            rank: 'order' as const,
            scientificName,
            name: orderNames.get(scientificName)!,
            sequence: i + 1,
          })),
          ...[...families].map(([scientificName, order], i) => ({
            rank: 'family' as const,
            scientificName,
            name: familyNames.get(scientificName)!,
            sequence: i + 1,
            order,
          })),
        ].map((t) => ({ listId: list.version, ...t })),
        (chunk) => tx.insert(nameListTaxa).values(chunk)
      );
      await insertInChunks(
        // AviList numbers every rank in one sequence; a list counts its species from 1.
        inList.map((inRelease, i) => ({
          listId: list.version,
          ...named.get(inRelease.avibaseId)!,
          sequence: i + 1,
          order: inRelease.order,
          family: inRelease.family,
          englishName: inRelease.englishName,
        })),
        (chunk) => tx.insert(nameListSpecies).values(chunk)
      );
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
