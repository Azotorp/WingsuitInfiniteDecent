# Wingsuit Infinite Descent

A WebGL spherical terrain and wingsuit flight sandbox. The live GitHub Pages entry point is [index.html](https://azotorp.github.io/WingsuitInfiniteDecent/).

## Development

Install Node.js (20 or later) and Python 3, then run:

```sh
npm install
npm run dev
```

Open http://localhost:8080/dev.html to run the readable ES modules without building. Serve over HTTP rather than opening a file:// URL, because browser modules and asset requests need an origin.

Edit the source under `js/`, `css/game.css` and `index.html`. Run `npm run build` to regenerate the production bundle and development HTML. Run `npm run check` to verify they match. Commit the source and generated files together. The live page loads the single minified bundle, not the separate development modules. No runtime npm dependencies or build service are needed by GitHub Pages.

## Source layout

- `index.html` — production document and game UI markup.
- `dev.html` — generated development entry point; same markup, separate ES modules.
- `css/game.css` — styles for both pages.
- `js/game.js` — main entry: renderer, physics, terrain streaming, settings, input and UI.
- `js/config.js` — factory defaults.
- `js/math.js` — scalar and vector helpers.
- `js/atmosphere.js` — shared atmospheric GLSL.
- `js/terrain-materials.js` — deterministic landscape texture generation.
- `js/game.min.js` — generated production bundle; do not edit directly.
- `scripts/build.mjs` — deterministic explicit module bundling and minification.
- `assets/` — unchanged models and credits.

The minifier is pinned and configured to preserve identifiers and avoid compression rewrites because terrain and texture workers serialize named functions using Function.prototype.toString(). The build script deliberately supports these explicit named-export modules; when adding new modules, update its dependency order and import handling. The remaining main game file can be further split by subsystem in later refactors.

The development and production pages share localStorage on the same origin. Test changes on localhost before publishing.

## Credits

See [asset credits](assets/WINGSUIT-CREDITS.md) for the original models, their licenses and modifications. An About & credits section is available in the game menu. The procedural terrain, textures and sky are generated in the game.
