---
name: l-deps-bump
description: Combine one first-party plan with native advisories and third-party maintenance.
disable-model-invocation: true
---

In one invocation run `node scripts/agent-workflows/advisories.mjs` once. This inventories locks, captures each native npm or pnpm audit --json baseline and includes l-zudo-bump resolution exactly once. For other managers inspect supported native equivalents and stop if unavailable. Treat malformed output, network or authentication failures as blockers. Use only published dependency advisories.

Read l-zudo-bump for impact checks using that returned plan. Reconcile each root's rows with native outdated results, compatible third-party patch/minor releases and published remediation versions. Review transitive reachability, existing narrow exceptions and residual risks. No automatic majors, force fixes, blanket overrides, suppressed findings, policy relaxation or npm installs in pnpm roots.

Stop after reporting if --dry-run or unapproved. Never install, edit, copy or commit in dry-run. After explicit review, verify old values still match and apply the combined rows together per root directly without rerunning the resolver. Adapt consumers and pins, reinstall with the pinned manager, check frozen locks and run relevant tests and builds. Run each recorded root's native audit --json again and compare IDs, severities and versions. Report fixes, remaining findings, tests and blockers separately. No release.
