# Agent instructions

## Product intent

`zudo-diagram-gen` is a local SVG candidate review system. Keep generation, review, refinement, and export practical for a human working with an agent. The root site is a single zudo-doc documentation site with the tone catalog, worked examples, and an embedded review workbench. The package owns the review application; generated sessions supply content.

Read `docs/CODEX-HANDOFF.md` before continuing this source handoff. Read `IMPLEMENTATION-CONTRACT.md` when changing package boundaries or schemas. Current executable behavior and tests take precedence over a proposed interface in the planning documentation; update the documentation when that behavior changes.

## Repository boundaries

- Root: one zudo-doc site hosted by zfb; the workbench is embedded in documentation pages through chrome bindings.
- `packages/diagram-gen`: engine, browser workbench, tone collection, session CLI.
- `packages/create-zudo-diagram-gen`: destination-based initializer.
- `examples`: complete session fixtures used to exercise and demonstrate the engine.
- `src/content/docs`: public documentation in MDX.
- `docs`: contributor decisions and local development handoff.

Do not copy the workbench implementation into generated sessions. Do not add a personal logs path, a home-directory convention, or automatic Git initialization to the engine or initializer.

## Implementation conventions

- Use pnpm. Keep exact project dependency versions and the lockfile in sync.
- Keep zfb as the development/build/preview path. The root documentation site uses zudo-doc chrome bindings to embed the workbench. The offline HTML export is an additional output.
- Runtime Node modules use ESM `.mjs`; browser code uses ordinary JavaScript/CSS; generated session pages use zudo-react TSX on zfb 3/4/10 and retain Preact TSX support on zfb 2. The root uses zudo-doc 19.3.1 with zfb 10.2.0, zudo-react and zudo-wind.
- Prefer direct SVG authoring and an ordinary JSON metadata contract. Keep explanatory content independent of viewer code.
- Preserve stable session, round, tone, and candidate IDs. Asset paths remain relative to their candidate directory.
- Each parallel generation worker owns one candidate directory. The coordinator owns the brief and round/session metadata.
- Reviewed versions remain available. A refinement creates a new candidate with a parent pointer to the earlier-round baseline.
- SVG artwork is loaded as an image to isolate document IDs and styles. Explicit light/dark assets must remain complete outside the viewer.
- Feedback stored in browser storage is browser state. Do not describe it as a source-file write.

## Verification

Use the checks appropriate to the change:

```bash
pnpm check
pnpm test
pnpm check:examples
pnpm build
```

For initializer or packaging changes, also pack and consume the local archives in a fresh directory outside this workspace. Verify that the generated host resolves the installed package rather than source files from this repository.

For viewer changes, use a real browser to verify keyboard operation, filtering, theme handling, placement size, zoom/pan, review persistence, and copy/download/import actions. A successful static render or build does not establish that these interactions work. Record unavailable verification accurately and provide exact reproduction steps.

Do not add tests that simply duplicate a constant or a reversible copy edit. Test contract behavior, error handling, lineage, path containment, exports, and the installer boundary when those areas change.

## Documentation and scope

The engine archive supplies the core `skills/diagram-gen/SKILL.md` and relative references. Availability is not personal installation or native automatic discovery: use explicit file loading or a verified project-local host mechanism. The personal `/my-diagram-gen` wrapper remains outside this delivery. CLI commands create/inspect/resume files and never generate artwork or call a model. Browser review transfer, semantic/visual inspection and explicit project style adoption are separate boundaries.

Record every user-visible change as a changelog entry under `src/content/docs/changelog/`.

Do not publish packages, deploy the site, modify a remote repository, or install a personal skill as an incidental part of local validation. Carry out such actions when the user requests them. The current GitHub source-handoff workflow is authorized to push branches, open and merge pull requests, and update its project issues; this exception does not authorize package publication, deployment, or skill installation.

When handing off work, describe what changed, how it was checked, and the material remaining limitations. Preserve the user's selected drawing and feedback when refining diagrams.

## zudo-doc presentation and authoring

Before changing documentation, read `docs/documentation-structure.md` and the upstream [Writing and Navigation Guide](https://github.com/zudolab/zudo-doc/blob/main/packages/create-zudo-doc/templates/features/claudeSkillsWriting/files/.claude/skills/zudo-doc-writing/SKILL.md).

Use the original zudo-doc homepage and left-aligned native header. Do not replace the homepage with a product landing page, add special homepage sections, hide the native header navigation, or move primary links to header-right components. The existing logo is supplied through the standard configuration.

The native `scopeRoot: "configured"` sidebar setting caps each section without replacing its automatic tree. Keep `items: []`; do not restore cross-section Broaden controls.

The filesystem is the navigation. Do not add a parallel editorial section map, flat sidebar lists, or custom breadcrumb/pager ownership to disguise a different directory tree. Use native header categories and related-category dropdowns. Plan any future file moves explicitly and preserve existing links.

Tree category indexes contain a short introduction and `CategoryNav`. Put substantive content in sibling pages, set `sidebar_position`, and use relative `.mdx` links in prose. The examples grid and embedded workbench are existing content exceptions; their local styles must not replace or restyle framework chrome. Edit generated examples through `scripts/build-showcase.mjs`, not ignored output files.

## Candidate authoring and engine scope

The engine implements session/project review, complete local tone contexts, placement/capture, immutable styles, saved refinement, exact export and explicit create/inspect/resume. Its archive includes the core diagram-gen skill and references. Read it explicitly or verify project-local discovery; no personal skill is installed automatically. The personal `/my-diagram-gen` wrapper remains future work. CLI commands do not generate SVGs or call a model.

When authoring candidates, keep the brief and intended display size visible. Make each candidate's real SVG the source of truth. Once the user chooses a direction, start subsequent work from that saved file, preserve the accepted characteristics, and create a new candidate for each reviewed refinement.

## Maintenance

Use Node 26.15.1 and pnpm 10.30.3 (`mise.toml`). Install with `pnpm install --frozen-lockfile --strict-peer-dependencies`. Keep the 1440 minute age floor with only `@takazudo/*` exempt. Run `pnpm b4push`, the workflow checks below and the applicable browser and packed consumer gates in CI. Follow the host resource guard when present.

After branch cutover, target features, fixes, dependency work and main sync PRs at develop. Until it exists use main for this migration. Only reviewed release rounds go to main thereafter. Main push CI can trigger production documentation deployment. No release, settings change or protection bypass is implicit. Session owner restrictions always apply.

Load `.agents/skills/<name>/SKILL.md` directly in Codex or Grok Build Agents Window, or read the same path explicitly if discovery is unavailable. Claude and Grok adapters forward to that file. Read these rules once across clients.

- `l-release plugin` and `l-release npm` require separate explicit authorization. See [RELEASE.md](RELEASE.md).
- `l-release-audit` is read-only. Use `l-release-recover` for interrupted deliveries.
- `l-zudo-bump` plans first-party changes. `l-deps-bump` includes that plan once with native advisory reports. Apply only after review.

Edit canonical files only. Run `node scripts/agent-workflows/check.mjs --write` to regenerate adapters, then `node scripts/agent-workflows/check.mjs` and `node --test scripts/agent-workflows/contract.test.mjs`.
