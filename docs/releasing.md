# Releasing

How a change to the API reaches its clients: the version, the changelog, the
deployment and the tag.

## The version

The API's version is the version of the OpenAPI document
(`OPENAPI_CONFIG.info.version` in `src/openapi.ts`). It is apart from a name
list's version.

- **Minor** goes up for a change a client can see: a new path, parameter or
  field.
- **Patch** goes up for a correction of the document's text.
- **Below `1.0.0` the API is in alpha** and a minor version can break a
  client. From `1.0.0` a breaking change is a new major version beside `/v1`
  ([`api-design.md`](api-design.md)).
- A change no client can see has no version and no entry.

## The changelog

[`CHANGELOG.md`](../CHANGELOG.md) follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). A change a client
can see is written under `[Unreleased]` in the same change as the code, in
the client's words: the path and what it answers, not how it is built.

An entry that can break a client starts with **Breaking:** and says what the
client has to change.

An entry about an internal path starts with **Internal:**.

## A release

1. Move the entries under `[Unreleased]` to a new heading,
   `## [x.y.z] - YYYY-MM-DD`, set the same version in `src/openapi.ts`, and
   add the version's link at the bottom of the changelog.
2. Merge to `main` with every check passing.
3. Deploy `main` to production from a clean checkout: `vercel deploy --prod`
   in a checkout linked to the Vercel project.
4. Check the deployment: `/v1/health`, the reference page, and the paths the
   version changed.
5. Take what the version delivered out of [`ROADMAP.md`](../ROADMAP.md), and
   check that the rest of it is still the plan.
6. Tag the deployed commit `vx.y.z`, push the tag, and publish a GitHub
   release with the version's changelog entries, so those who watch the
   repository are told.

## The deployment

The API runs on Vercel as one function. It reads the database `DATABASE_URL`
names, as a role that can only read; `PUBLISH_DATABASE_URL` and
`PUBLISH_TOKEN` are for publishing a name list
([`database.md`](database.md)). A deployment without all three does not
start. The Vercel project sets `ENABLE_EXPERIMENTAL_COREPACK=1`, so Vercel
runs the pnpm `packageManager` names instead of picking one from the
lockfile. Vercel finds the app through the `hono` import in `src/index.ts`.
