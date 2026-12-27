---
name: l-release-audit
description: Inspect release impact and evidence without writing.
---

Read RELEASE.md. Use only read-only queries. Resolve target and candidate SHA, previous verified annotated plugin delivery and npm delivery separately from remote tags, releases, registry provenance and run records. Unknown baselines block approval. Compare git log, git diff and available actual shipped inventories against candidate files, allowlists and generated contents. Include cumulative changes since each delivery, even across multiple PRs.

Before edits and again at final head report a table per affected surface with old/new behavior, file or run evidence, gaps, proposed correction and reason for any omission. Cover APIs, exports, defaults, peer ranges, compatibility and migration, README, each maintained language guide, examples, initializer templates, tone resources, shipped skills, package changelogs, dated public entry and target notes. Mark irrelevant pages with reasons. Distinguish docs-only, plugin-only and npm impact. Check version agreement, pack and smoke evidence and current PR base/head approvals. Flag unrelated changes and never edit, fetch, dispatch or publish.
