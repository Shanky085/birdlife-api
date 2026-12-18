# API design

The rules every path of the API follows, and what a client can rely on. The
reference page at the API's root documents each path; this page is for those
who change the API.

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

**A change to the contract reaches the changelog through its commit subject.**
[`releasing.md`](releasing.md) says how, and how the version moves.

**From `1.0.0`, `/v1` never breaks.** CI compares the document a pull request builds with the
one `main` builds, and fails on a breaking change. A change that has to break a
client is a new major version beside `/v1`.
Within a major version the contract only grows: a new path, optional parameter
or field is not breaking. A retired major version answers with `Deprecation`
and `Sunset` headers for at least 12 months before it stops, and a published
name list is never retired.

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
`cursor`, and null ends it. A client treats the cursor as opaque. Two answers are the exception and come whole: a list's `/changes`, since a
client applies every change or none, and `/download`, which is the whole list
as one file.

**A filter that matches nothing answers an empty collection**, not 404; 404
is for a list that does not exist.

**A species is addressed by its Avibase ID** (`/v1/species/{avibaseId}`) and
answers from the newest list that has it, with its name in every list. An ID
the official list no longer has keeps answering, with `isCurrent: false`, so
a link to a species never breaks when a list is published.

**A path for BirdLife Norge's own tools is marked internal.** It has the tag
`Internal`, takes a secret that is not given out, and is outside the promise
that `/v1` never breaks: it changes in step with the tool that calls it. It
is in the reference and the changelog like every other path, so nothing the
API does is hidden; the mark says who it is for.

**One path writes: `POST /v1/name-lists` publishes a name list.** It is for
BirdLife Norge's publishing of NNKF's lists, and takes a secret as a bearer
token; the secret
is checked before the body is read, and without it the answer is 401. The
list is checked against its AviList release and written in one transaction,
or not at all: 409 for a version that is published, 422 for a list that
cannot be published as it is. `dryRun=true` does the same and writes
nothing, and one list is published at a time. No answer of this path is
cached. Every other path only reads.

**Fields say which name they hold**: `norwegianName`, `scientificName`,
`englishName`, never a bare `name`.

**Paths are English**, plural nouns, with the major version first:
`/v1/name-lists/{listId}/species`. BirdLife Norge's websites have Norwegian
addresses; the API does not, and its data stays Norwegian.

**Errors are Problem Details** (RFC 9457) through `problem()`, with the status
code their meaning calls for. Unknown paths, invalid requests and uncaught
errors already answer that way from `src/app.ts`.
