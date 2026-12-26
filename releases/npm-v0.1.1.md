Patch release of the local SVG candidate review workspace.

- `@takazudo/zudo-diagram-gen@0.1.1`: generated hosts now pin ZFB SDK/runtime 10.2.0.
- `create-zudo-diagram-gen@0.1.1`: initializer for a new review workspace.

```bash
npm create zudo-diagram-gen@latest diagram-review
cd diagram-review
pnpm install
pnpm dev
```

New workspaces pin ZFB 10.2.0 and need Node.js 24 or later. The engine also accepts ZFB 2.21.1, 3.2.0 and 4.3.0 or later within those majors, including existing 10.0 and 10.1 hosts. Optional image capture needs Playwright 1.66.1.

ZFB 10.2.0 fails a host build on previously warned page, frontmatter, island and MDX cases. Existing 10.1 workspaces keep their pinned ZFB until they are regenerated or updated.

New workspaces also set `wind: false`. The generated viewer page stays gitignored, and ZFB 10.2.0 `zfb wind audit` exits 1 when it scans no source files.

Neither package installs a personal agent skill, calls a model or creates artwork. The ChatGPT plugin ZIP is a separate download with its own version.
