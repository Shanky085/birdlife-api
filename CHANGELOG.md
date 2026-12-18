# Changelog

What changes for a client of the API: its paths, parameters, answers and
headers. A version here is the version of the OpenAPI document
(`/v1/openapi.json`, `info.version`). Each entry is the subject of the change
that made it, and a release writes them here
([`docs/releasing.md`](docs/releasing.md)).

The API is in alpha below `1.0.0`: a version can break a client, and says so
under **Breaking changes**. From `1.0.0`, `/v1` only grows. An entry that
starts with **internal** is about a path for BirdLife Norge's own tools.

This is the changelog of the API. What changed in a name list is in the API
itself: `changelog` on a list, and `GET /v1/name-lists/{listId}/changes`.

## [0.4.0](https://github.com/birdlifenorge/api/compare/v0.3.0...v0.4.0) (2026-12-18)


### Added

* **name-list:** download a whole name list as CSV or JSON ([#10](https://github.com/birdlifenorge/api/issues/10)) ([f042b11](https://github.com/birdlifenorge/api/commit/f042b115f29f7adb764cab7d8a3cb15da7c16763))
* **name-list:** find a species in a list by its scientific name ([#11](https://github.com/birdlifenorge/api/issues/11)) ([0896454](https://github.com/birdlifenorge/api/commit/089645478bc2cf9a210b0a9ef1742bead79a4920))

## [0.3.0](https://github.com/birdlifenorge/api/compare/v0.2.0...v0.3.0) (2026-12-17)


### Added

* **name-list:** publish a name list through POST /v1/name-lists ([203a51e](https://github.com/birdlifenorge/api/commit/203a51e36166418d933629ee3588e6d91cce86b4))
* **name-list:** refuse a row added to a published list ([d5bd6dc](https://github.com/birdlifenorge/api/commit/d5bd6dcd5853c218da8ae859c4ea4e7078af5da4))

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

[0.2.0]: https://github.com/birdlifenorge/api/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/birdlifenorge/api/releases/tag/v0.1.0
