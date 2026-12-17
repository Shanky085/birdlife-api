import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  unique,
} from 'drizzle-orm/pg-core';

/** An AviList release the API holds, with the citation its licence asks for. */
export const aviListReleases = pgTable('avilist_releases', {
  /** AviList's label, e.g. `v2025`. */
  version: text().primaryKey(),
  citation: text().notNull(),
  doi: text().notNull(),
  license: text().notNull(),
});

/** A species in an AviList release. */
export const aviListSpecies = pgTable(
  'avilist_species',
  {
    release: text()
      .notNull()
      .references(() => aviListReleases.version),
    /** Avibase concept ID: the key that stays the same across releases. */
    avibaseId: text().notNull(),
    /** Position in the release's taxonomic sequence. */
    sequence: integer().notNull(),
    order: text().notNull(),
    family: text().notNull(),
    familyEnglishName: text().notNull(),
    scientificName: text().notNull(),
    englishName: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.release, t.avibaseId] }),
    // A list takes its species' places from the release's sequence.
    unique().on(t.release, t.sequence),
  ]
);

/** Whether a list has a semantic version, or is from before AviList. */
export const nameListKind = pgEnum('name_list_kind', ['versioned', 'earlier']);

/**
 * A name list NNKF has published. A versioned list has a semantic version and
 * an AviList release; a list from before AviList has neither.
 */
export const nameLists = pgTable(
  'name_lists',
  {
    /** The list in a path: `1.0.0`, or for an earlier list `ioc-14.2` or `2017`. */
    id: text().primaryKey(),
    kind: nameListKind().notNull(),
    /** The list as NNKF names it: `1.0.0`, `IOC 14.2`, `2017`. */
    label: text().notNull(),
    /** The semantic version's parts, as numbers so versions sort; null on an earlier list. */
    major: integer(),
    minor: integer(),
    patch: integer(),
    /** The AviList release the names were set for; null on an earlier list. */
    aviListVersion: text('avilist_version').references(
      () => aviListReleases.version
    ),
    /** Null when NNKF has not given the date. */
    publishedOn: date(),
    /** What changed since the version before, in the committee's words. */
    changelog: text(),
    /** The file an earlier list was read from. */
    source: text(),
  },
  (t) => [
    unique().on(t.major, t.minor, t.patch),
    check(
      'name_lists_kind',
      sql`(${t.kind} = 'versioned'
          and ${t.aviListVersion} is not null
          and ${t.major} is not null and ${t.minor} is not null and ${t.patch} is not null
          and ${t.id} = ${t.major} || '.' || ${t.minor} || '.' || ${t.patch})
        or (${t.kind} = 'earlier'
          and ${t.aviListVersion} is null
          and ${t.major} is null and ${t.minor} is null and ${t.patch} is null)`
    ),
  ]
);

/**
 * A species in a list with its Norwegian name, as NNKF published it. The row
 * carries its order, family and place in the list, so a list is read without
 * another table.
 */
export const nameListSpecies = pgTable(
  'name_list_species',
  {
    listId: text()
      .notNull()
      .references(() => nameLists.id),
    scientificName: text().notNull(),
    name: text().notNull(),
    /** Position in the list's own taxonomic sequence, from 1. */
    sequence: integer().notNull(),
    /** The order the list places the species in, by scientific name. */
    order: text().notNull(),
    /** The family the list places the species in, by scientific name. */
    family: text().notNull(),
    /** AviList's English name; null on an earlier list. */
    englishName: text(),
    /**
     * The species' Avibase ID in the list's AviList release. Null on an
     * earlier list, which keys species by scientific name alone; its species
     * reach an Avibase ID through `earlierSpeciesLinks`.
     */
    avibaseId: text(),
    /** The list's own note on earlier names and spellings. */
    note: text(),
  },
  (t) => [
    primaryKey({ columns: [t.listId, t.scientificName] }),
    unique().on(t.listId, t.avibaseId),
    // A species' name in every list, for its history.
    index().on(t.avibaseId),
    // A list in sequence, whole or by family or order, is one index range.
    unique().on(t.listId, t.sequence),
    index().on(t.listId, t.family, t.sequence),
    index().on(t.listId, t.order, t.sequence),
  ]
);

/** How a species in an earlier list was linked to an Avibase ID. */
export const linkMethod = pgEnum('link_method', ['scientific-name', 'person']);

/**
 * Which AviList species a species in an earlier list is today. NNKF did not
 * publish these links: they are worked out afterwards and can be corrected,
 * so they live apart from the list's own rows.
 */
export const earlierSpeciesLinks = pgTable(
  'earlier_species_links',
  {
    listId: text().notNull(),
    scientificName: text().notNull(),
    avibaseId: text().notNull(),
    /** `scientific-name`: AviList v2025 has the same scientific name. `person`: someone chose it. */
    method: linkMethod().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.listId, t.scientificName] }),
    foreignKey({
      // Named, since the generated name is longer than Postgres keeps.
      name: 'earlier_species_links_species_fk',
      columns: [t.listId, t.scientificName],
      foreignColumns: [nameListSpecies.listId, nameListSpecies.scientificName],
    }),
    index().on(t.avibaseId),
  ]
);

/** The ranks above species a list names. */
export const taxonRank = pgEnum('taxon_rank', ['order', 'family']);

/** An order or family in a list, with the Norwegian name where the list gives one. */
export const nameListTaxa = pgTable(
  'name_list_taxa',
  {
    listId: text()
      .notNull()
      .references(() => nameLists.id),
    rank: taxonRank().notNull(),
    scientificName: text().notNull(),
    name: text(),
    /** Position among the list's taxa of the same rank, from 1. */
    sequence: integer().notNull(),
    /** A family's order, by scientific name; null on an order. */
    order: text(),
  },
  (t) => [
    primaryKey({ columns: [t.listId, t.rank, t.scientificName] }),
    unique().on(t.listId, t.rank, t.sequence),
    check(
      'name_list_taxa_order',
      sql`(${t.rank} = 'family') = (${t.order} is not null)`
    ),
  ]
);
