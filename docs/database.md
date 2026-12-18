# The database

What the tables hold to, how they change, and how a name list is published.

## The model

The tables are Drizzle schema in `src/db/schema.ts`.

- **A list is `versioned` or `earlier`.** A versioned list has a semantic
  version, stored as three numbers so versions sort, and an AviList release.
  An earlier list has an id such as `ioc-14.2` and a label; it has no
  version. A check constraint keeps the two apart.
- **A list's rows are what NNKF published.** Triggers refuse an update, a
  delete and a truncate on `name_lists`, `name_list_species` and
  `name_list_taxa` (`migrations/0001_immutable_lists.sql`), and a row added
  to a list outside the transaction that creates the list
  (`migrations/0002_closed_lists.sql`). A correction is a new version. An
  upsert on them is refused too.
- **An earlier list's links to Avibase IDs are ours, not NNKF's.** They live
  in `earlier_species_links` with how each was made, and can be corrected.
- **A species is in a list once**: unique on list and Avibase ID.
- **A list is read from its own rows.** Every species row carries its place
  in the list (`sequence`, from 1), its order and family, and AviList's
  English name where the list has an AviList release; orders and families
  carry their place and a family its order. A versioned list takes these from
  its AviList release at import, an earlier list from its own file. A read
  never joins the AviList tables, and listing a whole list, a family or an
  order in sequence is one index range. A lookup by scientific name
  (`/species?scientificName=`) is a primary-key lookup on
  `(listId, scientificName)`.
- **What changed in a list is worked out, never stored.** `/changes` compares
  a versioned list with the versioned list just below it: species on Avibase
  ID, orders and families on scientific name. `changelog` on a list is the
  committee's own sentence and nothing reads it for the comparison.

## Working on it locally

Tests and `pnpm dev` run on PGlite, a Postgres in memory, with the same
migrations as the live database: no server, no account and no credentials.
The tests bring their own small lists (`test/fixtures.ts`). `pnpm dev` starts
with no lists; given a folder of list files it imports them at every start.

**The list files are not in this repository.** They are written by the
committee tool, BirdLife Norge's own tool where NNKF sets the names and
publishes a list, and are kept with it. Running locally with the real lists
is therefore for maintainers; the tests' lists cover every case the code
handles.

## Changing the schema

Change `src/db/schema.ts`, then make the migration from it:

```bash
pnpm db:generate      # schema → a new migration in migrations/
```

What the schema cannot express, such as a trigger, is a custom migration
from `drizzle-kit generate --custom`. The tests apply every migration, so a
migration that fails shows there.

## For maintainers

The rest of this page is for those who run `api.birdlife.no`.

**The database is live**, and `DATABASE_URL` names it. Two commands write to
it, and each is run by a person, after the person who owns the database has
agreed to that write:

```bash
pnpm db:migrate              # apply the migrations
pnpm db:import <list files>  # import name lists
```

The import reads a folder of the committee tool's files: AviList releases,
the NNKF lists with a semantic version, and NNKF's lists from before AviList.
A published list never changes, so the import skips a list the database has
and never overwrites it.

### Publishing a name list

Publishing a list cannot be undone: the database refuses every change to a
published list.

The committee publishes from its tool: the tool sends the list to
`POST /v1/name-lists`, first with `dryRun=true` to show what it changes, then
without. `current` leads to the new list within five minutes. The API
connects for this as a role of its own (`PUBLISH_DATABASE_URL`) that may
read, and insert into `name_lists`, `name_list_species` and
`name_list_taxa`, and nothing else; it takes the secret in `PUBLISH_TOKEN`.

The AviList release a list follows has to be in the database first, and
the lists from before AviList are not published this way. Both come in
through the import:

1. `pnpm dev <list files>` serves the files locally. Read the lists there:
   every name is final once imported.
2. `pnpm db:import <list files>` writes what the database lacks.

A mistake in a published list is corrected with a new version of the list.
