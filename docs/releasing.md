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

[`CHANGELOG.md`](../CHANGELOG.md) is written by the release, from the
subjects of the changes since the release before. A change reaches `main` as
one commit, whose subject follows
[Conventional Commits](https://www.conventionalcommits.org/):

| Subject starts with | In the changelog under | Moves the version   |
| ------------------- | ---------------------- | ------------------- |
| `feat`              | Added                  | Minor               |
| `fix`               | Fixed                  | Patch               |
| `perf`              | Changed                | Patch               |
| `feat!`, `fix!`     | Breaking changes       | Minor below `1.0.0` |
| anything else       | Not in it              | Nothing             |

So the subject of a `feat` or a `fix` is written for a client: the path and
what it answers, not how it is built. A change no client can see is not a
`feat`. A change to an internal path says so in its subject:
`feat(name-list): internal: …`.

## A release

Nobody releases from their own machine.

1. **A change comes as a pull request.** CI runs the checks and compares the
   contract with `main`'s. It is merged as one commit, with the pull
   request's title as the subject.
2. **The release pull request collects it.** On every merge to `main`,
   [release-please](https://github.com/googleapis/release-please) updates an
   open pull request that holds the next version: the changelog entries, and
   the version in `package.json` and `src/openapi.ts`. Nothing is deployed.
3. **Before merging it,** read its changelog lines: make each true and in
   a client's words, mark an internal path with **internal**, take out a line
   no client can see, and add "thanks @name" to a line an outside contributor
   made. The contributors list is kept by a bot
   ([`CONTRIBUTING.md`](../CONTRIBUTING.md)); check that whoever reported or
   suggested what this version delivers is in it. Edit its description the same way: it becomes the release notes.
   Take what the version delivers out of
   [`ROADMAP.md`](../ROADMAP.md) in a pull request of its own, and check that
   the rest of the roadmap is still the plan.
4. **Merging the release pull request releases.** release-please tags the
   commit `vx.y.z` and publishes the GitHub release, which tells those who
   watch the repository.
5. **The release deploys.** The same workflow
   (`.github/workflows/release.yml`) deploys the tagged commit to production,
   then asks the deployed API for its health and its version. If either is
   wrong it puts the deployment before it back and fails.

Publishing a name list is not a release of the API
([`database.md`](database.md)).

## The deployment

Where the API runs and the variables a deployment needs:
[`hosting.md`](hosting.md).
