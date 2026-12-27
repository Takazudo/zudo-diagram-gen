---
name: l-release-recover
description: Explicitly reconcile a release PR, run or version and resume incomplete steps.
disable-model-invocation: true
---

Accept PR, run or version. Rebuild the ledger read-only from GitHub PR heads, base, merged SHA, reviews, runs, tags, assets and both registry versions, dist-tags, integrity and attestations. Require a unique target, original version, source SHA, verified ownership, permissions and original confirmation constraints. Read l-release and its selected target manual. Preserve dry-run stops. Never claim another owner's lock or begin a new round.

Compare downloaded bytes and provenance to original reviewed outputs. Re-query unknown registry state once then park. Missing access, mismatches or ambiguity block writes. For transient failures rerun failed jobs at most twice at unchanged SHA, after checking state. Resume only verified missing steps in order. If the engine exists, verify it and skip it before initializer. Never move tags, replace assets or republish. After main moves use the original npm run. Use the plugin planner with exact version for tag or draft recovery. A sync-only failure retries sync alone.

Code fixes require fresh tests, audit and reviewed PR, after merge use a corrective PR and new version for shipped changes. Keep separate per-step evidence, retries, blockers and remaining approvals in the original ledger.
