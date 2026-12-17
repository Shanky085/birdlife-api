# BirdLife Norge API — Agent Guide

`api.birdlife.no`: BirdLife Norge's backend. It owns BirdLife Norge's data and
identity, and the websites and tools are its clients. Why and how it is built
is decided in ADR 0020, and the name lists, its first data, in ADR 0021. Both
live in `birdlifenorge/web`, BirdLife Norge's private repository for the
website, with the rest of its decisions; the rules they set for this
repository are restated here.

```bash
pnpm dev              # http://localhost:8787, reference page at /
pnpm test             # Vitest
pnpm check-types      # tsc
pnpm lint             # ESLint, without fixing
pnpm format           # Prettier
pnpm openapi          # writes openapi.json from the routes
pnpm openapi:lint     # Spectral over openapi.json
```

## The contract

**The OpenAPI document is generated from the routes and is the contract.**
Every route is a `createRoute` from `@hono/zod-openapi`, with its parameters,
responses and errors as Zod schemas; the same schemas validate the requests.
The document answers at `/v1/openapi.json` and the reference page at `/`.
Nothing about the API is documented by hand.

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

**From `1.0.0`, `/v1` never breaks.** CI compares the document a pull request builds with the
one `main` builds, and fails on a breaking change. A change that has to break a
client is a new major version beside `/v1`.
Within a major version the contract only grows: a new path, optional parameter
or field is not breaking. A retired major version answers with `Deprecation`
and `Sunset` headers for at least 12 months before it stops, and a published
name list is never retired (ADR 0020 rule 4 in `birdlifenorge/web`).

**Paths are English**, plural nouns, with the major version first:
`/v1/name-lists/{version}/species/{avibaseId}`. This is the API's exception to
`birdlifenorge/web`'s rule that URL segments are Norwegian; the data stays
Norwegian.

**Errors are Problem Details** (RFC 9457) through `problem()`, with the status
code their meaning calls for. Unknown paths, invalid requests and uncaught
errors already answer that way from `src/app.ts`.

## Code

| Path                       | Holds                                                             |
| -------------------------- | ----------------------------------------------------------------- |
| `src/app.ts`               | The app: every route, the document, the reference page, errors    |
| `src/index.ts`             | The default export Vercel serves                                  |
| `src/serve.ts`             | The local server for `pnpm dev`                                   |
| `src/openapi.ts`           | The document's info, servers and tags                             |
| `src/problem.ts`           | The `Problem` schema and `problem()`                              |
| `src/routes/`              | One module per resource, each adding its routes to the app        |
| `scripts/write-openapi.ts` | Writes the document to a file for Spectral and the contract check |
| `test/`                    | Vitest, calling the app with `app.request`                        |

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
