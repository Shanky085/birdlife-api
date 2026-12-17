---
name: add-endpoint
description: 'Add or change a path, parameter or field of the API so it meets the contract rules: route, query, test, guide, changelog. Use when asked to add an endpoint, a filter, a field, or to change what a path answers.'
---

# Add or change a path

The rules are in [`docs/api-design.md`](../../../docs/api-design.md). Read it
first; this is the order of work.

1. **Find the nearest existing path** in `src/routes/` and its query in
   `src/name-lists/` or `src/species/`. Reuse its parameters, its errors and
   its helpers (`name-list-path.ts`) before writing new ones.
2. **Write the route with `createRoute`**: `operationId`, `summary`,
   `description`, a tag, a `description` and an `example` on every parameter
   and scalar property, and every error it can return as `Problem`.
3. **Write the query** beside the others, on the indexes in
   `src/db/schema.ts`. A read of a list never joins the AviList tables.
4. **Choose the `Cache-Control`** from `src/cache.ts`: one published list, or
   an answer that changes when a list is published.
5. **Add it to `createApp`** in `src/app.ts` and to the operation list in
   `test/app.test.ts`.
6. **Test it through the app** (`app.request`) on `memoryDb()` with the
   fixtures: the answer, `current`'s redirect, 404 for an unknown list, 400
   for a bad parameter.
7. **Try it on real lists** when you have the list files:
   `pnpm dev <list files>` (`docs/database.md`).
8. **Write it down**: a section in `src/guide.ts` when a newcomer needs it,
   with the API's own answer as the example; a `feat` or `fix` subject
   in the client's words, which becomes the changelog entry; the rule in `docs/` if it sets a new one.
9. **Run every check** in `CONTRIBUTING.md`, then stop for review.

A change that removes or renames something a client reads is breaking:
[`docs/releasing.md`](../../../docs/releasing.md) says how it is marked.
