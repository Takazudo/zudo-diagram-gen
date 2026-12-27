---
name: l-zudo-bump
description: Plan first-party dependency changes and apply only a reviewed digest.
disable-model-invocation: true
---

Run `node scripts/agent-workflows/resolve-bumps.mjs [all | exact-package ...] --json` from root after frozen setup. Default is plan only. Forward --dry-run throughout, never install, edit, copy, stage or commit in dry-run. Without setup stop. Read an existing composite plan directly when supplied.

Review every root, release notes and published package diff. Map impact on users to APIs, peers, examples, templates, generated scaffolds, vendored resources, ZUDO_DEPS_PINS.md and co-version pins even with zero changes. Check peer compatibility across actual resolved consumers and keep nonliteral protocols, aliases, catalogs, overrides and floating specs intact. Resolve stale tags, incompatible peers, missing roots and prerelease graduation with the owner first. Preserve range prefixes and avoid downgrades.

Only on explicit approval repeat the same command with --apply DIGEST from the reviewed plan. Dry-run wins. Inspect the diff, adapt affected consumers, regenerate dependent files from source, install once per changed lock root using its pinned manager, verify frozen install and run applicable AGENTS.md checks there. Report old/new, reasons, tests and unresolved issues. No release.
