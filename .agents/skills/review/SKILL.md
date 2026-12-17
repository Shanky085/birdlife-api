---
name: review
description: "Review a diff against this repository's rules: the contract, the database model, comments, docs, scope and what a public repository may hold. Runs the checks and proposes a commit message. Use when asked to review changes or staged work, or before a commit."
---

# Review a diff

Review the staged diff (`git diff --cached`), or the diff named. Change no
file, write to no database, and never open a `.env*` file.

## Read first

- `docs/api-design.md` when the diff touches `src/routes/`, `src/openapi.ts`,
  `src/problem.ts`, `src/cache.ts` or `src/guide.ts`.
- `docs/database.md` when it touches `src/db/`, `migrations/` or `scripts/`.
- `docs/releasing.md` when it changes what a client can see.

## Look for

1. **Correctness**: a wrong answer, a query that misses a null or a tie in
   its order, a path that answers differently from what its description says.
2. **The contract**: every rule in `docs/api-design.md`; a breaking change
   that is not marked; a client-visible change whose subject is not a `feat` or a `fix`
   in the client's words.
3. **The database**: anything that could change a published list; a query
   that does not use an index on a whole list.
4. **Untrue text**: a description, guide example or doc the code no longer
   matches. Docs change in the same change as the code.
5. **Public repository**: credentials, hostnames, project ids, names of
   people, or text that only makes sense inside BirdLife Norge.
6. **Scope**: code for a need nobody has today; a second implementation of
   something the repository has.
7. **Comments**: the why only, no history, no hedging; JSDoc on exports.

## Run

`pnpm format:check`, `pnpm lint`, `pnpm check-types`, `pnpm test`,
`pnpm openapi` and `pnpm openapi:lint`.

## Report

Findings that need fixing, most severe first, each with `file:line` and the
request or data that makes it fail. Then what was checked and found correct,
what was not checked, and a Conventional Commit message with a scope the log
already uses.
