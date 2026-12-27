# npm delivery

Publish the engine and the initializer at one shared version. Read "npm packages"
in `RELEASE.md` first. Publishing happens only in `.github/workflows/npm-release.yml`
through npm trusted publishing: never run `npm publish` locally, add an npm token,
push a tag by hand or bypass a protection rule.

Explicit npm invocation authorizes these operations within the current session limits.
`--dry-run` stops after the workflow's dry run. `--confirm` asks once before the
real run. Merging to `main` also deploys the documentation site.

## 1. Decide whether to release

Compare `packages/diagram-gen` and `packages/create-zudo-diagram-gen` with the last
`npm-vX.Y.Z` tag. Release when published files, dependencies or peer ranges changed.
Documentation-site, CI or development-dependency changes alone need no release.

Check `npm view @takazudo/zudo-diagram-gen dist-tags` and
`npm view create-zudo-diagram-gen dist-tags`. A version that is already on npm can
never be replaced. If the manifests are ahead of npm, release that version as is.

Default to patch. Before 1.0.0, use minor for a breaking change or a new capability.

## 2. Prepare the release PR

```bash
node scripts/npm-release.mjs bump <patch|minor|major|X.Y.Z>
```

The command updates both manifests and both `VERSION` constants. Then write
`releases/npm-vX.Y.Z.md` (it becomes the GitHub Release text) and a dated entry
under `src/content/docs/changelog/`. Describe what users notice, breaking changes
first. Run:

```bash
node scripts/npm-release.mjs check X.Y.Z
pnpm b4push
```

Open the PR, wait for every check, merge it with a merge commit, and wait for the
`CI` run of that merge commit on `main` to succeed. The workflow refuses a commit
without one.

## 3. Dry run, then publish

```bash
gh workflow run npm-release.yml --repo Takazudo/zudo-diagram-gen --ref main -f release_sha="$release_sha" -f version=X.Y.Z -f dry_run=true
gh workflow run npm-release.yml --repo Takazudo/zudo-diagram-gen --ref main -f release_sha="$release_sha" -f version=X.Y.Z -f dry_run=false
```

Set release_sha to the verified accepted merge commit. Verify a successful dry run and exact tarball hashes before the real run. Check both packages’ registry integrity, trusted publishing attestations and source SHA after publication and before any retry. Before the first write, verify both local package identities and hashes, resolve both registry states and compare any existing name, version and SHA-512 integrity against the packed artifacts. Recheck the pair immediately before the engine upload. Verify each delivery after upload or skip. Recheck the engine immediately before uploading the initializer. Stop if unknown or different. Reconcile any uncertain write with registry evidence before another attempt.

Where only the REST API works, POST the same values to
`repos/Takazudo/zudo-diagram-gen/actions/workflows/npm-release.yml/dispatches`.
If dispatch is refused, stop and hand over these commands with the checked version
and commit. Both runs must use the same `main` commit.

After verifying provenance and registry status per l-release-recover, a version already on npm is skipped, and an existing GitHub
Release is left alone. If `main` has moved since a partial publish, rerun the
failed jobs of the original run instead of starting a new one.

## 4. Verify and report

```bash
npm view @takazudo/zudo-diagram-gen dist-tags
npm view create-zudo-diagram-gen dist-tags
gh api repos/Takazudo/zudo-diagram-gen/releases/tags/npm-vX.Y.Z --jq '{draft, target_commitish, html_url}'
gh api repos/Takazudo/zudo-diagram-gen/releases/latest --jq .tag_name
```

Both packages must show the new version as `latest`, the release must not be a
draft, and GitHub's latest release must still be a plugin `vX.Y.Z` release.
Report the version, commit, run URL, npm and release links, and anything left over.
