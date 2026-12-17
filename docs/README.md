# Documentation

For those who change the API. Those who use it read the reference page at the
API's root, which is generated from the code.

| Page                                       | Holds                                                           |
| ------------------------------------------ | --------------------------------------------------------------- |
| [`api-design.md`](api-design.md)           | The contract and the rules every path follows                   |
| [`database.md`](database.md)               | The tables, migrations, and how a name list is published        |
| [`releasing.md`](releasing.md)             | Versions, the changelog, and how the API is deployed            |
| [`hosting.md`](hosting.md)                 | Where it runs, what is tied to a host, and what moving it takes |
| [`../CONTRIBUTING.md`](../CONTRIBUTING.md) | Reporting, sending a fix, running it locally, the checks        |
| [`../CHANGELOG.md`](../CHANGELOG.md)       | What each version of the API changed                            |
| [`../ROADMAP.md`](../ROADMAP.md)           | What is planned, without dates                                  |

A page states what is, with no history. A rule lives in one page; the others
link to it.

## Where the code is

| Path                       | Holds                                                                 |
| -------------------------- | --------------------------------------------------------------------- |
| `src/app.ts`               | `createApp`: every route, the document, the reference page, errors    |
| `src/index.ts`             | The default export Vercel serves, on the databases its variables name |
| `src/cache.ts`             | The `Cache-Control` values the routes answer with                     |
| `src/name-lists/`          | The name list queries, what changed in a list, and publishing one     |
| `src/species/`             | The queries the species routes read with                              |
| `scripts/serve.ts`         | The local server for `pnpm dev`, on a Postgres in memory              |
| `scripts/memory-db.ts`     | That Postgres, with the migrations applied                            |
| `src/openapi.ts`           | The document's info, servers and tags                                 |
| `src/guide.ts`             | The guide at the top of the reference page, as Markdown               |
| `src/problem.ts`           | The `Problem` schema and `problem()`                                  |
| `src/routes/`              | One module per resource, each adding its routes to the app            |
| `src/db/schema.ts`         | The tables, as Drizzle schema                                         |
| `src/db/client.ts`         | The client type and the column casing every client uses               |
| `migrations/`              | SQL from `db:generate`; triggers in a custom migration                |
| `scripts/import*.ts`       | Imports name list files                                               |
| `scripts/write-openapi.ts` | Writes the document to a file for Spectral and the contract check     |
| `test/`                    | Vitest, calling the app with `app.request`                            |
