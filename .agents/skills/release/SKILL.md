---
name: release
description: 'Release a version of the API: check the release pull request, the roadmap and the deployment that follows. Use when asked to release, deploy or tag the API.'
---

# Release a version

The routine and its reasons are in
[`docs/releasing.md`](../../../docs/releasing.md). A release is the merge of
release-please's pull request; nobody deploys or tags by hand.

- **Read the release pull request** before it is merged: the version, and
  that every entry is true and in a client's words. A wrong entry is fixed by
  editing the pull request's changelog, not by a new commit subject. A line
  an outside contributor made thanks them by their GitHub name. The
  all-contributors bot adds pull request authors to the README; someone who
  reported or suggested what the version delivers is added with a comment on
  their issue: `@all-contributors please add @name for bug` (or `ideas`).
- **Check `ROADMAP.md`** against what the version delivers.
- **Merging releases and deploys to production.** That reaches other people:
  the person you work with merges it, not you.
- **After the merge, watch the `Release` workflow** and report what the
  deployed API answered. If it failed, say what it put back.
- **A release does not publish a name list.** That is its own step with its
  own agreement: [`docs/database.md`](../../../docs/database.md).
