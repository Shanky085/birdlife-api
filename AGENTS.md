# BirdLife Norge API — Agent Guide

The API for `api.birdlife.no`: open data about Norway's birds from BirdLife
Norge, starting with the Norwegian names that Norsk navnekomité for fugl
(NNKF) gives the world's birds.

**The documentation is written for people and holds every rule.** Start at
[`docs/README.md`](docs/README.md), and read the page that covers what you
change. [`CONTRIBUTING.md`](CONTRIBUTING.md) has the commands and the checks.

What applies to an agent on top of that:

- **The database is live.** `pnpm db:migrate` and `pnpm db:import` write to
  it. Run them only when the person you work with agrees to that specific
  write. A published list can never be changed or removed.
- **Never print, copy or commit `.env*` files.**
- **The repository is public.** Nothing private goes into code, docs, commit
  messages or issues: no credentials, hostnames, project ids or names of
  people.
- **Rules live in the documentation, not here.** A new rule goes into the
  page that covers it, in the same change as the code.
- **One step at a time.** Do one step, run the checks, and stop for review.
  The person who commits owns the change.

## Skills

| Skill           | Use it to                                              |
| --------------- | ------------------------------------------------------ |
| `/add-endpoint` | Add or change a path, a parameter or a field           |
| `/review`       | Review a diff against the rules before it is committed |
| `/release`      | Release, deploy and tag a version of the API           |

A skill is `.agents/skills/<name>/SKILL.md`, with a symlink in
`.claude/skills/` so Claude Code finds it. Commit both.
