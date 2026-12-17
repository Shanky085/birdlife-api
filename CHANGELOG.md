# Changelog

What changes for a client of the API: its paths, parameters, answers and
headers. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and a version here is the version of the OpenAPI document
(`/v1/openapi.json`, `info.version`).

The API is in alpha below `1.0.0`: a version can break a client, and an entry
that does starts with **Breaking:** and says what the client has to change. From `1.0.0`, `/v1` only grows.

This is the changelog of the API. What changed in a name list is in the API
itself: `changelog` on a list, and `GET /v1/name-lists/{listId}/changes`.

## [Unreleased]

### Added

- **Internal:** `POST /v1/name-lists` publishes a new version of the name
  list, with `dryRun=true` to see what it would
  change. Nothing changes for clients of the open data.

## [0.2.0] - 2026-12-17

### Added

- `GET /v1/name-lists/{listId}/changes`: every order, family and species that
  differs between a list and the list with the version before it.

## [0.1.0] - 2026-12-17

### Added

- `GET /v1/health`.
- `GET /v1/name-lists` and `GET /v1/name-lists/{listId}`: the lists NNKF has
  published, with `current` for the official one.
- `GET /v1/name-lists/{listId}/species`, with `family`, `order` and paging.
- `GET /v1/name-lists/{listId}/orders` and
  `GET /v1/name-lists/{listId}/families`, with `order`.
- `GET /v1/species/{avibaseId}`: a species with its name in every list.
- The reference page at the root and the OpenAPI 3.1 document at
  `/v1/openapi.json`.

[Unreleased]: https://github.com/birdlifenorge/api/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/birdlifenorge/api/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/birdlifenorge/api/releases/tag/v0.1.0
