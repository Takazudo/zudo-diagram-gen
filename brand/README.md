# zudo-diagram-gen docs brand assets

These files belong to the root documentation site. They are not part of the
engine package, generated sessions, or the skills-only plugin.

## Social card

[`source/social-card.svg`](source/social-card.svg) is the approved 07-node-mesh
1200 × 630 composition. It is a self-contained, path-only SVG: charcoal
`#191b1d` background, mesh ornaments, the geometric mark, and the outlined
`zudo-diagram-gen` wordmark.

[`../public/img/social-card.png`](../public/img/social-card.png) is the opaque
1200 × 630 PNG used for `og:image` and `twitter:image`.

Normal docs builds use the committed PNG. To regenerate it, install the
optional rendering tools in a temporary directory and run the renderer from
the repository root:

```sh
zdg_social_tools="$(mktemp -d)"
npm install --prefix "$zdg_social_tools" --no-save --package-lock=false \
  @resvg/resvg-js@2.6.2 sharp@0.35.6
NODE_PATH="$zdg_social_tools/node_modules" node brand/source/render-social-card.cjs
```

The renderer rasterizes the SVG at 3600 px wide with resvg, then uses sharp to
remove the alpha channel, resize to 1200 px wide, and encode an opaque PNG at
compression level 9.

## Favicon

[`../public/favicon.svg`](../public/favicon.svg) is the matching geometric mark:
`#111111` on light backgrounds and `#ffffff` under `prefers-color-scheme: dark`.

Raster fallbacks use the same mark in `#111111` on a white backing:

| File | Contents |
| --- | --- |
| `favicon.ico` | 16 / 32 / 48 frames |
| `favicon-16x16.png`, `favicon-32x32.png` | Exact PNG sizes |
| `apple-touch-icon.png` | 180 × 180 with 16 px padding |
