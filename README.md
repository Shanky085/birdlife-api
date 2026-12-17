# BirdLife Norge API

[![CI](https://github.com/birdlifenorge/api/actions/workflows/ci.yml/badge.svg)](https://github.com/birdlifenorge/api/actions/workflows/ci.yml)
[![Status: alpha](https://img.shields.io/badge/status-alpha-orange)](#status)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue)](LICENSE)

The API for `api.birdlife.no`: open data about Norway's birds from BirdLife
Norge, starting with the Norwegian names that Norsk navnekomité for fugl
(NNKF) gives the world's birds.

## Use it

The reference page, with a guide to the first requests, is at
[api.birdlife.no](https://api.birdlife.no). Reading needs no key:

```bash
curl https://api.birdlife.no/v1/species/avibase-B86C504C
```

```json
{
  "avibaseId": "avibase-B86C504C",
  "listId": "1.0.0",
  "scientificName": "Cygnus buccinator",
  "norwegianName": "trompetsvane",
  "englishName": "Trumpeter Swan"
}
```

The answer is shortened here; it also has the species' order and family and
its name in every list NNKF has published.

## Status

**Alpha.** The API is being built. Its paths and answers
change without notice until the OpenAPI document's version reaches `1.0.0`;
from then on `/v1` does not break.

| Stage  | Document version | What holds                                          |
| ------ | ---------------- | --------------------------------------------------- |
| Alpha  | below `1.0.0`    | Nothing: a path can change or go                    |
| Stable | from `1.0.0`     | `/v1` never breaks; a year's notice before one ends |

What changed between versions of the API is in [`CHANGELOG.md`](CHANGELOG.md),
and what is planned in [`ROADMAP.md`](ROADMAP.md).

A name list has its own version, which is not the API's: NNKF's list `1.0.0`
is a list, and the names in a published list never change.

## Develop

Node 24 and pnpm, the version `packageManager` names (Corepack picks it
locally).

```bash
pnpm install
pnpm dev        # http://localhost:8787, on a database in memory
```

`pnpm dev` needs no account and no credentials. The reference page answers at
the root and the OpenAPI 3.1 document at `/v1/openapi.json`; both are
generated from the code.

To report a problem, ask for something that is missing or send a fix, and for
the checks and where the code is: [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Licences and terms

The code is under the [MIT licence](LICENSE). NNKF's Norwegian names are
CC0; the AviList taxonomy they come with is CC BY 4.0. How to use the API and
its data: [`TERMS.md`](TERMS.md).

## Security

Report a vulnerability as [`SECURITY.md`](SECURITY.md) says, not in a public
issue.
