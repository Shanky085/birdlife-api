import { desc, eq, sql } from 'drizzle-orm';

import type { Db } from '../db/client.js';
import {
  aviListSpecies,
  nameLists,
  nameListSpecies,
  nameListTaxa,
} from '../db/schema.js';
import { findListChanges } from './changes.js';

/** A list with a semantic version, keyed by Avibase ID. */
export type VersionedList = {
  version: string;
  aviListVersion: string;
  publishedOn?: string;
  changelog?: string;
  orders: { scientificName: string; name: string }[];
  families: { scientificName: string; name: string }[];
  species: { avibaseId: string; scientificName: string; name: string }[];
};

/** A list that cannot be published as it is; the message says why. */
export class ListRefused extends Error {}

/** A list whose version is published already. */
export class ListAlreadyPublished extends Error {}

/** The advisory lock a publish holds for its transaction. */
const PUBLISH_LOCK = 20251;

/** Rows per insert: well under Postgres's limit of 65 535 parameters. */
const CHUNK = 1000;

/** Inserts rows a chunk at a time. */
export async function insertInChunks<T>(
  rows: T[],
  insert: (chunk: T[]) => Promise<unknown>
): Promise<void> {
  for (let i = 0; i < rows.length; i += CHUNK) {
    await insert(rows.slice(i, i + CHUNK));
  }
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
    throw new ListRefused(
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
    throw new ListRefused(
      `NNKF ${version}: its orders and families are not the ones its species are in, the first ${wrong[0]!.scientificName}.`
    );
  }
  return names;
}

/**
 * Writes a versioned list with its orders, families and species, in the
 * transaction it is given. Refuses a list its AviList release does not bear
 * out: once written, a list cannot be corrected.
 */
export async function writeVersionedList(
  tx: Db,
  list: VersionedList
): Promise<void> {
  const release = await tx
    .select()
    .from(aviListSpecies)
    .where(eq(aviListSpecies.release, list.aviListVersion))
    .orderBy(aviListSpecies.sequence);
  if (!release.length) {
    throw new ListRefused(
      `NNKF ${list.version}: the API does not have AviList ${list.aviListVersion}.`
    );
  }
  const known = new Map(release.map((s) => [s.avibaseId, s]));
  const unknown = list.species.filter((s) => !known.has(s.avibaseId));
  if (unknown.length) {
    // Once written, a list cannot be corrected.
    throw new ListRefused(
      `NNKF ${list.version}: ${unknown.length} species are not in AviList ${list.aviListVersion}, the first ${unknown[0]!.avibaseId}.`
    );
  }
  const renamed = list.species.filter(
    (s) => known.get(s.avibaseId)!.scientificName !== s.scientificName
  );
  if (renamed.length) {
    throw new ListRefused(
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
    throw new ListRefused(
      `NNKF ${list.version}: ${list.species.length - named.size} species are in the list more than once.`
    );
  }
  // A versioned list follows its AviList release's taxonomy and sequence.
  const inList = release.filter((s) => named.has(s.avibaseId));
  const families = new Map<string, string>();
  for (const s of inList) {
    const order = families.get(s.family) ?? s.order;
    if (order !== s.order) {
      throw new ListRefused(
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
}

/**
 * Publishes a versioned list and says what changed from the list before it.
 * With `dryRun` it writes nothing and answers the same. Refuses a version
 * that is published, and one that is not above the official list's.
 */
export async function publishNameList(
  db: Db,
  list: VersionedList,
  dryRun: boolean
) {
  const DRY_RUN = Symbol();
  let changes: Awaited<ReturnType<typeof findListChanges>> | undefined;
  try {
    await db.transaction(async (tx) => {
      // One publish at a time: the checks below hold until this one is written.
      await tx.execute(sql`select pg_advisory_xact_lock(${PUBLISH_LOCK})`);
      const [existing] = await tx
        .select({ id: nameLists.id })
        .from(nameLists)
        .where(eq(nameLists.id, list.version));
      if (existing) {
        throw new ListAlreadyPublished(
          `NNKF ${list.version} is published already.`
        );
      }
      const [current] = await tx
        .select({
          id: nameLists.id,
          major: nameLists.major,
          minor: nameLists.minor,
          patch: nameLists.patch,
        })
        .from(nameLists)
        .where(eq(nameLists.kind, 'versioned'))
        .orderBy(
          desc(nameLists.major),
          desc(nameLists.minor),
          desc(nameLists.patch)
        )
        .limit(1);
      const version = list.version.split('.').map(Number);
      const above =
        !current ||
        [current.major!, current.minor!, current.patch!].reduce(
          (decided: boolean | undefined, part, i) =>
            decided ?? (version[i]! === part ? undefined : version[i]! > part),
          undefined
        );
      if (!above) {
        throw new ListRefused(
          `NNKF ${list.version}: the version is not above the official list's, ${current!.id}.`
        );
      }
      // A day's slack covers the time zones between the committee and the server.
      const latest = new Date(Date.now() + 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      if (list.publishedOn && list.publishedOn > latest) {
        throw new ListRefused(
          `NNKF ${list.version}: ${list.publishedOn} is in the future.`
        );
      }
      await writeVersionedList(tx, list);
      changes = await findListChanges(tx, list.version);
      // A dry run reads the list back as written, then undoes the writing.
      if (dryRun) throw DRY_RUN;
    });
  } catch (error) {
    if (error !== DRY_RUN) throw error;
  }
  return { speciesCount: list.species.length, ...changes! };
}
