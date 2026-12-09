# Wingsuit assets

## Wingsuit Flyer — primary GLB

Source: [Mint — Wingsuit Flyer](https://mint.gg/free-3d-models/wingsuit-flyer).
License: [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).
File: `wingsuit-flyer.glb`.
The verified original GLB is retained in the repository. The game adds procedural posing and flight animation at runtime. Credit is provided voluntarily.

## Wingsuit Lowpoly — legacy/fallback mesh

Wingsuit Lowpoly by [simon.nzc](https://sketchfab.com/simon.nzc).
Original: https://sketchfab.com/3d-models/wingsuit-lowpoly-6ceb43dd3c674e9684fc11dc802c1021
Licensed under Creative Commons Attribution 4.0 International: https://creativecommons.org/licenses/by/4.0/

Adapted from the user-supplied GLB by welding and quantizing positions, preserving all 1,328 triangles and five material groups, and adding procedural limb and wing deformation in the game source (now `js/game.js`). The source has no skin, skeletal rig, or animation clips. `wingsuit.mesh.gz` is the gzip-compressed custom mesh, not the original GLB.

## Build tools

UglifyJS 3.19.3 is a development-only dependency used for minification. Its BSD license is provided with the npm package; see https://github.com/mishoo/UglifyJS/blob/v3.19.3/LICENSE. It is not included as a runtime library in the game bundle.
