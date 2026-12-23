# Current implementation contract — 0.1.0 development

The packages are prepared for npm but use local archives until `0.1.0` is published; this records merged agent-first behavior through P09, with P10 documentation and P11 integrated acceptance separate. The original source contract is preserved verbatim in [the baseline archive](IMPLEMENTATION-CONTRACT-BASELINE.md). Frozen P00 targets and historical gates remain in [CONTRACTS.md](docs/agent-first/CONTRACTS.md) and [BASELINE.md](docs/agent-first/BASELINE.md); they are not evidence that every interface was shipped by P00.

## Boundaries

The root remains one zudo-doc 19.2.0 site on ZFB SDK/runtime/md-wasm 10.1.0, using zudo-react, zudo-wind, semantic host tokens and the chrome-bound workbench. New consumers pin ZFB SDK/runtime 10.1.0 and TypeScript 6.0.3 with the default esbuild backend. The engine retains ZFB 2 Preact, ZFB 3/4/10 zudo-react and the ZFB 4.3.0 minimum. Engine owns app/rendering/CLI/resources; hosts own ordinary session/project content. Root Node >=26.15.0, pnpm 10.30.3, ESM runtime shipped directly. No personal path convention, Git initialization, model service, MCP, browser-source write endpoint, automatic agent resume or incidental personal skill installation.

## Implemented resources and APIs

All 24 bundled tones have required offline explanation/recipe/source/light/dark/scheme/kit. Installed tones resolve from the package, never cwd. Complete bundled catalog gate coexists with legacy/custom session tones. Schemes specify geometry/typography/texture/composition/descriptive rules; full six-role palettes exist in both themes. Materializers change marked semantic colors only, inline namespaced kit definitions and retain hand geometry. Descriptive compliance, facts and actual readability require judgment.

Version-one session/round/candidate identities and legacy fingerprint projection remain. New candidate provenance/asset hashes and saved baseline feedback are additive. Project manifests register contained session paths, explicit placements/styles and exact session/candidate/fingerprint comparison mappings. Candidate IDs may recur between sessions; lineage stays session-local. Strict check/build requires current valid content; partial inspect/dev/export preserves explicit diagnostics and last-valid stale states where supplied. Watcher route ownership uses exact generated-file hashes.

Placement uses authoritative CSS target and contain fit, contained frame/slot, explicit local fonts/raster images/resource root and resource budgets. Optional capture lazily uses consumer Playwright 1.66.1 and explicitly installed browser or supplied executable; records actual provenance, hashes and inspected:false. Image viewing and evaluator notes are separate; neither is user approval.

Project lock consumes explicit current baseline selection and complete palette. Immutable style revisions store scheme/palette/kit/targets/typography/baselines and selection purpose. First lock adopts; later revisions need explicit adoption. Snapshot constituents survive catalog upgrades. Style/artwork/placement/capture compatibility is independent; absent evidence is unknown. Saved refinement starts a new later-round child from exact named baseline bytes/fingerprint/feedback. Export copies saved validated bytes including BOM/newlines; no regeneration.

The typed root exports model/project/context/materialization/style/refinement/placement/capture/render/export/scaffold APIs; subpaths expose model, render, client/mount, client/app.css, schemas/* and skills/diagram-gen/*. See the public [API source](src/content/docs/reference/api.mdx) and installed index.d.ts. The core skill ships with commands/authoring/scenarios references and requires explicit file loading or verified host project-local discovery. The personal wrapper remains outside this delivery.

## CLI and machine contract

Implemented: new, inspect, resume, check, tones list/show, capture, project lock/adopt, export, export-html, dev/build/preview. New creates empty content only; inspect/resume reads files plus explicitly supplied downloaded review. Browser-local notes remain browser state until copied/downloaded. Ordinary/project review validation rejects foreign/unknown/duplicate identities and preserves stale evidence without implicit approval.

New JSON forms and check/tones opt-in --json-version 1 return schemaVersion/command/ok/data/errors/warnings; bare legacy JSON remains compatible. Diagnostics contain code/message/path?. Versioned exits: 0 success, 1 validation/incomplete/stale, 2 usage/version, 3 unavailable capture, 4 I/O/unsafe/conflict, 130 cancellation. Legacy failure remains exit 1. Unknown/duplicate flags reject. Dev/build/preview preserve zfb logs and have no JSON mode.

New/initializer share authoritative engine scaffold; initializer bundles it independently. Destinations are caller supplied, new/empty and nonsymlink; installation opt-in, failures retain resumable content. SVG export permits safe repeated nonsource overwrite; capture/HTML need force for existing outputs, which never permits source/metadata/style/placement aliases. Nested project export/capture needs explicit resourceRoot; no ancestor lookup. Offline HTML embeds content/assets/UI but neither notes nor future source changes.

## Evidence and continuation

Historical VERIFICATION.md and dated changelog/acceptance records are preserved. P09 [acceptance](docs/agent-first/rollout/P09-ACCEPTANCE.md) and [per-image evidence](docs/agent-first/rollout/P09-VISUAL-EVIDENCE.json) cover 192 primary and 104 independent current image records at stated placements/palettes, not universal quality or user approval. P10 must prove its exact installed reader commands; P11 owns integrated current-base gates. Native Mac/Safari/IME acceptance remains separate and unrun under issue #105; Linux browser checks do not establish that evidence. Current executable behavior/tests take precedence over earlier proposed signatures; update docs with actual changes.
