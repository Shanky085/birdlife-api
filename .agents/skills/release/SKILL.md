---
name: release
description: 'Release a version of the API: move the changelog entries, set the version, deploy, check the deployment and tag it. Use when asked to release, deploy or tag the API.'
---

# Release a version

The steps and their reasons are in
[`docs/releasing.md`](../../../docs/releasing.md). Follow them in order.

- **Deploying, pushing a tag and publishing a release reach other people.**
  Ask the person you work with before each, and name what goes out.
- **Deploy what is on `main`**, from a clean checkout, never from a working
  tree with other changes in it.
- **A release does not publish a name list.** Importing a list is its own
  step with its own agreement: [`docs/database.md`](../../../docs/database.md).
- After the deploy, call `/v1/health`, the reference page and every path the
  version changed, and report what each answered.
