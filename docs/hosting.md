# Hosting

Where the API runs, what in the code is tied to that, and what moving it
takes.

## Where it runs

| Part         | Runs on                                     | Where     |
| ------------ | ------------------------------------------- | --------- |
| The API      | Vercel, as one function behind Vercel's CDN | Frankfurt |
| The database | Neon, a managed PostgreSQL                  | Frankfurt |

Both cost little or nothing at the API's traffic, need no server to look
after, and keep the data in the EU. BirdLife Norge is a non-profit with a
small team; a host that has to be patched and watched is a cost of its own.

Most answers never reach the function. An answer says in its `Cache-Control`
header how long it holds ([`api-design.md`](api-design.md)), and the CDN
serves it from its cache until then. The database sleeps when nothing asks
it, so the first uncached request after a quiet spell takes a few seconds.

Vercel caps a function's response body at 4.5 MB. The largest answer the
API gives is a whole name list as CSV, at about 3.3 MB today, and it grows
with every species or column added.

## How much one client can ask

A Vercel Firewall rule on the project limits `GET` and `HEAD` on `/v1/` to
120 requests per 60 seconds per IP address, in a fixed window. Publishing is
not counted. Over the limit Vercel answers 429 in plain text, without
`Retry-After`, and the request never reaches the function. Vercel counts per
region, so a client spread over several regions gets somewhat more.

The limit keeps one client from using up the month's function calls and
database time for everyone. For bulk use, download a whole list in one
request as CSV or JSON through `/v1/name-lists/{listId}/download`. The rule
lives in the project's Firewall settings, not in the code, and the guide
states the number.

## What the deployment needs

| Variable                       | Holds                                                                   |
| ------------------------------ | ----------------------------------------------------------------------- |
| `DATABASE_URL`                 | The database, as a role that can only read                              |
| `PUBLISH_DATABASE_URL`         | The database, as the role that publishes ([`database.md`](database.md)) |
| `PUBLISH_TOKEN`                | The secret a publisher sends                                            |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1`, so Vercel runs the pnpm `packageManager` names                     |

A deployment without the first three does not start: a missing value fails
where it is seen, and no code falls back to another.

## What is tied to a host

The API is written to move. What knows where it runs:

| File                           | Tied to | How                                                  |
| ------------------------------ | ------- | ---------------------------------------------------- |
| `src/index.ts`                 | Vercel  | The entry Vercel serves, found by its `hono` import  |
| `src/index.ts`                 | Neon    | Connects with Neon's driver, over HTTP and WebSocket |
| `scripts/import-name-lists.ts` | Neon    | Connects with the same driver                        |

Everything else is Hono, which runs on Node and on the other serverless
hosts, and Drizzle over standard PostgreSQL. The tests and `pnpm dev` run on
neither host.

## Moving it

**The API to another host:** write that host's entry in place of
`src/index.ts`, around the same `createApp`, set the variables there, and
point `api.birdlife.no` at it, and set up the limit on requests there. No
path, answer or header changes for a client. Check what the new host caches: the `Cache-Control` headers are
standard, but the hour-and-a-day split between browsers and shared caches
relies on the CDN honouring `s-maxage`.

**The database to another PostgreSQL:** apply the migrations with
`pnpm db:migrate`, copy the rows with `pg_dump` and `pg_restore`, create the
two roles, and swap Neon's driver for the one that fits the new database in
the two files above. The triggers that close a published list are in the
migrations and move with them.
