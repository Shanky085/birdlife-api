# Contributing

The API is open: its code, its documentation and the names it serves. Reports,
requests and fixes from the people who use it are welcome. Write in English or
Norwegian.

## Report a problem or ask for something

Open an [issue](https://github.com/birdlifenorge/api/issues/new/choose) and
pick the form that fits:

- **Something is wrong in the API**: an answer that is not what the
  documentation says, an error, an unclear page in the reference.
- **Something is wrong in the data**: a misspelt name, a species linked to the
  wrong Avibase ID, a species missing from a list.
- **Something is missing**: a path, a field or a format you need.

A published name list never changes. A correction of a name is NNKF's to
decide, and it comes as a new version of the list; BirdLife Norge passes a
report about a name on to the committee.

**A vulnerability is not reported in an issue.** Follow
[`SECURITY.md`](SECURITY.md).

## Send a fix

A small fix, such as a typo, a wrong example or a failing case with its test,
can come straight as a pull request. For anything that changes what the API
answers, open an issue first: the contract is a promise to every client, and
a change to it is agreed before it is written.

```bash
pnpm install
pnpm dev        # http://localhost:8787, on a database in memory
```

No account and no credentials are needed.

### The pull request

- **Its title is the commit.** A pull request is merged as one commit, with
  its title as the subject, and a `feat` or a `fix` becomes a line in the
  changelog. So the title follows Conventional Commits and is written for
  someone who uses the API: `feat(name-list): filter a list's species by
order`. A check on the pull request says when it does not.
- **The description** says what changes and why, and how you checked it.
  The template asks for it.
- **CI runs** once a maintainer has approved it for a first-time
  contributor.

### How contributors are credited

- **In the release.** The changelog line of your change thanks you by your
  GitHub name.
- **In the README.** Everyone who contributes, with code, docs, a report
  that led to a fix, or an idea that was built, is in the contributors list.
  When your first pull request is merged, the
  [all-contributors bot](https://allcontributors.org/) adds you. For a
  report or an idea, a maintainer asks it to; anyone can, with a comment on
  the issue: `@all-contributors please add @name for bug` (or `ideas`). Say
  so if you are missed.

## Checks

CI runs these on every pull request and on `main`, and they pass before a
change is merged:

```bash
pnpm test             # Vitest
pnpm check-types      # tsc
pnpm lint             # ESLint, without fixing
pnpm format:check     # Prettier; pnpm format writes
pnpm openapi          # writes openapi.json from the routes
pnpm openapi:lint     # Spectral over openapi.json
```

CI also compares the OpenAPI document a pull request builds with the one
`main` builds, and fails on a breaking change. A change to what the API
answers therefore comes as a pull request, from maintainers too. While the
API is in alpha a deliberate break is merged with that check failing
([`docs/api-design.md`](docs/api-design.md)); nothing else is.

## How the API is built

[`docs/`](docs/README.md) holds the rules and where the code is: the API's
design, the database, and how a version is released. Read the page that
covers what you change; a new rule goes into that page in the same change as
the code.

## Conventions

- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org/):
  `<type>(<scope>): <subject>`.
- **A change a client can see** gets its entry in
  [`CHANGELOG.md`](CHANGELOG.md), as [`docs/releasing.md`](docs/releasing.md)
  says.
- **Comments state the why only**, with no hedging and no history. JSDoc on
  exported symbols. English is British in docs and comments.
- **No environment defaults in code.** A missing variable fails visibly; a
  fallback makes a deployment talk to the wrong place.
- **Keep costs down.** BirdLife Norge is a non-profit: prefer what costs
  nothing at low traffic. Only `src/index.ts` knows which host runs the API.

Code you contribute is published under the repository's
[MIT licence](LICENSE).
