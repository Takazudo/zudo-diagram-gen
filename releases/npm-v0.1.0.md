First npm release of the local SVG candidate review workspace.

- `@takazudo/zudo-diagram-gen@0.1.0`: review engine, browser workbench, CLI, 24 drawing tones and the core `diagram-gen` skill files.
- `create-zudo-diagram-gen@0.1.0`: initializer for a new review workspace.

```bash
npm create zudo-diagram-gen@latest diagram-review
cd diagram-review
pnpm install
pnpm dev
```

New workspaces pin ZFB 10.1.0 and need Node.js 24 or later. The engine also accepts ZFB 2.21.1, 3.2.0 and 4.3.0 or later within those majors. Optional image capture needs Playwright 1.66.1.

Neither package installs a personal agent skill, calls a model or creates artwork. The ChatGPT plugin ZIP is a separate download with its own version.
