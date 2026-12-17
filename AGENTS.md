# BirdLife Norge API — Agent Guide

`api.birdlife.no`: BirdLife Norge's backend. It owns BirdLife Norge's data and
identity, and the websites and tools are its clients. Why and how it is built
is decided in ADR 0020, and the name lists, its first data, in ADR 0021. Both
live in `birdlifenorge/web`, BirdLife Norge's private repository for the
website, with the rest of its decisions; the rules they set for this
repository are restated here.

```bash
pnpm dev              # http://localhost:8787, reference page at /; no name lists
pnpm dev <web>/apps/tools/data   # the same, with the committee tool's lists
pnpm test             # Vitest
pnpm check-types      # tsc
pnpm lint             # ESLint, without fixing
pnpm format           # Prettier
pnpm openapi          # writes openapi.json from the routes
pnpm openapi:lint     # Spectral over openapi.json
pnpm db:generate      # schema → a new migration in migrations/
pnpm db:migrate       # apply migrations to DATABASE_URL (a live write)
pnpm db:import <web>/apps/tools/data   # import name lists (a live write)
```

## The contract

**The OpenAPI document is generated from the routes and is the contract.**
Every route is a `createRoute` from `@hono/zod-openapi`, with its parameters,
responses and errors as Zod schemas; the same schemas validate the requests.
The document answers at `/v1/openapi.json` and the reference page at `/`.
No endpoint, parameter or field is documented by hand.

**The guide above the reference is written by hand** (`src/guide.ts`): how to
start, how lists, `current` and Avibase IDs fit together, and how to use the
API. Its example answers are the API's own, shortened; change them when an
answer's shape changes.

**Every route carries:**

- an `operationId`, a `summary`, a `description` and a tag from
  `OPENAPI_CONFIG.tags` in `src/openapi.ts`;
- a `description` and an `example` on every parameter, and a `description`
  and, for a scalar, an `example` on every schema property;
- every error it can return, as `Problem` from `src/problem.ts` with the media
  type `application/problem+json`.

`.spectral.yaml` fails CI when any of these is missing.

**The API is in alpha while the document's version is below `1.0.0`**
(`OPENAPI_CONFIG.info.version`). Until then a breaking change is allowed when
it is deliberate: the contract check on its pull request fails, and it is
merged knowing that. The README's status says so to readers.

**A change to the contract is written in `CHANGELOG.md` in the same change**,
under a new document version: the minor part goes up for a change a client
can see, the patch part for a correction of the document's text. A change no
client can see has no entry.

**From `1.0.0`, `/v1` never breaks.** CI compares the document a pull request builds with the
one `main` builds, and fails on a breaking change. A change that has to break a
client is a new major version beside `/v1`.
Within a major version the contract only grows: a new path, optional parameter
or field is not breaking. A retired major version answers with `Deprecation`
and `Sunset` headers for at least 12 months before it stops, and a published
name list is never retired (ADR 0020 rule 4 in `birdlifenorge/web`).

**Answers say how long they hold** (`src/cache.ts`). An answer from one
published list is cached for an hour in a browser and a day in a shared
cache: its names never change, but in alpha its shape can. An answer that
changes when NNKF publishes a list, which lists there are, where `current`
leads, a species across the lists and what changed in a list, is cached for five minutes. `current` redirects to the list's own
path, so the long-lived answers are shared by both addresses.

**Open data answers every origin**: `/v1/*` sends
`Access-Control-Allow-Origin: *` for `GET` and `HEAD`.

**A collection answers `{ data: [...] }`**, never a bare array, so a field
can be added beside it. A collection that can be long is paged with a cursor:
`limit` says how many, `nextCursor` in the answer is the next request's
`cursor`, and null ends it. A client treats the cursor as opaque. A list's
changes are the exception: `/changes` answers whole, since a client applies
every change or none.

**A filter that matches nothing answers an empty collection**, not 404; 404
is for a list that does not exist.

**A species is addressed by its Avibase ID** (`/v1/species/{avibaseId}`) and
answers from the newest list that has it, with its name in every list. An ID
the official list no longer has keeps answering, with `isCurrent: false`, so
a link to a species never breaks when a list is published.

**Fields say which name they hold**: `norwegianName`, `scientificName`,
`englishName`, never a bare `name`.

**Paths are English**, plural nouns, with the major version first:
`/v1/name-lists/{listId}/species`. This is the API's exception to
`birdlifenorge/web`'s rule that URL segments are Norwegian; the data stays
Norwegian.

**Errors are Problem Details** (RFC 9457) through `problem()`, with the status
code their meaning calls for. Unknown paths, invalid requests and uncaught
errors already answer that way from `src/app.ts`.

