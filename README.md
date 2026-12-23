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

## Contributors

Everyone who has made the API better, with code, docs, reports or ideas
([emoji key](https://allcontributors.org/docs/en/emoji-key)):

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ninnivictoria"><img src="https://avatars.githubusercontent.com/u/25737281?v=4&size=80" width="80px" height="80px" alt="ninnivictoria"/><br /><sub><b>ninnivictoria</b></sub></a><br /><a href="https://github.com/birdlifenorge/api/commits?author=ninnivictoria" title="Code">💻</a> <a href="https://github.com/birdlifenorge/api/commits?author=ninnivictoria" title="Documentation">📖</a> <a href="#infra-ninnivictoria" title="Infrastructure (Hosting, Build-Tools, etc)">🚇</a> <a href="#maintenance-ninnivictoria" title="Maintenance">🚧</a> <a href="#projectManagement-ninnivictoria" title="Project Management">📆</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Song-d-s"><img src="https://avatars.githubusercontent.com/u/110221789?v=4&size=80" width="80px" height="80px" alt="Dansaem Song"/><br /><sub><b>Dansaem Song</b></sub></a><br /><a href="https://github.com/birdlifenorge/api/commits?author=Song-d-s" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/akshaytheflash"><img src="https://avatars.githubusercontent.com/u/218779263?v=4&size=80" width="80px" height="80px" alt="Akshay Rajhans"/><br /><sub><b>Akshay Rajhans</b></sub></a><br /><a href="https://github.com/birdlifenorge/api/commits?author=akshaytheflash" title="Documentation">📖</a></td>
    </tr>
  </tbody>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

The Norwegian names are the work of Norsk navnekomité for fugl (NNKF), and
the taxonomy is AviList's ([`TERMS.md`](TERMS.md)).

## Licences and terms

The code is under the [MIT licence](LICENSE). NNKF's Norwegian names are
CC0; the AviList taxonomy they come with is CC BY 4.0. How to use the API and
its data: [`TERMS.md`](TERMS.md).

## Security

Report a vulnerability as [`SECURITY.md`](SECURITY.md) says, not in a public
issue.
