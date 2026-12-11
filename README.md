# Mesh & Plexi Lamp Builder

**Live demo: https://asimonchyk.github.io/mesh-plexi-lamp-builder/**

Sketch lamp prototypes in the browser from **stainless steel woven wire mesh** and **plexiglass (acrylic) sheets**. Stack sheets layer by layer, shape them with a few sliders, sculpt them with the mouse, and check whether a real sheet could actually take that form before you cut anything.

![Flower pendant made of four fine mesh layers](docs/screenshot.png)

No build step and no install: it is a static page using [three.js](https://threejs.org/) from a CDN.

## For designers

Anyone who has worked with woven wire mesh knows the moment. The sketch promised a soft, petal-like bloom; the sheet on the bench has other plans. It puckers where it should fold, refuses the curve you drew, and the offcut bin fills with expensive lessons. Acrylic is less forgiving still: push a cold sheet past its limit and it simply cracks.

This tool moves that negotiation onto the screen. Begin with a flat sheet, a fine stainless mesh or an opal plexi disc, and coax it into shape: cup it into a dome, run a ruffle around the rim, give it a twist, lift the centre. Then pick up a brush and work it by hand, pressing a fold here, crumpling an edge there. Switch on radial symmetry and every gesture repeats around the axis, so a flower pendant takes minutes rather than an afternoon.

What sets it apart from an ordinary 3D sketchpad is that the sheet behaves like the real thing. Every form is relaxed against the limits of the actual material: mesh drapes and shears the way woven wire does while its wires refuse to stretch, and acrylic bends only as far as a real sheet will. Choose a mesh from the catalogue or type in your own cell size and wire, and the weight, stiffness, light transmission and tightest bend follow. Press `K` and the model answers in green, amber and red, marking where the sheet would have to stretch, where a bend is too tight and where acrylic sits too close to a hot bulb.

Layering is where the ideas come. Nest a mesh form inside an opal plexi bowl, hang it as a pendant or stand it as a table lamp, then switch to the night scene and watch an LED filament glow through both. Because see-through depends on the viewing angle, folds read denser and darker, as they do in the studio.

When a design holds up, it leaves the screen with you: 1:1 SVG cut templates with dimensions and weights, ready for the laser or the shears; an STL in millimetres; a PNG for the mood board; and a project file to come back to.

## Demo designs

Ten lamps made in the builder. Download any project file and open it with **Export → Open project…** to take it apart, recolour it or use it as a starting point.

<table>
<tr>
<td width="50%"><img src="docs/designs/01-copper-peony.png" alt="Copper peony: Four drooping petal layers of copper-tone Mesh 80 around a brass bud."><br><b>Copper peony</b><br>Four drooping petal layers of copper-tone Mesh 80 around a brass bud. <a href="docs/designs/01-copper-peony.json">Project file</a></td>
<td width="50%"><img src="docs/designs/02-brass-halo.png" alt="Brass halo: Three twisted brass rings of Mesh 20 over an opal diffuser, seen from above."><br><b>Brass halo</b><br>Three twisted brass rings of Mesh 20 over an opal diffuser, seen from above. <a href="docs/designs/02-brass-halo.json">Project file</a></td>
</tr>
<tr>
<td width="50%"><img src="docs/designs/03-amber-tulip.png" alt="Amber tulip: A heat-formed amber plexi cup holding a crumpled brass core."><br><b>Amber tulip</b><br>A heat-formed amber plexi cup holding a crumpled brass core. <a href="docs/designs/03-amber-tulip.json">Project file</a></td>
<td width="50%"><img src="docs/designs/04-black-nebula.png" alt="Black nebula: A coarse black Mesh 10 cloud around a glowing opal heart."><br><b>Black nebula</b><br>A coarse black Mesh 10 cloud around a glowing opal heart. <a href="docs/designs/04-black-nebula.json">Project file</a></td>
</tr>
<tr>
<td width="50%"><img src="docs/designs/05-frosted-origami.png" alt="Frosted origami: Three frosted plexi folds with a fine steel mesh veil."><br><b>Frosted origami</b><br>Three frosted plexi folds with a fine steel mesh veil. <a href="docs/designs/05-frosted-origami.json">Project file</a></td>
<td width="50%"><img src="docs/designs/06-indigo-wave.png" alt="Indigo wave: Three long mesh ribbons in custom shades of blue."><br><b>Indigo wave</b><br>Three long mesh ribbons in custom shades of blue. <a href="docs/designs/06-indigo-wave.json">Project file</a></td>
</tr>
<tr>
<td width="50%"><img src="docs/designs/07-rose-bowl.png" alt="Rose bowl: Two nested mesh bowls in custom pinks on a table base."><br><b>Rose bowl</b><br>Two nested mesh bowls in custom pinks on a table base. <a href="docs/designs/07-rose-bowl.json">Project file</a></td>
<td width="50%"><img src="docs/designs/08-smoke-and-gold.png" alt="Smoke & gold: A smoke plexi dome lined with brass mesh."><br><b>Smoke & gold</b><br>A smoke plexi dome lined with brass mesh. <a href="docs/designs/08-smoke-and-gold.json">Project file</a></td>
</tr>
<tr>
<td width="50%"><img src="docs/designs/09-emerald-jellyfish.png" alt="Emerald jellyfish: A green mesh bell with twisting ribbon tentacles."><br><b>Emerald jellyfish</b><br>A green mesh bell with twisting ribbon tentacles. <a href="docs/designs/09-emerald-jellyfish.json">Project file</a></td>
<td width="50%"><img src="docs/designs/10-opal-moon.png" alt="Opal moon: Two opal plexi cups forming an orb, belted with a steel mesh ring."><br><b>Opal moon</b><br>Two opal plexi cups forming an orb, belted with a steel mesh ring. <a href="docs/designs/10-opal-moon.json">Project file</a></td>
</tr>
</table>

## Features

- **Layers**: add mesh or plexi sheets (disc/oval or rectangle), duplicate, hide, delete, stack by height, rotate and tilt.
- **Parametric form**: cup/dome, ruffle height and wave count, twist, centre lift, crumple (seeded noise).
- **Mouse sculpting**: Grab, Push/Pull (Shift reverses), Crumple and Smooth brushes, with radial symmetry (2–8) for flower-like forms. A Move tool drags a layer up/down and rotates it.
- **Material-true shapes**: every form is relaxed by a constraint solver so the sheet does not stretch more than the real material allows. Woven mesh can shear (that is why it drapes so well) but its wires barely stretch; acrylic cannot shear and, when cold-bent, cannot stretch at all.
- **Properties from the cell size**: choose a catalogue mesh (Mesh 5 to Mesh 120) or enter your own cell opening and wire diameter. Open area, light transmission, see-through at grazing angles, weight, stiffness, free overhang and tightest bend radius all follow from those two numbers.
- **Formability check** (`K`): colours the model green / amber / red for stretch, bends tighter than the material allows, and acrylic too close to a hot bulb.
- **Lamp setup**: pendant, table lamp or bare bulb; LED filament, LED globe or 40 W incandescent; day and night scenes with a glowing bulb.
- **Export**: PNG snapshot, 1:1 SVG cut templates with sizes and weights, STL model in millimetres, and a JSON project file you can open again.
- Undo/redo, autosave in the browser, keyboard shortcuts, works on touch screens.

![Ghost table lamp: opal plexi bowl with mesh inside](docs/ghost-table-lamp.png)

## Run it

Any static web server works (ES modules do not load from `file://`):

```sh
npm start            # serves on http://localhost:8080
# or
python3 -m http.server 8080
```

To publish, enable **GitHub Pages → Source: GitHub Actions** in the repository settings; the included workflow deploys every push to `main`.

## Controls

| Action | How |
| --- | --- |
| Orbit / zoom | Drag empty space / scroll or pinch |
| Select a layer | Click it, or pick it in the list |
| Tools | `O` view · `M` move · `G` grab · `P` push · `C` crumple · `S` smooth |
| Brush size | `[` and `]` |
| Formability check | `K` |
| Undo / redo | `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` |
| Delete layer | `Delete` |

![Ghost table lamp at night: crumpled mesh crown and core inside an opal plexi bowl, lit by an LED filament bulb](docs/ghost-table-lamp-night.png)

## How the material model works

All formulas live in [`src/materials.js`](src/materials.js) and are covered by unit tests.

| Quantity | Woven stainless mesh (AISI 304) | Acrylic (PMMA) |
| --- | --- | --- |
| Geometry | pitch *p* = opening *a* + wire *d*; mesh count = 25.4 / *p* | thickness *t* |
| Open area | (*a*/*p*)² | — |
| Bending stiffness per mm width | E·πd⁴/64 / *p*, E = 193 GPa | E·t³/12, E = 3.2 GPa |
| Areal weight | (2/*p*)·(πd²/4)·1.04·7.93 g/cm³ | t · 1.19 g/cm³ |
| Tightest bend radius | ≈ 2*p* + 10*d* | cold-bent ≈ 180·*t*, heat-formed ≈ 3·*t* |
| Allowed stretch in the solver | +3 % / −15 % along wires, shear free | cold ±0.5 %, heat-formed +50 % / −20 % |

![Cloud pendant at night: three layers of crumpled Mesh 40, with the mesh properties and formability check in the side panel](docs/cloud-pendant-night.png)

See-through in the renderer depends on viewing angle: the open fraction shrinks with tan θ · *d*/*a*, so a fine mesh with thick wires turns opaque at folds sooner than a coarse thin-wire mesh — just like the real thing.

These are **estimates for prototyping**, not engineering data. Forming adds a lot of stiffness, real meshes vary by weave, and heat limits depend on your bulb and fixture. Check supplier data sheets and electrical safety rules before building a lamp.

## Project layout

```
index.html          page markup and the three.js import map
css/style.css       styles
src/materials.js    material catalogue and physical model (pure, tested)
src/app.js          scene, sheet geometry, solver, sculpting, UI, export
test/               unit tests (node --test)
docs/               screenshots
```

## Contributing

Issues and pull requests are welcome, especially new mesh or sheet materials with data-sheet values. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