## Code

| Path                       | Holds                                                                  |
| -------------------------- | ---------------------------------------------------------------------- |
| `src/app.ts`               | `createApp(db)`: every route, the document, the reference page, errors |
| `src/index.ts`             | The default export Vercel serves, on the database `DATABASE_URL` names |
| `src/cache.ts`             | The `Cache-Control` values the routes answer with                      |
| `src/name-lists/`          | The queries the name list routes read with                             |
| `src/species/`             | The queries the species routes read with                               |
| `scripts/serve.ts`         | The local server for `pnpm dev`, on a Postgres in memory               |
| `scripts/memory-db.ts`     | That Postgres, with the migrations applied                             |
| `src/openapi.ts`           | The document's info, servers and tags                                  |
| `src/guide.ts`             | The guide at the top of the reference page, as Markdown                |
| `src/problem.ts`           | The `Problem` schema and `problem()`                                   |
| `src/routes/`              | One module per resource, each adding its routes to the app             |
| `src/db/schema.ts`         | The tables, as Drizzle schema                                          |
| `src/db/client.ts`         | The client type and the column casing every client uses                |
| `migrations/`              | SQL from `db:generate`; triggers in a custom migration                 |
| `scripts/import*.ts`       | Imports the committee tool's name list files                           |
| `scripts/write-openapi.ts` | Writes the document to a file for Spectral and the contract check      |
| `test/`                    | Vitest, calling the app with `app.request`                             |

## The database

The name lists live in a Neon project of their own in BirdLife Norge's
organisation (ADR 0020 rule 7); `DATABASE_URL` names it, in `.env.local`
locally and in Vercel for the deployment. The tables are Drizzle schema in
`src/db/schema.ts`. A migration comes from `db:generate`; what the schema
cannot express, such as a trigger, is a custom migration from
`drizzle-kit generate --custom`. A person applies them with `db:migrate`.

**The database is live.** `db:migrate` and `db:import` write to it; run them
only when the person you work with agrees to that write. The import reads
the committee tool's files in `birdlifenorge/web` (`apps/tools/data/`):
AviList releases, the NNKF lists with a semantic version, and NNKF's lists
from before AviList. A published list never changes, so the import skips a
list the database has and never overwrites it.

**What the model holds to:**

- **A list is `versioned` or `earlier`.** A versioned list has a semantic
  version, stored as three numbers so versions sort, and an AviList release.
  An earlier list has an id such as `ioc-14.2` and a label; it has no
  version. A check constraint keeps the two apart.
- **A list's rows are what NNKF published.** Triggers
  (`migrations/0001_immutable_lists.sql`) refuse an update, a delete and a
  truncate on `name_lists`, `name_list_species` and `name_list_taxa`; a
  correction is a new version. An upsert on them is refused too.
- **An earlier list's links to Avibase IDs are ours, not NNKF's.** They live
  in `earlier_species_links` with how each was made, and can be corrected.
- **A species is in a list once**: unique on list and Avibase ID.
- **A list is read from its own rows.** Every species row carries its place
  in the list (`sequence`, from 1), its order and family, and AviList's
  English name where the list has an AviList release; orders and families
  carry their place and a family its order. A versioned list takes these from
  its AviList release at import, an earlier list from its own file. A read
  never joins the AviList tables, and listing a whole list, a family or an
  order in sequence is one index range.
- **What changed in a list is worked out, never stored.** `/changes` compares
  a versioned list with the versioned list just below it: species on Avibase
  ID, orders and families on scientific name. `changelog` on a list is the
  committee's own sentence and nothing reads it for the comparison.

Tests and `pnpm dev` run on PGlite, a Postgres in memory, with the same
migrations: no server and no credentials. `pnpm dev` takes the committee
tool's data folder and imports its lists at every start.

## Rules

- **No environment defaults in code.** A missing variable fails visibly; a
  fallback makes a deployment talk to the wrong place.
- **Never print, copy or commit `.env*` files.**
- **The Vercel project sets `ENABLE_EXPERIMENTAL_COREPACK=1`**, so Vercel runs
  the pnpm `packageManager` names instead of picking one from the lockfile.
- **Comments state the why only**, with no hedging and no history. JSDoc on
  exported symbols. English is British in docs and comments.
- **Keep costs down.** BirdLife Norge is a non-profit: prefer what costs
  nothing at low traffic, and keep the code free of any one host.
- **Commits** follow Conventional Commits, `<type>(<scope>): <subject>`, as in
  `birdlifenorge/web`. The person who commits owns the change; an agent does
  one step, runs the checks, and stops for review.
